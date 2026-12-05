import { prisma } from "../../../configuration/base-de-donnees";
import { enregistrerAudit } from "../../journal-audit/services/journal";
import type { DonneesModificationParametres } from "../validations/parametres";

// Les champs renvoyes au navigateur (pas d'organisation_id, pas de statut ni de dates).
export const CHAMPS_PARAMETRES = {
  nom: true,
  logo_url: true,
  couleur_principale: true,
  seuil_alerte_note: true,
  seuil_alerte_nps: true,
  catalogue_actif: true,
  avis_actif: true,
  intervalle_rappel_minutes: true,
} as const;

// Reponse de modifierParametres quand la demande couperait le catalogue ET les avis :
// le QR code n'aurait plus rien a proposer.
export const REFUS_AUCUN_MODULE = "AUCUN_MODULE" as const;

// Renvoie null si l'organisation n'existe pas ou a ete supprimee.
// L'organisation vient toujours de la session, jamais de la requete.
export async function lireParametres(organisationId: string) {
  return prisma.organisation.findFirst({
    where: { id: organisationId, supprime_le: null },
    select: CHAMPS_PARAMETRES,
  });
}

// Modifie seulement les champs envoyes. Renvoie null si l'organisation n'existe pas,
// REFUS_AUCUN_MODULE si la demande couperait les deux modules (catalogue et avis).
// Chaque modification est ecrite dans le journal d'audit (qui, quoi, quand).
export async function modifierParametres(params: {
  organisationId: string;
  utilisateurId: string;
  ip: string | undefined;
  donnees: DonneesModificationParametres;
}) {
  const existante = await lireParametres(params.organisationId);
  if (!existante) {
    return null;
  }

  const donnees = params.donnees;

  // Le resultat final compte, pas seulement ce qui est envoye : on lit l'etat actuel pour le champ absent.
  const modulesEnvoyes = donnees.catalogue_actif !== undefined || donnees.avis_actif !== undefined;
  const catalogueFinal = donnees.catalogue_actif ?? existante.catalogue_actif;
  const avisFinal = donnees.avis_actif ?? existante.avis_actif;
  if (modulesEnvoyes && !catalogueFinal && !avisFinal) {
    return REFUS_AUCUN_MODULE;
  }

  const modifications = {
    ...(donnees.couleur_principale !== undefined ? { couleur_principale: donnees.couleur_principale } : {}),
    ...(donnees.seuil_alerte_note !== undefined ? { seuil_alerte_note: donnees.seuil_alerte_note } : {}),
    ...(donnees.seuil_alerte_nps !== undefined ? { seuil_alerte_nps: donnees.seuil_alerte_nps } : {}),
    ...(donnees.catalogue_actif !== undefined ? { catalogue_actif: donnees.catalogue_actif } : {}),
    ...(donnees.avis_actif !== undefined ? { avis_actif: donnees.avis_actif } : {}),
    ...(donnees.intervalle_rappel_minutes !== undefined
      ? { intervalle_rappel_minutes: donnees.intervalle_rappel_minutes }
      : {}),
  };

  const parametres = await prisma.organisation.update({
    where: { id: params.organisationId },
    data: modifications,
    select: CHAMPS_PARAMETRES,
  });

  await enregistrerAudit({
    action: "PARAMETRES_ORGANISATION_MODIFIES",
    utilisateurId: params.utilisateurId,
    organisationId: params.organisationId,
    ip: params.ip,
    details: modifications,
  });

  return parametres;
}