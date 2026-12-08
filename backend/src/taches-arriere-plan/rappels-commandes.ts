import { prisma } from "../configuration/base-de-donnees";

// ------------------------------------------------------------
// Rappels des commandes (jour 24)
// ------------------------------------------------------------
// Une commande encore NOUVELLE ou EN_PREPARATION est relancee dans la cloche
// toutes les X minutes (reglage de l'organisation, 30 par defaut).
// Le premier rappel part X minutes apres la creation de la commande.
// Les rappels s'arretent des que la commande est SERVIE ou ANNULEE.
// La tache passe chaque minute et une fois au demarrage : si le serveur etait
// eteint, chaque commande en retard recoit UN rappel au redemarrage (pas un
// rappel par periode manquee).
//
// Cette tache est lancee par serveur.ts, jamais par app.ts : elle ne demarre
// donc pas pendant les tests.

const UNE_MINUTE_EN_MS = 60 * 1000;
const STATUTS_EN_ATTENTE: ("NOUVELLE" | "EN_PREPARATION")[] = ["NOUVELLE", "EN_PREPARATION"];
// Garde-fou : nombre maximum de commandes relancees par organisation a chaque passage.
const COMMANDES_PAR_PASSAGE = 200;

// Evite que deux executions se chevauchent.
let enCours = false;

// 4500 devient "4 500".
function formaterMontant(montant: number): string {
  return String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

// 35 devient "35 min", 125 devient "2 h 05".
function formaterDuree(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

// Commandes d'une organisation dont le dernier rappel (ou la creation) est trop ancien.
async function commandesARelancer(organisationId: string, limite: Date) {
  return prisma.commande.findMany({
    where: {
      organisation_id: organisationId,
      statut: { in: STATUTS_EN_ATTENTE },
      OR: [{ dernier_rappel_le: null, cree_le: { lte: limite } }, { dernier_rappel_le: { lte: limite } }],
    },
    orderBy: [{ cree_le: "asc" }, { id: "asc" }],
    take: COMMANDES_PAR_PASSAGE,
    select: {
      id: true,
      organisation_id: true,
      site_id: true,
      numero: true,
      statut: true,
      total: true,
      cree_le: true,
      dernier_rappel_le: true,
      site: { select: { nom: true } },
      point_contact: { select: { nom: true } },
    },
  });
}

type CommandeARelancer = Awaited<ReturnType<typeof commandesARelancer>>[number];

// Reserve le rappel et cree les notifications ensemble, ou rien.
// Renvoie false si la commande a change entre-temps (servie, annulee, deja relancee).
async function relancer(commande: CommandeARelancer, maintenant: Date): Promise<boolean> {
  // Memes destinataires que "Nouvelle commande" : les responsables de l'organisation
  // et les gestionnaires rattaches au site de la commande.
  const destinataires = await prisma.utilisateur.findMany({
    where: {
      organisation_id: commande.organisation_id,
      actif: true,
      supprime_le: null,
      OR: [
        { role: "RESPONSABLE" },
        { role: "GESTIONNAIRE", utilisateurs_sites: { some: { site_id: commande.site_id } } },
      ],
    },
    select: { id: true },
  });

  const point = commande.point_contact?.nom;
  const titre = `Rappel : commande n° ${commande.numero} en attente${point ? ` : ${point}` : ""}`;
  const etat = commande.statut === "NOUVELLE" ? "Nouvelle" : "En préparation";
  const age = Math.floor((maintenant.getTime() - commande.cree_le.getTime()) / UNE_MINUTE_EN_MS);
  const message = `${commande.site.nom} - ${etat}, reçue il y a ${formaterDuree(age)}, ${formaterMontant(
    commande.total,
  )} FCFA`;

  return prisma.$transaction(async (tx) => {
    const reservation = await tx.commande.updateMany({
      where: {
        id: commande.id,
        statut: { in: STATUTS_EN_ATTENTE },
        dernier_rappel_le: commande.dernier_rappel_le,
      },
      data: { dernier_rappel_le: maintenant, nombre_rappels: { increment: 1 } },
    });
    if (reservation.count === 0) {
      return false;
    }
    if (destinataires.length > 0) {
      await tx.notification.createMany({
        data: destinataires.map((utilisateur) => ({
          organisation_id: commande.organisation_id,
          utilisateur_id: utilisateur.id,
          commande_id: commande.id,
          type: "RAPPEL_COMMANDE",
          titre,
          message,
        })),
      });
    }
    return true;
  });
}

// Relance toutes les commandes en retard. Renvoie le nombre de commandes relancees.
export async function envoyerRappelsCommandes(maintenant: Date = new Date()): Promise<number> {
  const organisations = await prisma.organisation.findMany({
    where: {
      supprime_le: null,
      statut: { not: "SUSPENDU" },
      commandes: { some: { statut: { in: STATUTS_EN_ATTENTE } } },
    },
    select: { id: true, intervalle_rappel_minutes: true },
  });

  let relancees = 0;

  for (const organisation of organisations) {
    // Un intervalle nul ou negatif relancerait sans arret : une minute au minimum.
    const intervalle = Math.max(1, organisation.intervalle_rappel_minutes);
    const limite = new Date(maintenant.getTime() - intervalle * UNE_MINUTE_EN_MS);

    for (const commande of await commandesARelancer(organisation.id, limite)) {
      // Une commande en panne n'empeche pas les autres rappels.
      try {
        if (await relancer(commande, maintenant)) {
          relancees += 1;
        }
      } catch (erreur) {
        console.error("Rappel non cree pour la commande " + commande.id + " :", erreur);
      }
    }
  }

  return relancees;
}

// Un passage. Une panne est ecrite dans le terminal et n'arrete jamais le serveur.
export async function executerRappelsCommandes(maintenant: Date = new Date()): Promise<void> {
  if (enCours) {
    return;
  }
  enCours = true;

  try {
    const nombre = await envoyerRappelsCommandes(maintenant);
    if (nombre > 0) {
      console.log("Rappels de commandes : " + nombre + " commande(s) relancee(s).");
    }
  } catch (erreur) {
    console.error("Rappels de commandes : passage impossible :", erreur);
  } finally {
    enCours = false;
  }
}

// Un passage tout de suite, puis un par minute. Renvoie une fonction pour arreter.
export function demarrerRappelsCommandes(): () => void {
  void executerRappelsCommandes();

  const minuteur = setInterval(() => {
    void executerRappelsCommandes();
  }, UNE_MINUTE_EN_MS);

  // Le minuteur ne doit jamais empecher le serveur de s'arreter.
  minuteur.unref();

  console.log("Rappels de commandes actifs (un passage par minute).");

  return () => clearInterval(minuteur);
}