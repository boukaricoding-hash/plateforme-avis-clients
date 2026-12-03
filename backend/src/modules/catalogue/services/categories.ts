import { prisma } from "../../../configuration/base-de-donnees";
import type {
  DonneesCreationCategorie,
  DonneesModificationCategorie,
} from "../validations/catalogue";

// Les champs renvoyes au navigateur (pas de supprime_le, pas d'organisation_id).
// Le nombre de produits ne compte que les produits non supprimes.
const SELECTION_CATEGORIE = {
  id: true,
  nom: true,
  ordre: true,
  actif: true,
  cree_le: true,
  _count: { select: { produits: { where: { supprime_le: null } } } },
} as const;

type CategorieLue = {
  id: string;
  nom: string;
  ordre: number;
  actif: boolean;
  cree_le: Date;
  _count: { produits: number };
};

// Met la categorie sous la forme envoyee au navigateur : nombre_produits au lieu de _count.
function mettreEnForme(categorie: CategorieLue) {
  return {
    id: categorie.id,
    nom: categorie.nom,
    ordre: categorie.ordre,
    actif: categorie.actif,
    cree_le: categorie.cree_le,
    nombre_produits: categorie._count.produits,
  };
}

export type ResultatSuppressionCategorie =
  | { etat: "ok"; id: string }
  | { etat: "introuvable" }
  | { etat: "a_des_produits"; nombre_produits: number };

// Toutes les categories de l'organisation, dans l'ordre choisi par le responsable.
export async function listerCategories(organisationId: string) {
  const categories = await prisma.categorieProduit.findMany({
    where: { organisation_id: organisationId, supprime_le: null },
    select: SELECTION_CATEGORIE,
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
  });
  return categories.map(mettreEnForme);
}

async function lireCategorie(organisationId: string, categorieId: string) {
  const categorie = await prisma.categorieProduit.findFirst({
    where: { id: categorieId, organisation_id: organisationId, supprime_le: null },
    select: SELECTION_CATEGORIE,
  });
  return categorie ? mettreEnForme(categorie) : null;
}

// Sans ordre envoye, la categorie est placee a la fin de la liste.
export async function creerCategorie(organisationId: string, donnees: DonneesCreationCategorie) {
  let ordre = donnees.ordre;
  if (ordre === undefined) {
    const fin = await prisma.categorieProduit.aggregate({
      where: { organisation_id: organisationId, supprime_le: null },
      _max: { ordre: true },
    });
    ordre = (fin._max.ordre ?? -1) + 1;
  }

  const categorie = await prisma.categorieProduit.create({
    data: {
      organisation_id: organisationId,
      nom: donnees.nom,
      ordre,
      actif: donnees.actif,
    },
    select: SELECTION_CATEGORIE,
  });
  return mettreEnForme(categorie);
}

// Renvoie null si la categorie n'existe pas dans CETTE organisation.
export async function modifierCategorie(
  organisationId: string,
  categorieId: string,
  donnees: DonneesModificationCategorie,
) {
  const resultat = await prisma.categorieProduit.updateMany({
    where: { id: categorieId, organisation_id: organisationId, supprime_le: null },
    data: {
      ...(donnees.nom !== undefined ? { nom: donnees.nom } : {}),
      ...(donnees.ordre !== undefined ? { ordre: donnees.ordre } : {}),
      ...(donnees.actif !== undefined ? { actif: donnees.actif } : {}),
    },
  });
  if (resultat.count === 0) {
    return null;
  }
  return lireCategorie(organisationId, categorieId);
}

// Suppression douce (supprime_le).
// - introuvable : la categorie n'est pas dans CETTE organisation (ou deja supprimee).
// - a_des_produits : il reste des produits dedans, le responsable doit d'abord les deplacer ou les supprimer.
export async function supprimerCategorie(
  organisationId: string,
  categorieId: string,
): Promise<ResultatSuppressionCategorie> {
  return prisma.$transaction(async (tx) => {
    const categorie = await tx.categorieProduit.findFirst({
      where: { id: categorieId, organisation_id: organisationId, supprime_le: null },
      select: { id: true },
    });
    if (!categorie) {
      return { etat: "introuvable" };
    }

    const nombreProduits = await tx.produit.count({
      where: { categorie_id: categorie.id, organisation_id: organisationId, supprime_le: null },
    });
    if (nombreProduits > 0) {
      return { etat: "a_des_produits", nombre_produits: nombreProduits };
    }

    await tx.categorieProduit.update({
      where: { id: categorie.id },
      data: { supprime_le: new Date() },
    });
    return { etat: "ok", id: categorie.id };
  });
}