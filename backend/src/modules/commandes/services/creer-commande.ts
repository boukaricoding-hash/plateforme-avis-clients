import { randomBytes } from "node:crypto";
import { prisma } from "../../../configuration/base-de-donnees";
import { envoyerEmailsNouvelleCommande } from "./email-commande";
import { empreinteJeton } from "../../authentification/services/sessions";
import type { ErreurChamp } from "../../avis-public/services/creer-avis";
import type { CorpsCommande } from "../validations/commandes";

// Creation d'une commande par un client, sans connexion (POST /public/q/:code/commandes).
// Regles qui ne changent jamais :
//  - le prix vient TOUJOURS du catalogue, jamais du telephone ;
//  - une commande n'est enregistree qu'une fois (cle unique), meme si le reseau coupe ;
//  - un produit cache, supprime ou en rupture est refuse.

// Un total de commande doit tenir dans un entier de la base.
const TOTAL_MAX = 2_000_000_000;

export type EtatErreurQrCommande =
  | "qr_inconnu"
  | "qr_desactive"
  | "organisation_suspendue"
  | "catalogue_inactif";

type LigneCalculee = {
  produit_id: string;
  nom_produit: string;
  prix_unitaire: number;
  quantite: number;
};

export type CommandeCreee = {
  id: string;
  numero: number;
  statut: string;
  total: number;
  cree_le: Date;
  lignes: LigneCalculee[];
  // Jeton de suivi en clair : renvoye une seule fois, a la creation. Seul son hachage est en base.
  // Vide quand la commande existait deja (renvoi apres coupure du reseau).
  jeton_suivi: string | null;
};

export type ResultatCreationCommande =
  | { etat: "ok"; commande: CommandeCreee; deja_existante: boolean }
  | { etat: EtatErreurQrCommande }
  | { etat: "invalide"; erreurs: ErreurChamp[] };

const SELECTION_COMMANDE = {
  id: true,
  numero: true,
  statut: true,
  total: true,
  cree_le: true,
  lignes: {
    select: { produit_id: true, nom_produit: true, prix_unitaire: true, quantite: true },
    orderBy: [{ nom_produit: "asc" as const }, { id: "asc" as const }],
  },
};

// ------------------------------------------------------------
// Cle unique
// ------------------------------------------------------------

// La cle envoyee par le telephone est rangee avec l'identifiant du point de contact :
// la meme cle ne peut donc pas etre reutilisee sur un autre QR code.
function cleStockee(pointContactId: string, cle: string): string {
  return `${pointContactId}:${cle}`;
}

// Vrai si l'erreur vient d'une contrainte "unique" de la base (code Prisma P2002).
function estErreurDoublon(erreur: unknown): boolean {
  return (
    typeof erreur === "object" &&
    erreur !== null &&
    "code" in erreur &&
    (erreur as { code: unknown }).code === "P2002"
  );
}

async function trouverCommandeParCle(pointContactId: string, cle: string) {
  return prisma.commande.findUnique({
    where: { cle_idempotence: cleStockee(pointContactId, cle) },
    select: SELECTION_COMMANDE,
  });
}

// ------------------------------------------------------------
// Verification du QR code
// ------------------------------------------------------------

async function verifierQr(code: string) {
  const point = await prisma.pointContact.findUnique({
    where: { code_public: code },
    select: {
      id: true,
      nom: true,
      site_id: true,
      actif: true,
      revoque_le: true,
      supprime_le: true,
      organisation_id: true,
      site: { select: { nom: true } },
      organisation: { select: { statut: true, supprime_le: true, catalogue_actif: true } },
    },
  });

  if (!point) {
    return { etat: "qr_inconnu" as const };
  }
  if (point.supprime_le !== null || point.revoque_le !== null || !point.actif) {
    return { etat: "qr_desactive" as const };
  }
  if (point.organisation.supprime_le !== null || point.organisation.statut === "SUSPENDU") {
    return { etat: "organisation_suspendue" as const };
  }
  if (!point.organisation.catalogue_actif) {
    return { etat: "catalogue_inactif" as const };
  }
  return { etat: "ok" as const, point };
}

// ------------------------------------------------------------
// Notification "Nouvelle commande"
// ------------------------------------------------------------

