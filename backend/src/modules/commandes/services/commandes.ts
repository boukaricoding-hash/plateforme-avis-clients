import { Prisma } from "../../../../generated/prisma/client";
import { prisma } from "../../../configuration/base-de-donnees";
import type { CorpsChangementStatut, FiltresCommandes } from "../validations/commandes";

// Commandes vues par le responsable : liste filtree, detail, changement de statut.
// Regles qui ne changent jamais :
//  - tout est limite a l'organisation de la session ;
//  - un Gestionnaire ne voit que les commandes de ses sites (perimetre) ;
//  - le jeton de suivi du client et la cle unique ne sortent jamais de l'API.

const UN_JOUR_EN_MS = 24 * 60 * 60 * 1000;

// Changements de statut permis. Servie et Annulee sont des etats finaux :
// une commande finie ne revient pas en arriere (les rappels s'arretent aussi a ce moment).
const TRANSITIONS_PERMISES: Record<string, string[]> = {
  NOUVELLE: ["EN_PREPARATION", "SERVIE", "ANNULEE"],
  EN_PREPARATION: ["SERVIE", "ANNULEE"],
  SERVIE: [],
  ANNULEE: [],
};

// Ce que l'API renvoie pour une ligne d'historique (jamais organisation_id).
const SELECTION_SUIVI = {
  id: true,
  type: true,
  ancien_statut: true,
  nouveau_statut: true,
  commentaire: true,
  cree_le: true,
  utilisateur: { select: { id: true, nom: true } },
} satisfies Prisma.CommandeSuiviSelect;

export type SuiviCommandeCree = Prisma.CommandeSuiviGetPayload<{ select: typeof SELECTION_SUIVI }>;

export type ResultatChangementStatutCommande =
  | { etat: "introuvable" }
  | { etat: "inchange" }
  | { etat: "interdit"; de: string; vers: string }
  | { etat: "conflit" }
  | { etat: "ok"; statut: string; suivi: SuiviCommandeCree };

// Periode en jours complets, bornes comprises (jours UTC, comme Africa/Lome).
function conditionPeriode(from: string | undefined, to: string | undefined): Prisma.DateTimeFilter | undefined {
  if (from === undefined && to === undefined) {
    return undefined;
  }
  const condition: Prisma.DateTimeFilter = {};
  if (from !== undefined) {
    condition.gte = new Date(`${from}T00:00:00.000Z`);
  }
  if (to !== undefined) {
    condition.lt = new Date(Date.parse(`${to}T00:00:00.000Z`) + UN_JOUR_EN_MS);
  }
  return condition;
}

// Croise le perimetre du gestionnaire (null = tout) avec le filtre "site" demande.
// Renvoie false si le resultat est forcement vide.
function conditionSite(perimetre: string[] | null, site: string | undefined): Prisma.UuidFilter | string | undefined | false {
  if (perimetre === null) {
    return site;
  }
  if (site !== undefined) {
    return perimetre.includes(site) ? site : false;
  }
  return { in: perimetre };
}

function construireFiltre(
  organisationId: string,
  perimetre: string[] | null,
  filtres: FiltresCommandes,
): Prisma.CommandeWhereInput | null {
  const site = conditionSite(perimetre, filtres.site);
  if (site === false) {
    return null;
  }

  const where: Prisma.CommandeWhereInput = { organisation_id: organisationId };

  if (site !== undefined) {
    where.site_id = site;
  }
  if (filtres.statut !== undefined) {
    where.statut = filtres.statut;
  }
  if (filtres.point !== undefined) {
    where.point_contact_id = filtres.point;
  }
  const periode = conditionPeriode(filtres.from, filtres.to);
  if (periode !== undefined) {
    where.cree_le = periode;
  }
  return where;
}

// Commentaire vide = pas de commentaire.
function commentaireOuNull(commentaire: string | undefined): string | null {
  return commentaire !== undefined && commentaire !== "" ? commentaire : null;
}

// ------------------------------------------------------------
// Liste des commandes
// ------------------------------------------------------------

