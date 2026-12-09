import type { Request, Response } from "express";
import { schemaCodePublic } from "../../avis-public/validations/code-public";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import {
  lireAvisProduitPublic,
  lireCataloguePublic,
  lireProduitPublic,
  type EtatErreurCatalogue,
} from "../services/catalogue-public";
import { schemaProduitPublic, schemaRechercheCatalogue } from "../validations/catalogue-public";

// Une erreur claire par situation : l'application du client choisit la page a afficher avec "code".
const ERREURS: Record<EtatErreurCatalogue, { statut: number; code: string; message: string }> = {
  qr_inconnu: { statut: 404, code: "QR_INCONNU", message: "Ce QR code n'existe pas." },
  qr_desactive: { statut: 410, code: "QR_DESACTIVE", message: "Ce QR code est désactivé." },
  organisation_suspendue: {
    statut: 403,
    code: "ORGANISATION_SUSPENDUE",
    message: "Ce service est momentanément indisponible.",
  },
  catalogue_inactif: {
    statut: 409,
    code: "CATALOGUE_INACTIF",
    message: "Le catalogue n'est pas disponible pour le moment.",
  },
};

function repondreErreur(res: Response, etat: EtatErreurCatalogue): void {
  const erreur = ERREURS[etat];
  res.status(erreur.statut).json({ code: erreur.code, message: erreur.message, details: null });
}

// GET /public/q/:code/catalogue (?q=...&categorie_id=...&page=1&limite=20)
export async function lireLeCataloguePublic(req: Request, res: Response): Promise<void> {
  // Prix et ruptures peuvent changer a tout moment : on interdit la mise en cache.
  res.set("Cache-Control", "no-store");

  // Un code mal forme recoit la meme reponse qu'un code inconnu.
  const lectureCode = schemaCodePublic.safeParse(req.params);
  if (!lectureCode.success) return repondreErreur(res, "qr_inconnu");

  const filtres = schemaRechercheCatalogue.safeParse(req.query);
  if (!filtres.success) return repondreDonneesInvalides(res, filtres.error);

  const resultat = await lireCataloguePublic(lectureCode.data.code, filtres.data);
  if (resultat.etat !== "ok") return repondreErreur(res, resultat.etat);
  res.status(200).json(resultat.donnees);
}

// GET /public/q/:code/catalogue/produits/:id
export async function lireUnProduitPublic(req: Request, res: Response): Promise<void> {
  res.set("Cache-Control", "no-store");

  const lectureCode = schemaCodePublic.safeParse(req.params);
  if (!lectureCode.success) return repondreErreur(res, "qr_inconnu");

  const lecture = schemaProduitPublic.safeParse(req.params);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const resultat = await lireProduitPublic(lecture.data.code, lecture.data.id);
  if (resultat.etat === "produit_introuvable") {
    return repondreNonTrouve(res, "Produit introuvable.");
  }
  if (resultat.etat !== "ok") return repondreErreur(res, resultat.etat);
  res.status(200).json({ produit: resultat.donnees });
}

// GET /public/q/:code/catalogue/produits/:id/avis
export async function lireUnAvisProduitPublic(req: Request, res: Response): Promise<void> {
  // Les avis changent a chaque publication : on interdit la mise en cache.
  res.set("Cache-Control", "no-store");

  const lectureCode = schemaCodePublic.safeParse(req.params);
  if (!lectureCode.success) return repondreErreur(res, "qr_inconnu");

  const lecture = schemaProduitPublic.safeParse(req.params);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const resultat = await lireAvisProduitPublic(lecture.data.code, lecture.data.id);
  if (resultat.etat === "produit_introuvable") {
    return repondreNonTrouve(res, "Produit introuvable.");
  }
  if (resultat.etat !== "ok") return repondreErreur(res, resultat.etat);
  res.status(200).json(resultat.donnees);
}