import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { prisma } from "../../../configuration/base-de-donnees";
import { detecterFormatLogo } from "../../organisations/services/logo";

// ------------------------------------------------------------
// Images des produits (catalogue)
// ------------------------------------------------------------
// Chaque image envoyee est verifiee d'apres son contenu reel, reduite puis convertie en WebP.
// Le fichier est range dans un dossier du serveur sous un nom genere (jamais celui envoye).
// La base garde seulement le nom du fichier (colonne "chemin") ; l'adresse publique est
// construite par urlImage().

// Taille maximale d'une image envoyee : 5 Mo.
export const TAILLE_MAX_IMAGE = 5 * 1024 * 1024;

// Nombre maximal d'images par produit.
export const IMAGES_MAX_PAR_PRODUIT = 10;

// Debut de l'adresse publique d'une image de produit.
export const PREFIXE_URL_IMAGE = "/api/v1/images-produits/";

// Taille maximale apres reduction : 1200 pixels sur le plus grand cote.
const COTE_MAX = 1200;
const QUALITE_WEBP = 80;
// Refuse les images aux dimensions demesurees (protection de la memoire du serveur).
const PIXELS_MAX = 40_000_000;

const NOM_FICHIER_IMAGE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

// Dossier des images : IMAGES_PRODUITS_DOSSIER s'il est renseigne, sinon televersements/produits
// a cote du serveur (dans Docker, ce dossier sera place sur un volume).
export function dossierImagesProduits(): string {
  const configure = process.env["IMAGES_PRODUITS_DOSSIER"];
  if (configure !== undefined && configure.trim() !== "") {
    return path.resolve(configure.trim());
  }
  return path.join(process.cwd(), "televersements", "produits");
}

export function urlImage(nomFichier: string): string {
  return PREFIXE_URL_IMAGE + nomFichier;
}

// Les champs renvoyes au navigateur (pas d'organisation_id, pas de nom de fichier brut).
export const SELECTION_IMAGE = {
  id: true,
  chemin: true,
  ordre: true,
} as const;

export function mettreEnFormeImage(image: { id: string; chemin: string; ordre: number }) {
  return { id: image.id, url: urlImage(image.chemin), ordre: image.ordre };
}

export type ResultatAjoutImage =
  | { etat: "ok"; image: { id: string; url: string; ordre: number } }
  | { etat: "format_invalide" }
  | { etat: "image_trop_lourde" }
  | { etat: "produit_introuvable" }
  | { etat: "limite_atteinte"; maximum: number };

export type ResultatOrdreImages =
  | { etat: "ok"; images: { id: string; url: string; ordre: number }[] }
  | { etat: "produit_introuvable" }
  | { etat: "liste_differente" };

// Supprime un fichier. Une erreur (fichier deja absent, par exemple) ne bloque jamais l'action.
async function supprimerFichierImage(nomFichier: string): Promise<void> {
  if (!NOM_FICHIER_IMAGE.test(nomFichier)) {
    return;
  }
  try {
    await fs.unlink(path.join(dossierImagesProduits(), nomFichier));
  } catch (erreur) {
    console.error("Image produit : fichier non supprime (" + nomFichier + ") :", erreur);
  }
}

// Reduit l'image (orientation corrigee, 1200 px maximum, jamais agrandie) et la convertit en WebP.
async function convertirEnWebp(contenu: Buffer): Promise<Buffer> {
  return sharp(contenu, { limitInputPixels: PIXELS_MAX })
    .rotate()
    .resize({ width: COTE_MAX, height: COTE_MAX, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITE_WEBP })
    .toBuffer();
}

async function lireImages(organisationId: string, produitId: string) {
  const images = await prisma.imageProduit.findMany({
    where: { produit_id: produitId, organisation_id: organisationId },
    select: SELECTION_IMAGE,
    orderBy: [{ ordre: "asc" }, { cree_le: "asc" }],
  });
  return images.map(mettreEnFormeImage);
}

