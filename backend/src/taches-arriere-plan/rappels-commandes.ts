import { prisma } from "../configuration/base-de-donnees";

// ------------------------------------------------------------
// Rappels des commandes en attente (jour 24)
// ------------------------------------------------------------
// Chaque minute, on cherche les commandes encore Nouvelle ou En preparation
// dont le dernier rappel (ou la creation) date d'au moins l'intervalle choisi
// par l'organisation (30 minutes par defaut). Les rappels s'arretent des que
// la commande est Servie ou Annulee.
// Si le serveur etait eteint, le rappel part au redemarrage : un seul par
// commande, meme apres une longue panne.
//
// Cette tache est lancee par serveur.ts, jamais par app.ts : elle ne demarre
// donc pas pendant les tests.

const UNE_MINUTE_EN_MS = 60 * 1000;
// Le minuteur n'est pas exact a la seconde : sans cette marge, un rappel prevu
// toutes les minutes pourrait attendre la minute suivante.
const MARGE_EN_MS = 5 * 1000;
// Garde-fou : nombre maximum de commandes relancees par organisation a chaque passage.
const COMMANDES_PAR_PASSAGE = 500;

const STATUTS_EN_ATTENTE: ("NOUVELLE" | "EN_PREPARATION")[] = ["NOUVELLE", "EN_PREPARATION"];

// Textes affiches dans la cloche (les textes affiches gardent leurs accents).
const LIBELLES_STATUT: Record<string, string> = {
  NOUVELLE: "Nouvelle",
  EN_PREPARATION: "En préparation",
};

// Evite que deux executions se chevauchent.
let enCours = false;

type CommandeARelancer = {
  id: string;
  organisation_id: string;
  site_id: string;
  numero: number;
  statut: string;
  total: number;
  cree_le: Date;
  dernier_rappel_le: Date | null;
  site: { nom: string };
  point_contact: { nom: string } | null;
};

// 4500 devient "4 500".
function formaterMontant(montant: number): string {
  return String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

// Commandes d'une organisation dont le rappel est du.
async function trouverCommandesARelancer(
  organisationId: string,
  seuil: Date,
): Promise<CommandeARelancer[]> {
  return prisma.commande.findMany({
    where: {
      organisation_id: organisationId,
      statut: { in: STATUTS_EN_ATTENTE },
      OR: [
        { dernier_rappel_le: null, cree_le: { lte: seuil } },
        { dernier_rappel_le: { lte: seuil } },
      ],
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

// Relance une commande. Renvoie false si elle a change entre temps.
// La date du rappel et les notifications sont enregistrees ensemble : en cas de
// panne, rien n'est garde et le rappel est reessaye a la minute suivante.
async function relancerCommande(commande: CommandeARelancer, maintenant: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // On reserve le rappel : si la commande vient d'etre servie, annulee
    // ou deja relancee par un autre traitement, on ne fait rien.
    const reservation = await tx.commande.updateMany({
      where: {
        id: commande.id,
        organisation_id: commande.organisation_id,
        statut: { in: STATUTS_EN_ATTENTE },
        dernier_rappel_le: commande.dernier_rappel_le,
      },
      data: { dernier_rappel_le: maintenant, nombre_rappels: { increment: 1 } },
    });
    if (reservation.count === 0) {
      return false;
    }

    // Destinataires : les memes que pour la nouvelle commande.
    const destinataires = await tx.utilisateur.findMany({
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
    if (destinataires.length === 0) {
      return true;
    }

    const minutes = Math.max(
      1,
      Math.round((maintenant.getTime() - commande.cree_le.getTime()) / UNE_MINUTE_EN_MS),
    );
    const lieu = commande.point_contact === null ? "" : ` : ${commande.point_contact.nom}`;
    const titre = `Rappel : commande n° ${commande.numero}${lieu}`;
    const statut = LIBELLES_STATUT[commande.statut] ?? commande.statut;
    const message = `${commande.site.nom} - ${statut}, reçue il y a ${minutes} min, ${formaterMontant(
      commande.total,
    )} FCFA`;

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
    return true;
  });
}

// Un passage : relance toutes les commandes dont le rappel est du.
// Renvoie le nombre de commandes relancees.
export async function executerRappelsCommandes(maintenant: Date = new Date()): Promise<number> {
  if (enCours) {
    console.log("Rappels des commandes : un passage est deja en cours, celui-ci est ignore.");
    return 0;
  }
  enCours = true;
  let relancees = 0;

  try {
    // Seules les organisations qui ont des commandes en attente sont examinees.
    const organisations = await prisma.organisation.findMany({
      where: {
        supprime_le: null,
        statut: { not: "SUSPENDU" },
        commandes: { some: { statut: { in: STATUTS_EN_ATTENTE } } },
      },
      select: { id: true, intervalle_rappel_minutes: true },
    });

    for (const organisation of organisations) {
      const intervalle = Math.max(1, organisation.intervalle_rappel_minutes) * UNE_MINUTE_EN_MS;
      const seuil = new Date(maintenant.getTime() - intervalle + MARGE_EN_MS);

      for (const commande of await trouverCommandesARelancer(organisation.id, seuil)) {
        // Une panne sur une commande n'arrete pas les autres.
        try {
          if (await relancerCommande(commande, maintenant)) {
            relancees += 1;
          }
        } catch (erreur) {
          console.error("Rappel non cree pour la commande " + commande.id + " :", erreur);
        }
      }
    }

    if (relancees > 0) {
      console.log("Rappels des commandes : " + relancees + " commande(s) relancee(s).");
    }
  } catch (erreur) {
    console.error("Rappels des commandes : passage impossible :", erreur);
  } finally {
    enCours = false;
  }

  return relancees;
}

// Lance un passage tout de suite (rattrapage au redemarrage), puis chaque minute.
// Renvoie une fonction pour arreter la tache.
export function demarrerRappelsCommandes(): () => void {
  void executerRappelsCommandes();

  const minuteur = setInterval(() => {
    void executerRappelsCommandes();
  }, UNE_MINUTE_EN_MS);

  // Le minuteur ne doit jamais empecher le serveur de s'arreter.
  minuteur.unref();

  console.log("Rappels des commandes actifs : un passage chaque minute.");

  return () => {
    clearInterval(minuteur);
  };
}