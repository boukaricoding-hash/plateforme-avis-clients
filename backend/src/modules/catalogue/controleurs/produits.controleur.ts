import type { Request, Response } from "express";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import {
  creerProduit,
  listerProduits,
  lireProduit,
  modifierProduit,
  supprimerProduit,
} from "../services/produits";
import {
  schemaCreationProduit,
  schemaFiltreProduits,
  schemaIdProduit,
  schemaModificationProduit,
} from "../validations/catalogue";

// Les controles d'acces ont deja rempli cette valeur ; on verifie quand meme.
function contexte(req: Request) {
  const organisationId = req.organisationId;
  return organisationId ? { organisationId } : null;
}

function repondreNonConnecte(res: Response): void {
  res.status(401).json({ code: "NON_CONNECTE", message: "Vous n'êtes pas connecté.", details: null });
}

// GET /api/v1/catalogue/produits (filtre facultatif : ?categorie_id=...)
export async function listerLesProduits(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const filtre = schemaFiltreProduits.safeParse(req.query);
  if (!filtre.success) return repondreDonneesInvalides(res, filtre.error);

  const produits = await listerProduits(ctx.organisationId, filtre.data.categorie_id);
  res.status(200).json({ produits });
}

// GET /api/v1/catalogue/produits/:id
export async function lireUnProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdProduit.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  const produit = await lireProduit(ctx.organisationId, identifiant.data.id);
  if (!produit) return repondreNonTrouve(res, "Produit introuvable.");
  res.status(200).json({ produit });
}

// POST /api/v1/catalogue/produits
export async function creerUnProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const lecture = schemaCreationProduit.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const resultat = await creerProduit(ctx.organisationId, lecture.data);
  if (resultat.etat === "categorie_introuvable") {
    return repondreNonTrouve(res, "Catégorie introuvable.");
  }
  res.status(201).json({ produit: resultat.produit });
}

// PATCH /api/v1/catalogue/produits/:id
// Sert a activer ou desactiver un produit ({ "actif": false }) et a le marquer en rupture ({ "en_rupture": true }).
export async function modifierUnProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdProduit.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);
  const lecture = schemaModificationProduit.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const resultat = await modifierProduit(ctx.organisationId, identifiant.data.id, lecture.data);
  if (resultat.etat === "produit_introuvable") {
    return repondreNonTrouve(res, "Produit introuvable.");
  }
  if (resultat.etat === "categorie_introuvable") {
    return repondreNonTrouve(res, "Catégorie introuvable.");
  }
  res.status(200).json({ produit: resultat.produit });
}

// DELETE /api/v1/catalogue/produits/:id (suppression douce)
export async function supprimerUnProduit(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdProduit.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  const supprime = await supprimerProduit(ctx.organisationId, identifiant.data.id);
  if (!supprime) return repondreNonTrouve(res, "Produit introuvable.");
  res.status(200).json({ id: identifiant.data.id });
}