// Ajoute une image a la fin des images du produit. L'organisation vient toujours de la session.
export async function ajouterImage(params: {
  organisationId: string;
  produitId: string;
  contenu: Buffer;
}): Promise<ResultatAjoutImage> {
  if (params.contenu.length > TAILLE_MAX_IMAGE) {
    return { etat: "image_trop_lourde" };
  }
  // Format reconnu d'apres les premiers octets : PNG, JPEG ou WebP seulement.
  if (detecterFormatLogo(params.contenu) === null) {
    return { etat: "format_invalide" };
  }

  const produit = await prisma.produit.findFirst({
    where: { id: params.produitId, organisation_id: params.organisationId, supprime_le: null },
    select: { id: true },
  });
  if (!produit) {
    return { etat: "produit_introuvable" };
  }

  const fin = await prisma.imageProduit.aggregate({
    where: { produit_id: produit.id, organisation_id: params.organisationId },
    _max: { ordre: true },
    _count: { _all: true },
  });
  if (fin._count._all >= IMAGES_MAX_PAR_PRODUIT) {
    return { etat: "limite_atteinte", maximum: IMAGES_MAX_PAR_PRODUIT };
  }

  // Une image illisible ou abimee fait echouer sharp : on la refuse comme un format invalide.
  let webp: Buffer;
  try {
    webp = await convertirEnWebp(params.contenu);
  } catch {
    return { etat: "format_invalide" };
  }

  // 1. Ecriture du fichier sous un nom genere par le serveur ("wx" : jamais d'ecrasement).
  const dossier = dossierImagesProduits();
  await fs.mkdir(dossier, { recursive: true });
  const nom = randomUUID() + ".webp";
  await fs.writeFile(path.join(dossier, nom), webp, { flag: "wx" });

  // 2. Enregistrement en base. Si elle echoue, le fichier est retire : pas de fichier orphelin.
  try {
    const image = await prisma.imageProduit.create({
      data: {
        organisation_id: params.organisationId,
        produit_id: produit.id,
        chemin: nom,
        ordre: (fin._max.ordre ?? -1) + 1,
      },
      select: SELECTION_IMAGE,
    });
    return { etat: "ok", image: mettreEnFormeImage(image) };
  } catch (erreur) {
    await fs.unlink(path.join(dossier, nom)).catch(() => undefined);
    throw erreur;
  }
}

// Supprime une image du produit (ligne en base, puis fichier).
// Renvoie false si l'image n'existe pas pour ce produit dans CETTE organisation.
export async function supprimerImage(
  organisationId: string,
  produitId: string,
  imageId: string,
): Promise<boolean> {
  const image = await prisma.imageProduit.findFirst({
    where: {
      id: imageId,
      produit_id: produitId,
      organisation_id: organisationId,
      produit: { supprime_le: null },
    },
    select: { id: true, chemin: true },
  });
  if (!image) {
    return false;
  }

  await prisma.imageProduit.delete({ where: { id: image.id }, select: { id: true } });
  await supprimerFichierImage(image.chemin);
  return true;
}

// Nouvel ordre des images : la liste doit contenir toutes les images du produit, ni plus ni moins.
export async function ordonnerImages(
  organisationId: string,
  produitId: string,
  identifiants: string[],
): Promise<ResultatOrdreImages> {
  const produit = await prisma.produit.findFirst({
    where: { id: produitId, organisation_id: organisationId, supprime_le: null },
    select: { id: true },
  });
  if (!produit) {
    return { etat: "produit_introuvable" };
  }

  const resultat = await prisma.$transaction(async (tx) => {
    const existantes = await tx.imageProduit.findMany({
      where: { produit_id: produit.id, organisation_id: organisationId },
      select: { id: true },
    });
    const idsExistants = new Set(existantes.map((image) => image.id));
    const memeListe =
      idsExistants.size === identifiants.length && identifiants.every((id) => idsExistants.has(id));
    if (!memeListe) {
      return false;
    }

    for (const [position, id] of identifiants.entries()) {
      await tx.imageProduit.updateMany({
        where: { id, produit_id: produit.id, organisation_id: organisationId },
        data: { ordre: position },
      });
    }
    return true;
  });
  if (!resultat) {
    return { etat: "liste_differente" };
  }

  return { etat: "ok", images: await lireImages(organisationId, produit.id) };
}