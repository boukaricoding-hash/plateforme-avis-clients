import { Prisma } from "../../../../generated/prisma/client";
import { prisma } from "../../../configuration/base-de-donnees";

// Publication d'un commentaire d'avis sur la page publique (decision du responsable).
// Regles :
// - le client doit avoir coche la case de consentement : le service le lit dans la base,
//   jamais dans le corps envoye, pour qu'il ne puisse pas etre contourne ;
// - seul un avis avec un commentaire peut etre publie ;
// - retirer un commentaire de la page publique reste toujours possible.

// Ce que l'API renvoie apres un changement (jamais organisation_id ni coordonnees).
const SELECTION_PUBLICATION = {
  id: true,
  consentement_publication: true,
  publie_le: true,
  publie_par: { select: { id: true, nom: true } },
} satisfies Prisma.AvisSelect;

export type AvisPublication = Prisma.AvisGetPayload<{ select: typeof SELECTION_PUBLICATION }>;

export type ResultatPublication =
  | { etat: "introuvable" }
  | { etat: "sans_consentement" }
  | { etat: "sans_commentaire" }
  | { etat: "ok"; avis: AvisPublication; modifie: boolean };

// Retrouve l'avis seulement s'il est dans l'organisation, non supprime et dans le perimetre.
async function trouverAvisAccessible(organisationId: string, perimetre: string[] | null, avisId: string) {
  return prisma.avis.findFirst({
    where: {
      id: avisId,
      organisation_id: organisationId,
      supprime_le: null,
      ...(perimetre !== null ? { site_id: { in: perimetre } } : {}),
    },
    select: {
      id: true,
      commentaire: true,
      consentement_publication: true,
      publie_le: true,
    },
  });
}

// ------------------------------------------------------------
// Publier ou retirer un commentaire
// ------------------------------------------------------------

export async function changerPublicationAvis(
  organisationId: string,
  perimetre: string[] | null,
  avisId: string,
  utilisateurId: string,
  publie: boolean,
): Promise<ResultatPublication> {
  const avis = await trouverAvisAccessible(organisationId, perimetre, avisId);
  if (avis === null) {
    // Meme reponse si l'avis n'existe pas, vient d'une autre organisation ou est hors perimetre.
    return { etat: "introuvable" };
  }

  const dejaPublie = avis.publie_le !== null;

  if (publie) {
    if (!avis.consentement_publication) {
      return { etat: "sans_consentement" };
    }
    if (avis.commentaire === null || avis.commentaire.trim() === "") {
      return { etat: "sans_commentaire" };
    }
  }

  // Rien a changer : on renvoie l'etat actuel sans ecrire (et sans nouvelle ligne d'audit).
  if (publie === dejaPublie) {
    const actuel = await prisma.avis.findFirstOrThrow({
      where: { id: avis.id, organisation_id: organisationId },
      select: SELECTION_PUBLICATION,
    });
    return { etat: "ok", avis: actuel, modifie: false };
  }

  // Le consentement est controle une seconde fois dans la condition d'ecriture :
  // s'il a change entre la lecture et l'ecriture, rien n'est publie.
  const resultat = await prisma.avis.updateMany({
    where: {
      id: avis.id,
      organisation_id: organisationId,
      supprime_le: null,
      ...(publie ? { consentement_publication: true } : {}),
    },
    data: publie
      ? { publie_le: new Date(), publie_par_id: utilisateurId }
      : { publie_le: null, publie_par_id: null },
  });
  if (resultat.count === 0) {
    return { etat: "sans_consentement" };
  }

  const apres = await prisma.avis.findFirstOrThrow({
    where: { id: avis.id, organisation_id: organisationId },
    select: SELECTION_PUBLICATION,
  });
  return { etat: "ok", avis: apres, modifie: true };
}