import type { Request, Response } from "express";
import { enregistrerAudit } from "../../journal-audit/services/journal";
import { sitesAutorises } from "../../../utilitaires/perimetre";
import { repondreDonneesInvalides, repondreNonTrouve } from "../../../utilitaires/reponses";
import { changerPublicationAvis } from "../services/publication";
import { schemaIdAvis } from "../validations/avis";
import { schemaPublication } from "../validations/publication";

// Les controles d'acces ont deja rempli ces deux valeurs ; on verifie quand meme.
function contexte(req: Request) {
  const utilisateur = req.utilisateur;
  const organisationId = req.organisationId;
  return utilisateur && organisationId ? { utilisateur, organisationId } : null;
}

function repondreNonConnecte(res: Response): void {
  res.status(401).json({ code: "NON_CONNECTE", message: "Vous n'etes pas connecte.", details: null });
}

// PATCH /api/v1/avis/:id/publication   corps : { "publie": true }
// Affiche (true) ou retire (false) le commentaire d'un avis sur la page publique.
export async function changerLaPublication(req: Request, res: Response): Promise<void> {
  const ctx = contexte(req);
  if (!ctx) return repondreNonConnecte(res);

  const identifiant = schemaIdAvis.safeParse(req.params);
  if (!identifiant.success) return repondreDonneesInvalides(res, identifiant.error);
  const lecture = schemaPublication.safeParse(req.body);
  if (!lecture.success) return repondreDonneesInvalides(res, lecture.error);

  const perimetre = await sitesAutorises(ctx.utilisateur);
  const resultat = await changerPublicationAvis(
    ctx.organisationId,
    perimetre,
    identifiant.data.id,
    ctx.utilisateur.id,
    lecture.data.publie,
  );

  switch (resultat.etat) {
    case "introuvable":
      // Meme reponse si l'avis n'existe pas, vient d'une autre organisation ou est hors perimetre.
      return repondreNonTrouve(res, "Avis introuvable.");
    case "sans_consentement":
      res.status(409).json({
        code: "CONSENTEMENT_MANQUANT",
        message: "Le client n'a pas autorise la publication de son commentaire.",
        details: null,
      });
      return;
    case "sans_commentaire":
      res.status(409).json({
        code: "COMMENTAIRE_MANQUANT",
        message: "Cet avis n'a pas de commentaire a publier.",
        details: null,
      });
      return;
    case "ok":
      // Une ligne d'audit seulement si quelque chose a vraiment change.
      if (resultat.modifie) {
        await enregistrerAudit({
          action: "AVIS_PUBLICATION_MODIFIEE",
          utilisateurId: ctx.utilisateur.id,
          organisationId: ctx.organisationId,
          ip: req.ip,
          entite: "avis",
          entiteId: identifiant.data.id,
          details: { publie: lecture.data.publie },
        });
      }
      res.status(200).json({
        id: resultat.avis.id,
        publie: resultat.avis.publie_le !== null,
        publie_le: resultat.avis.publie_le,
        publie_par: resultat.avis.publie_par,
      });
      return;
  }
}