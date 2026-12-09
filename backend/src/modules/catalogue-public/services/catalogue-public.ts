import type { MiseEnAvant } from "../../../../generated/prisma/client";
import { prisma } from "../../../configuration/base-de-donnees";
import { SELECTION_IMAGE, mettreEnFormeImage } from "../../catalogue/services/images";
import { MISES_EN_AVANT } from "../../catalogue/validations/catalogue";
import type { DonneesRechercheCatalogue } from "../validations/catalogue-public";
import { AUCUNE_NOTE, lireAvisProduit, lireNotesProduits } from "./notes-produits";

// Catalogue vu par le client, sans connexion. L'organisation est toujours retrouvee par le code du QR.
// Visible : produit actif et non supprime, dans une categorie active et non supprimee.
// Un produit en rupture reste visible (avec en_rupture), mais ne pourra pas etre commande.
// Les produits mis en avant (carrousel et rubriques) sont choisis par le commercant.

export type EtatErreurCatalogue =
  | "qr_inconnu"
  | "qr_desactive"
  | "organisation_suspendue"
  | "catalogue_inactif";

// Le carrousel reste leger sur un telephone : quelques produits seulement par rubrique.
const MAXIMUM_PAR_RUBRIQUE = 8;

const SELECTION_PRODUIT_PUBLIC = {
  id: true,
  categorie_id: true,
  nom: true,
  description: true,
  prix: true,
  en_rupture: true,
  mise_en_avant: true,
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
  mise_en_avant: MiseEnAvant | null;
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
    mise_en_avant: produit.mise_en_avant,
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

// Ajoute a chaque produit sa note moyenne et son nombre d'avis : une seule lecture pour toute la liste.
// Un produit sans note recoit AUCUNE_NOTE (note_moyenne a null, jamais un faux 0).
async function ajouterNotes<T extends { id: string }>(organisationId: string, produits: T[]) {
  const notes = await lireNotesProduits(
    organisationId,
    produits.map((produit: T) => produit.id),
  );
  return produits.map((produit: T) => ({ ...produit, ...(notes.get(produit.id) ?? AUCUNE_NOTE) }));
}

// Produits mis en avant, rubrique par rubrique, sans tenir compte de la recherche en cours.
async function lireMisesEnAvant(organisationId: string) {
  const parRubrique = await Promise.all(
    MISES_EN_AVANT.map((rubrique) =>
      prisma.produit.findMany({
        where: { ...conditionsVisibles(organisationId), mise_en_avant: rubrique },
        select: SELECTION_PRODUIT_PUBLIC,
        orderBy: [{ categorie: { ordre: "asc" } }, { ordre: "asc" }, { nom: "asc" }, { id: "asc" }],
        take: MAXIMUM_PAR_RUBRIQUE,
      }),
    ),
  );
  return ajouterNotes(organisationId, parRubrique.flat().map(mettreEnForme));
}

// Minuscules et sans accents : les majuscules et les accents ne comptent pas dans la recherche.
export function simplifierTexte(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\u0153/g, "oe")
    .replace(/\u00e6/g, "ae");
}

// Liste des produits : recherche (tous les mots doivent etre trouves), categorie, rubrique et pagination.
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
      ...(filtres.mise_en_avant !== undefined ? { mise_en_avant: filtres.mise_en_avant } : {}),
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

  const misesEnAvant = await lireMisesEnAvant(point.organisation_id);
  const produitsAvecNotes = await ajouterNotes(point.organisation_id, lus.map(mettreEnForme));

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
      mises_en_avant: misesEnAvant,
      produits: produitsAvecNotes,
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
  const notes = await lireNotesProduits(verification.point.organisation_id, [produit.id]);
  const noteProduit = notes.get(produit.id) ?? AUCUNE_NOTE;
  return { etat: "ok" as const, donnees: { ...mettreEnForme(produit), ...noteProduit } };
}

// Avis d'un produit visible de l'organisation du QR code : note, nombre d'avis et commentaires publies.
export async function lireAvisProduitPublic(code: string, produitId: string) {
  const verification = await verifierQrCatalogue(code);
  if (verification.etat !== "ok") {
    return { etat: verification.etat };
  }
  const organisationId = verification.point.organisation_id;

  const produit = await prisma.produit.findFirst({
    where: { ...conditionsVisibles(organisationId), id: produitId },
    select: { id: true },
  });
  if (!produit) {
    return { etat: "produit_introuvable" as const };
  }
  return { etat: "ok" as const, donnees: await lireAvisProduit(organisationId, produit.id) };
}