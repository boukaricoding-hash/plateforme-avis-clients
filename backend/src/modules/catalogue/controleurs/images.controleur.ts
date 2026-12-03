import type { Request, Response } from "express";
import multer from "multer";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import {
  ajouterImage,
  ordonnerImages,
  supprimerImage,
  TAILLE_MAX_IMAGE,
} from "../services/images";
import { schemaIdImage, schemaIdProduit, schemaOrdreImages } from "../validations/catalogue";

// Reception du fichier : en memoire (5 Mo au plus), un seul fichier, aucun autre champ.
// Le fichier n'est ecrit sur le disque par le service qu'apres verification de son contenu.
const recevoirFichier = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAILLE_MAX_IMAGE, files: 1, fields: 0 },
}).single("image");

// Les controles d'acces ont deja rempli cette valeur ; on verifie quand meme.
function contexte(req: Request) {
  const organisationId = req.organisationId;
  return organisationId ? { organisationId } : null;
}

function repondreNonConnecte(res: Response): void {
  res.status(401).json({ code: "NON_CONNECTE", message: "Vous n'êtes pas connecté.", details: null });
}

function repondreImageInvalide(res: Response, code: string, message: string): void {
  res.status(400).json({ code, message, details: null });
}

// Lit le fichier envoye. Renvoie false (et repond) si la reception a echoue.
function lireEnvoi(req: Request, res: Response): Promise<boolean> {
  return new Promise((resolve, reject) => {
    recevoirFichier(req, res, (erreur: unknown) => {
      if (erreur === undefined || erreur === null) {
        resolve(true);
        return;
      }
      if (erreur instanceof multer.MulterError) {
        if (erreur.code === "LIMIT_FILE_SIZE") {
          repondreImageInvalide(res, "IMAGE_TROP_VOLUMINEUSE", "L'image est trop volumineuse : 5 Mo au maximum.");
        } else {
          repondreImageInvalide(res, "IMAGE_INVALIDE", "Envoyez un seul fichier, dans le champ « image ».");
        }
        resolve(false);
        return;
      }
      // Autre erreur : elle remonte au gestionnaire d'erreurs du serveur (reponse 500 generique).
      reject(erreur);
    });
  });
}

// POST /api/v1/catalogue/produits/:id/images (envoi d'un fichier dans le champ "image")
export async function envoyerImageProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdProduit.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  const recu = await lireEnvoi(req, res);
  if (!recu) return;

  if (req.file === undefined) {
    return repondreImageInvalide(res, "IMAGE_MANQUANTE", "Aucun fichier reçu. Envoyez un fichier dans le champ « image ».");
  }

  const resultat = await ajouterImage({
    organisationId: ctx.organisationId,
    produitId: identifiant.data.id,
    contenu: req.file.buffer,
  });

  if (resultat.etat === "image_trop_lourde") {
    return repondreImageInvalide(res, "IMAGE_TROP_VOLUMINEUSE", "L'image est trop volumineuse : 5 Mo au maximum.");
  }
  if (resultat.etat === "format_invalide") {
    return repondreImageInvalide(res, "IMAGE_FORMAT_INVALIDE", "L'image doit être au format JPEG, PNG ou WebP, 5 Mo au maximum.");
  }
  if (resultat.etat === "produit_introuvable") {
    return repondreNonTrouve(res, "Produit introuvable.");
  }
  if (resultat.etat === "limite_atteinte") {
    res.status(409).json({
      code: "IMAGES_LIMITE_ATTEINTE",
      message: "Ce produit a déjà " + resultat.maximum + " images, le maximum autorisé.",
      details: { maximum: resultat.maximum },
    });
    return;
  }
  res.status(201).json({ image: resultat.image });
}

// DELETE /api/v1/catalogue/produits/:id/images/:image_id
export async function retirerImageProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdImage.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  const supprime = await supprimerImage(
    ctx.organisationId,
    identifiant.data.id,
    identifiant.data.image_id,
  );
  if (!supprime) return repondreNonTrouve(res, "Image introuvable.");
  res.status(200).json({ id: identifiant.data.image_id });
}

// PUT /api/v1/catalogue/produits/:id/images/ordre
// La liste doit contenir toutes les images du produit, dans le nouvel ordre.
export async function ordonnerImagesProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdProduit.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);
  const lecture = schemaOrdreImages.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const resultat = await ordonnerImages(ctx.organisationId, identifiant.data.id, lecture.data.images);
  if (resultat.etat === "produit_introuvable") {
    return repondreNonTrouve(res, "Produit introuvable.");
  }
  if (resultat.etat === "liste_differente") {
    return repondreImageInvalide(
      res,
      "IMAGES_DIFFERENTES",
      "La liste doit contenir toutes les images du produit, ni plus ni moins.",
    );
  }
  res.status(200).json({ images: resultat.images });
}