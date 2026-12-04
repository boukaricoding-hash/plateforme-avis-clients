import type { Request, Response } from "express";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import {
  creerCategorie,
  listerCategories,
  modifierCategorie,
  supprimerCategorie,
} from "../services/categories";
import {
  schemaCreationCategorie,
  schemaIdCategorie,
  schemaModificationCategorie,
} from "../validations/catalogue";

// Les controles d'acces ont deja rempli cette valeur ; on verifie quand meme.
function contexte(req: Request) {
  const organisationId = req.organisationId;
  return organisationId ? { organisationId } : null;
}

function repondreNonConnecte(res: Response): void {
  res.status(401).json({ code: "NON_CONNECTE", message: "Vous n'êtes pas connecté.", details: null });
}

// GET /api/v1/catalogue/categories
export async function listerLesCategories(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const categories = await listerCategories(ctx.organisationId);
  res.status(200).json({ categories });
}

// POST /api/v1/catalogue/categories
export async function creerUneCategorie(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const lecture = schemaCreationCategorie.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const categorie = await creerCategorie(ctx.organisationId, lecture.data);
  res.status(201).json({ categorie });
}

// PATCH /api/v1/catalogue/categories/:id
export async function modifierUneCategorie(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdCategorie.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);
  const lecture = schemaModificationCategorie.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const categorie = await modifierCategorie(ctx.organisationId, identifiant.data.id, lecture.data);
  if (!categorie) return repondreNonTrouve(res, "Catégorie introuvable.");
  res.status(200).json({ categorie });
}

// DELETE /api/v1/catalogue/categories/:id
// Refusee (409) tant qu'il reste des produits dans la categorie.
export async function supprimerUneCategorie(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdCategorie.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  const resultat = await supprimerCategorie(ctx.organisationId, identifiant.data.id);
  if (resultat.etat === "introuvable") {
    return repondreNonTrouve(res, "Catégorie introuvable.");
  }
  if (resultat.etat === "a_des_produits") {
    res.status(409).json({
      code: "CATEGORIE_NON_VIDE",
      message:
        "Cette catégorie contient encore des produits. Déplacez-les ou supprimez-les d'abord.",
      details: { nombre_produits: resultat.nombre_produits },
    });
    return;
  }
  res.status(200).json({ id: resultat.id });
}