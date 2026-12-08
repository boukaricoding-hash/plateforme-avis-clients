import type { MiseEnAvant, Prisma } from "../../../../generated/prisma/client";
import { prisma } from "../../../configuration/base-de-donnees";
import type {
  DonneesCreationProduit,
  DonneesModificationProduit,
} from "../validations/catalogue";
import { SELECTION_IMAGE, mettreEnFormeImage } from "./images";

// Les champs renvoyes au navigateur (pas de supprime_le, pas d'organisation_id).
// Les images sont rangees dans l'ordre choisi par le responsable.
const SELECTION_PRODUIT = {
  id: true,
  categorie_id: true,
  nom: true,
  description: true,
  prix: true,
  actif: true,
  en_rupture: true,
  mise_en_avant: true,
  ordre: true,
  cree_le: true,
  images: {
    select: SELECTION_IMAGE,
    orderBy: [{ ordre: "asc" }, { cree_le: "asc" }],
  },
} satisfies Prisma.ProduitSelect;

type ProduitLu = {
  id: string;
  categorie_id: string;
  nom: string;
  description: string | null;
  prix: number;
  actif: boolean;
  en_rupture: boolean;
  mise_en_avant: MiseEnAvant | null;
  ordre: number;
  cree_le: Date;
  images: { id: string; chemin: string; ordre: number }[];
};

// Met le produit sous la forme envoyee au navigateur : images avec leur adresse publique.
function mettreEnForme(produit: ProduitLu) {
  return {
    id: produit.id,
    categorie_id: produit.categorie_id,
    nom: produit.nom,
    description: produit.description,
    prix: produit.prix,
    actif: produit.actif,
    en_rupture: produit.en_rupture,
    mise_en_avant: produit.mise_en_avant,
    ordre: produit.ordre,
    cree_le: produit.cree_le,
    images: produit.images.map(mettreEnFormeImage),
  };
}

export type ResultatCreationProduit =
  | { etat: "ok"; produit: ReturnType<typeof mettreEnForme> }
  | { etat: "categorie_introuvable" };

export type ResultatModificationProduit =
  | { etat: "ok"; produit: ReturnType<typeof mettreEnForme> }
  | { etat: "produit_introuvable" }
  | { etat: "categorie_introuvable" };

// Une description vide est enregistree comme "pas de description".
function descriptionPourBase(texte: string | null | undefined): string | null {
  if (texte === undefined || texte === null || texte === "") {
    return null;
  }
  return texte;
}

// La categorie doit exister, ne pas etre supprimee, et etre dans CETTE organisation.
async function categorieExiste(organisationId: string, categorieId: string): Promise<boolean> {
  const categorie = await prisma.categorieProduit.findFirst({
    where: { id: categorieId, organisation_id: organisationId, supprime_le: null },
    select: { id: true },
  });
  return categorie !== null;
}

// Tous les produits de l'organisation, par categorie puis dans l'ordre choisi.
// Filtre facultatif : une seule categorie.
export async function listerProduits(organisationId: string, categorieId?: string) {
  const produits = await prisma.produit.findMany({
    where: {
      organisation_id: organisationId,
      supprime_le: null,
      ...(categorieId !== undefined ? { categorie_id: categorieId } : {}),
    },
    select: SELECTION_PRODUIT,
    orderBy: [{ categorie: { ordre: "asc" } }, { ordre: "asc" }, { nom: "asc" }],
  });
  return produits.map(mettreEnForme);
}

// Renvoie null si le produit n'existe pas dans CETTE organisation.
export async function lireProduit(organisationId: string, produitId: string) {
  const produit = await prisma.produit.findFirst({
    where: { id: produitId, organisation_id: organisationId, supprime_le: null },
    select: SELECTION_PRODUIT,
  });
  return produit ? mettreEnForme(produit) : null;
}

// Sans ordre envoye, le produit est place a la fin de sa categorie.
export async function creerProduit(
  organisationId: string,
  donnees: DonneesCreationProduit,
): Promise<ResultatCreationProduit> {
  if (!(await categorieExiste(organisationId, donnees.categorie_id))) {
    return { etat: "categorie_introuvable" };
  }

  let ordre = donnees.ordre;
  if (ordre === undefined) {
    const fin = await prisma.produit.aggregate({
      where: {
        organisation_id: organisationId,
        categorie_id: donnees.categorie_id,
        supprime_le: null,
      },
      _max: { ordre: true },
    });
    ordre = (fin._max.ordre ?? -1) + 1;
  }

  const produit = await prisma.produit.create({
    data: {
      organisation_id: organisationId,
      categorie_id: donnees.categorie_id,
      nom: donnees.nom,
      description: descriptionPourBase(donnees.description),
      prix: donnees.prix,
      actif: donnees.actif,
      en_rupture: donnees.en_rupture,
      // absent ou null = produit non mis en avant
      mise_en_avant: donnees.mise_en_avant ?? null,
      ordre,
    },
    select: SELECTION_PRODUIT,
  });
  return { etat: "ok", produit: mettreEnForme(produit) };
}

// Modifie seulement les champs envoyes. Changer categorie_id deplace le produit.
export async function modifierProduit(
  organisationId: string,
  produitId: string,
  donnees: DonneesModificationProduit,
): Promise<ResultatModificationProduit> {
  if (
    donnees.categorie_id !== undefined &&
    !(await categorieExiste(organisationId, donnees.categorie_id))
  ) {
    return { etat: "categorie_introuvable" };
  }

  const resultat = await prisma.produit.updateMany({
    where: { id: produitId, organisation_id: organisationId, supprime_le: null },
    data: {
      ...(donnees.categorie_id !== undefined ? { categorie_id: donnees.categorie_id } : {}),
      ...(donnees.nom !== undefined ? { nom: donnees.nom } : {}),
      ...(donnees.description !== undefined
        ? { description: descriptionPourBase(donnees.description) }
        : {}),
      ...(donnees.prix !== undefined ? { prix: donnees.prix } : {}),
      ...(donnees.actif !== undefined ? { actif: donnees.actif } : {}),
      ...(donnees.en_rupture !== undefined ? { en_rupture: donnees.en_rupture } : {}),
      // null retire la mise en avant ; absent = inchange
      ...(donnees.mise_en_avant !== undefined ? { mise_en_avant: donnees.mise_en_avant } : {}),
      ...(donnees.ordre !== undefined ? { ordre: donnees.ordre } : {}),
    },
  });
  if (resultat.count === 0) {
    return { etat: "produit_introuvable" };
  }

  const produit = await lireProduit(organisationId, produitId);
  if (!produit) {
    return { etat: "produit_introuvable" };
  }
  return { etat: "ok", produit };
}

// Suppression douce (supprime_le) : les commandes deja passees gardent leur historique.
// Renvoie false si le produit n'existe pas dans CETTE organisation (ou deja supprime).
export async function supprimerProduit(
  organisationId: string,
  produitId: string,
): Promise<boolean> {
  const resultat = await prisma.produit.updateMany({
    where: { id: produitId, organisation_id: organisationId, supprime_le: null },
    data: { supprime_le: new Date() },
  });
  return resultat.count > 0;
}