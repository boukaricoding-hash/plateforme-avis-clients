import { prisma } from "../../../configuration/base-de-donnees";
import { SELECTION_IMAGE, mettreEnFormeImage } from "../../catalogue/services/images";
import type { DonneesRechercheCatalogue } from "../validations/catalogue-public";

// Catalogue vu par le client, sans connexion. L'organisation est toujours retrouvee par le code du QR.
// Visible : produit actif et non supprime, dans une categorie active et non supprimee.
// Un produit en rupture reste visible (avec en_rupture), mais ne pourra pas etre commande.

export type EtatErreurCatalogue =
  | "qr_inconnu"
  | "qr_desactive"
  | "organisation_suspendue"
  | "catalogue_inactif";

const SELECTION_PRODUIT_PUBLIC = {
  id: true,
  categorie_id: true,
  nom: true,
  description: true,
  prix: true,
  en_rupture: true,
  images: {
    select: SELECTION_IMAGE,
    orderBy: [{ ordre: "asc" as const }, { cree_le: "asc" as const }],
  },
};

type ProduitLu = {
  id: string;
  categorie_id: string;
  nom: string;
  description: string | null;
  prix: number;
  en_rupture: boolean;
  images: { id: string; chemin: string; ordre: number }[];
};

function mettreEnForme(produit: ProduitLu) {
  return {
    id: produit.id,
    categorie_id: produit.categorie_id,
    nom: produit.nom,
    description: produit.description,
    prix: produit.prix,
    en_rupture: produit.en_rupture,
    images: produit.images.map(mettreEnFormeImage),
  };
}

// Conditions communes : jamais un produit d'une autre organisation, cache ou supprime.
function conditionsVisibles(organisationId: string) {
  return {
    organisation_id: organisationId,
    actif: true,
    supprime_le: null,
    categorie: { actif: true, supprime_le: null },
  };
}

// Le catalogue ne depend pas du questionnaire : un QR peut proposer seulement le catalogue.
async function verifierQrCatalogue(code: string) {
  const point = await prisma.pointContact.findUnique({
    where: { code_public: code },
    select: {
      nom: true,
      type: true,
      actif: true,
      revoque_le: true,
      supprime_le: true,
      organisation_id: true,
      organisation: {
        select: {
          nom: true,
          logo_url: true,
          couleur_principale: true,
          langue_defaut: true,
          statut: true,
          supprime_le: true,
          catalogue_actif: true,
        },
      },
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

// Minuscules et sans accents : "Café Glacé" devient "cafe glace".
export function simplifierTexte(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

// Liste des produits : recherche (tous les mots doivent etre trouves), categorie et pagination.
export async function lireCataloguePublic(code: string, filtres: DonneesRechercheCatalogue) {
  const verification = await verifierQrCatalogue(code);
  if (verification.etat !== "ok") {
    return { etat: verification.etat };
  }
  const { point } = verification;
  const visibles = conditionsVisibles(point.organisation_id);

  // Seules les categories qui ont au moins un produit visible sont proposees.
  const categories = await prisma.categorieProduit.findMany({
    where: {
      organisation_id: point.organisation_id,
      actif: true,
      supprime_le: null,
      produits: { some: { actif: true, supprime_le: null } },
    },
    select: { id: true, nom: true },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
  });

  // La recherche sans accents est faite ici (un catalogue de commercant reste petit).
  const candidats = await prisma.produit.findMany({
    where: {
      ...visibles,
      ...(filtres.categorie_id !== undefined ? { categorie_id: filtres.categorie_id } : {}),
    },
    select: { id: true, nom: true, description: true },
    orderBy: [{ categorie: { ordre: "asc" } }, { ordre: "asc" }, { nom: "asc" }, { id: "asc" }],
  });
  const mots = simplifierTexte(filtres.q ?? "").split(/\s+/).filter((mot) => mot !== "");
  const trouves = candidats.filter((produit) => {
    const texte = simplifierTexte(produit.nom + " " + (produit.description ?? ""));
    return mots.every((mot) => texte.includes(mot));
  });

  const debut = (filtres.page - 1) * filtres.limite;
  const idsPage = trouves.slice(debut, debut + filtres.limite).map((produit) => produit.id);
  const lus = await prisma.produit.findMany({
    where: { ...visibles, id: { in: idsPage } },
    select: SELECTION_PRODUIT_PUBLIC,
    orderBy: [{ categorie: { ordre: "asc" } }, { ordre: "asc" }, { nom: "asc" }, { id: "asc" }],
  });

  return {
    etat: "ok" as const,
    donnees: {
      point_contact: { nom: point.nom, type: point.type },
      organisation: {
        nom: point.organisation.nom,
        logo_url: point.organisation.logo_url,
        couleur_principale: point.organisation.couleur_principale,
        langue_defaut: point.organisation.langue_defaut,
      },
      categories,
      produits: lus.map(mettreEnForme),
      pagination: {
        page: filtres.page,
        limite: filtres.limite,
        total: trouves.length,
        pages: Math.ceil(trouves.length / filtres.limite),
      },
    },
  };
}

// Fiche d'un produit visible de l'organisation du QR code.
export async function lireProduitPublic(code: string, produitId: string) {
  const verification = await verifierQrCatalogue(code);
  if (verification.etat !== "ok") {
    return { etat: verification.etat };
  }

  const produit = await prisma.produit.findFirst({
    where: { ...conditionsVisibles(verification.point.organisation_id), id: produitId },
    select: SELECTION_PRODUIT_PUBLIC,
  });
  if (!produit) {
    return { etat: "produit_introuvable" as const };
  }
  return { etat: "ok" as const, donnees: mettreEnForme(produit) };
}