import type { Request, Response } from "express";
import { sitesAutorises } from "../../../utilitaires/perimetre";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import { changerStatutCommande, listerCommandes, lireCommande } from "../services/commandes";
import {
  schemaChangementStatut,
  schemaFiltresCommandes,
  schemaIdCommande,
} from "../validations/commandes";

// Les controles d'acces ont deja rempli ces deux valeurs ; on verifie quand meme.
function contexte(req: Request) {
  const utilisateur = req.utilisateur;
  const organisationId = req.organisationId;
  return utilisateur && organisationId ? { utilisateur, organisationId } : null;
}

function repondreNonConnecte(res: Response): void {
  res.status(401).json({ code: "NON_CONNECTE", message: "Vous n'êtes pas connecté.", details: null });
}

// GET /api/v1/commandes?statut=...&site=...&point=...&from=...&to=...&page=1&limite=20
export async function listerLesCommandes(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const lecture = schemaFiltresCommandes.safeParse(req.query);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  // La liste est relue toutes les 10 secondes par l'ecran : pas de mise en cache.
  res.set("Cache-Control", "no-store");

  const perimetre = await sitesAutorises(ctx.utilisateur);
  const resultat = await listerCommandes(ctx.organisationId, perimetre, lecture.data);
  res.status(200).json(resultat);
}

// GET /api/v1/commandes/:id
export async function lireUneCommande(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdCommande.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);

  res.set("Cache-Control", "no-store");

  const perimetre = await sitesAutorises(ctx.utilisateur);
  const commande = await lireCommande(ctx.organisationId, perimetre, identifiant.data.id);
  // Meme reponse si la commande n'existe pas, vient d'une autre organisation ou est hors perimetre.
  if (!commande) return repondreNonTrouve(res, "Commande introuvable.");

  res.status(200).json({ commande });
}

// PATCH /api/v1/commandes/:id/statut   corps : { "statut": "EN_PREPARATION", "commentaire": "..." }
// L'auteur du changement vient de la session, jamais du corps de la requete.
export async function changerLeStatutDeLaCommande(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdCommande.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);
  const lecture = schemaChangementStatut.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const perimetre = await sitesAutorises(ctx.utilisateur);
  const resultat = await changerStatutCommande(
    ctx.organisationId,
    perimetre,
    identifiant.data.id,
    ctx.utilisateur.id,
    lecture.data,
  );

  switch (resultat.etat) {
    case "introuvable":
      // Meme reponse si la commande n'existe pas, vient d'une autre organisation ou est hors perimetre.
      return repondreNonTrouve(res, "Commande introuvable.");
    case "inchange":
      res.status(409).json({
        code: "STATUT_INCHANGE",
        message: "Cette commande a déjà ce statut.",
        details: null,
      });
      return;
    case "interdit":
      res.status(409).json({
        code: "CHANGEMENT_STATUT_INTERDIT",
        message:
          resultat.de === "SERVIE" || resultat.de === "ANNULEE"
            ? "Une commande servie ou annulée ne peut plus changer de statut."
            : "Ce changement de statut n'est pas permis pour cette commande.",
        details: null,
      });
      return;
    case "conflit":
      res.status(409).json({
        code: "CONFLIT_STATUT",
        message: "Le statut de cette commande vient d'être modifié. Rechargez la commande puis recommencez.",
        details: null,
      });
      return;
    case "ok":
      res.status(200).json({ statut: resultat.statut, suivi: resultat.suivi });
      return;
  }
}