export async function listerCommandes(
  organisationId: string,
  perimetre: string[] | null,
  filtres: FiltresCommandes,
) {
  const where = construireFiltre(organisationId, perimetre, filtres);
  const pagination = { page: filtres.page, limite: filtres.limite };

  if (where === null) {
    return { commandes: [], pagination: { ...pagination, total: 0, pages: 0 } };
  }

  const [lignes, total] = await Promise.all([
    prisma.commande.findMany({
      where,
      // Les plus recentes d'abord ; l'identifiant departage les egalites (pagination stable).
      orderBy: [{ cree_le: "desc" }, { id: "asc" }],
      skip: (filtres.page - 1) * filtres.limite,
      take: filtres.limite,
      select: {
        id: true,
        numero: true,
        statut: true,
        client_nom: true,
        total: true,
        cree_le: true,
        modifie_le: true,
        nombre_rappels: true,
        site: { select: { id: true, nom: true } },
        point_contact: { select: { id: true, nom: true, type: true } },
        lignes: { select: { quantite: true } },
      },
    }),
    prisma.commande.count({ where }),
  ]);

  const commandes = lignes.map(({ lignes: lignesCommande, ...reste }) => ({
    ...reste,
    nombre_articles: lignesCommande.reduce((somme, ligne) => somme + ligne.quantite, 0),
  }));

  return {
    commandes,
    pagination: { ...pagination, total, pages: Math.ceil(total / filtres.limite) },
  };
}

// ------------------------------------------------------------
// Detail d'une commande
// ------------------------------------------------------------

// Renvoie null si la commande n'existe pas, appartient a une autre organisation
// ou est hors du perimetre du gestionnaire : le controleur repond 404 dans les trois cas.
export async function lireCommande(organisationId: string, perimetre: string[] | null, id: string) {
  return prisma.commande.findFirst({
    where: {
      id,
      organisation_id: organisationId,
      ...(perimetre !== null ? { site_id: { in: perimetre } } : {}),
    },
    select: {
      id: true,
      numero: true,
      statut: true,
      client_nom: true,
      client_tel: true,
      remarque: true,
      total: true,
      cree_le: true,
      modifie_le: true,
      dernier_rappel_le: true,
      nombre_rappels: true,
      site: { select: { id: true, nom: true } },
      point_contact: { select: { id: true, nom: true, type: true } },
      lignes: {
        orderBy: [{ nom_produit: "asc" }, { id: "asc" }],
        select: { id: true, produit_id: true, nom_produit: true, prix_unitaire: true, quantite: true },
      },
      // Historique : du plus recent au plus ancien, avec l'auteur de chaque changement.
      suivis: {
        orderBy: [{ cree_le: "desc" }, { id: "asc" }],
        select: SELECTION_SUIVI,
      },
    },
  });
}

// ------------------------------------------------------------
// Changer le statut d'une commande
// ------------------------------------------------------------

export async function changerStatutCommande(
  organisationId: string,
  perimetre: string[] | null,
  commandeId: string,
  utilisateurId: string,
  donnees: CorpsChangementStatut,
): Promise<ResultatChangementStatutCommande> {
  // La commande n'est retrouvee que dans l'organisation et dans le perimetre.
  const commande = await prisma.commande.findFirst({
    where: {
      id: commandeId,
      organisation_id: organisationId,
      ...(perimetre !== null ? { site_id: { in: perimetre } } : {}),
    },
    select: { id: true, statut: true },
  });
  if (commande === null) {
    return { etat: "introuvable" };
  }
  if (commande.statut === donnees.statut) {
    return { etat: "inchange" };
  }
  if (!(TRANSITIONS_PERMISES[commande.statut] ?? []).includes(donnees.statut)) {
    return { etat: "interdit", de: commande.statut, vers: donnees.statut };
  }

  // Le changement et la ligne d'historique (auteur et date) sont enregistres ensemble, ou pas du tout.
  return prisma.$transaction(async (tx): Promise<ResultatChangementStatutCommande> => {
    // On exige que le statut soit encore celui qu'on a lu : si quelqu'un l'a change
    // entre-temps, rien n'est ecrit (conflit).
    const modifie = await tx.commande.updateMany({
      where: { id: commande.id, organisation_id: organisationId, statut: commande.statut },
      data: { statut: donnees.statut },
    });
    if (modifie.count === 0) {
      return { etat: "conflit" };
    }

    const suivi = await tx.commandeSuivi.create({
      data: {
        organisation_id: organisationId,
        commande_id: commande.id,
        utilisateur_id: utilisateurId,
        type: "CHANGEMENT_STATUT",
        ancien_statut: commande.statut,
        nouveau_statut: donnees.statut,
        commentaire: commentaireOuNull(donnees.commentaire),
      },
      select: SELECTION_SUIVI,
    });

    return { etat: "ok", statut: donnees.statut, suivi };
  });
}