// 4500 devient "4 500".
function formaterMontant(montant: number): string {
  return String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

// Destinataires : les responsables de l'organisation et les gestionnaires du site de la commande.
// Une panne ici ne doit JAMAIS faire perdre la commande, qui est deja enregistree.
async function notifierNouvelleCommande(
  organisationId: string,
  siteId: string,
  commande: { id: string; numero: number; total: number; quantiteTotale: number },
  nomPoint: string,
  nomSite: string,
): Promise<void> {
  const destinataires = await prisma.utilisateur.findMany({
    where: {
      organisation_id: organisationId,
      actif: true,
      supprime_le: null,
      OR: [
        { role: "RESPONSABLE" },
        { role: "GESTIONNAIRE", utilisateurs_sites: { some: { site_id: siteId } } },
      ],
    },
    select: { id: true },
  });
  if (destinataires.length === 0) {
    return;
  }

  const titre = `Nouvelle commande n° ${commande.numero} : ${nomPoint}`;
  const message = `${nomSite} - ${commande.quantiteTotale} article${
    commande.quantiteTotale > 1 ? "s" : ""
  }, ${formaterMontant(commande.total)} FCFA`;

  await prisma.notification.createMany({
    data: destinataires.map((utilisateur) => ({
      organisation_id: organisationId,
      utilisateur_id: utilisateur.id,
      commande_id: commande.id,
      type: "NOUVELLE_COMMANDE",
      titre,
      message,
    })),
  });
}

// ------------------------------------------------------------
// Enregistrement d'une commande
// ------------------------------------------------------------

export async function creerCommande(
  code: string,
  corps: CorpsCommande,
): Promise<ResultatCreationCommande> {
  // 1. Le QR code donne l'organisation, le site et le point de contact (table, comptoir, stand...).
  const verification = await verifierQr(code);
  if (verification.etat !== "ok") {
    return { etat: verification.etat };
  }
  const { point } = verification;

  // 2. Commande deja enregistree avec cette cle : on la renvoie, sans rien recreer.
  const existante = await trouverCommandeParCle(point.id, corps.cle_unique);
  if (existante) {
    return { etat: "ok", commande: { ...existante, jeton_suivi: null }, deja_existante: true };
  }

  // 3. Produits lus dans le catalogue de l'organisation du QR : jamais ceux d'une autre organisation.
  // Meme visibilite que le catalogue public : produit actif, categorie active, rien de supprime.
  const produits = await prisma.produit.findMany({
    where: {
      id: { in: corps.lignes.map((ligne) => ligne.produit_id) },
      organisation_id: point.organisation_id,
      actif: true,
      supprime_le: null,
      categorie: { actif: true, supprime_le: null },
    },
    select: { id: true, nom: true, prix: true, en_rupture: true },
  });
  const parId = new Map(produits.map((produit) => [produit.id, produit]));

  // 4. Verification ligne par ligne, puis calcul des prix par le serveur.
  const erreurs: ErreurChamp[] = [];
  const lignes: LigneCalculee[] = [];
  let total = 0;
  let quantiteTotale = 0;

  corps.lignes.forEach((envoyee, index) => {
    const champ = `lignes.${index}.produit_id`;
    const produit = parId.get(envoyee.produit_id);
    if (produit === undefined) {
      erreurs.push({ champ, message: "Ce produit n'est plus disponible." });
      return;
    }
    if (produit.en_rupture) {
      erreurs.push({ champ, message: `${produit.nom} est en rupture de stock.` });
      return;
    }
    lignes.push({
      produit_id: produit.id,
      nom_produit: produit.nom,
      prix_unitaire: produit.prix,
      quantite: envoyee.quantite,
    });
    total += produit.prix * envoyee.quantite;
    quantiteTotale += envoyee.quantite;
  });

  if (erreurs.length === 0 && total > TOTAL_MAX) {
    erreurs.push({ champ: "lignes", message: "Le total de la commande est trop élevé." });
  }
  if (erreurs.length > 0) {
    return { etat: "invalide", erreurs };
  }

  // 5. Jeton de suivi : seul son hachage est garde en base.
  const jeton = randomBytes(32).toString("base64url");

  // 6. Enregistrement en une seule operation : numero court, commande, lignes et premiere ligne d'historique.
  // Le compteur de l'organisation est incremente dans la meme transaction : si la commande
  // est refusee par la base (cle deja utilisee), le numero n'est pas consomme.
  try {
    const commande = await prisma.$transaction(async (tx) => {
      const organisation = await tx.organisation.update({
        where: { id: point.organisation_id },
        data: { compteur_commandes: { increment: 1 } },
        select: { compteur_commandes: true },
      });

      return tx.commande.create({
        data: {
          organisation_id: point.organisation_id,
          site_id: point.site_id,
          point_contact_id: point.id,
          numero: organisation.compteur_commandes,
          client_nom: corps.client_nom ?? null,
          client_tel: corps.client_tel ?? null,
          remarque: corps.remarque ?? null,
          total,
          cle_idempotence: cleStockee(point.id, corps.cle_unique),
          jeton_suivi_hash: empreinteJeton(jeton),
          lignes: {
            create: lignes.map((ligne) => ({ organisation_id: point.organisation_id, ...ligne })),
          },
          suivis: {
            create: {
              organisation_id: point.organisation_id,
              type: "CHANGEMENT_STATUT",
              ancien_statut: null,
              nouveau_statut: "NOUVELLE",
            },
          },
        },
        select: SELECTION_COMMANDE,
      });
    });

    // 7. Notification : protegee, la commande est deja enregistree.
    try {
      await notifierNouvelleCommande(
        point.organisation_id,
        point.site_id,
        { id: commande.id, numero: commande.numero, total: commande.total, quantiteTotale },
        point.nom,
        point.site.nom,
      );
    } catch (erreur) {
      console.error("Notification non creee pour la commande " + commande.id + " :", erreur);
    }

    // 8. E-mail aux memes destinataires. On n'attend pas le serveur de messagerie :
    // le client ne doit jamais attendre un e-mail pour voir sa commande confirmee.
    void envoyerEmailsNouvelleCommande(commande.id).catch((erreur: unknown) => {
      console.error("E-mail non envoye pour la commande " + commande.id + " :", erreur);
    });

    return { etat: "ok", commande: { ...commande, jeton_suivi: jeton }, deja_existante: false };
  } catch (erreur) {
    // Deux envois identiques au meme instant : la base en refuse un,
    // on renvoie la commande qui a ete creee par l'autre.
    if (estErreurDoublon(erreur)) {
      const creee = await trouverCommandeParCle(point.id, corps.cle_unique);
      if (creee) {
        return { etat: "ok", commande: { ...creee, jeton_suivi: null }, deja_existante: true };
      }
    }
    throw erreur;
  }
}