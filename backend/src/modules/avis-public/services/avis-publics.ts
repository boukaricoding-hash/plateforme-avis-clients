import { prisma } from "../../../configuration/base-de-donnees";
import { arrondir } from "../../tableaux-de-bord/services/indicateurs";

// Avis affiches publiquement (ecran de choix du QR code), sans connexion.
// L'organisation est toujours retrouvee par le code du QR, jamais envoyee par le telephone.
// Regles :
// - note moyenne et nombre d'avis : calcules sur TOUS les avis (meme formule que le tableau de bord) ;
// - commentaires : seulement ceux que le client a autorises ET que le responsable a publies ;
// - jamais de coordonnees : un commentaire montre la note, le texte et le prenom choisi par le client.

// Nombre maximum de commentaires renvoyes (les plus recemment publies d'abord).
const NOMBRE_MAX_COMMENTAIRES = 20;

export type EtatErreurAvisPublics =
  | "qr_inconnu"
  | "qr_desactive"
  | "organisation_suspendue"
  | "avis_inactif";

export type CommentairePublic = {
  id: string;
  note: number | null;
  commentaire: string;
  prenom: string | null;
  publie_le: Date;
};

export type DonneesAvisPublics = {
  // null quand aucun avis n'est note : a ne pas afficher comme un 0.
  note_moyenne: number | null;
  nb_avis: number;
  commentaires: CommentairePublic[];
};

export type ResultatAvisPublics =
  | { etat: "ok"; donnees: DonneesAvisPublics }
  | { etat: EtatErreurAvisPublics };

// Lit la note moyenne, le nombre d'avis et les commentaires publies pour un code de QR code.
export async function lireAvisPublics(code: string): Promise<ResultatAvisPublics> {
  const point = await prisma.pointContact.findUnique({
    where: { code_public: code },
    select: {
      actif: true,
      revoque_le: true,
      supprime_le: true,
      organisation_id: true,
      organisation: {
        select: { statut: true, supprime_le: true, avis_actif: true },
      },
    },
  });

  if (!point) {
    return { etat: "qr_inconnu" };
  }
  if (point.supprime_le !== null || point.revoque_le !== null || !point.actif) {
    return { etat: "qr_desactive" };
  }
  if (point.organisation.supprime_le !== null || point.organisation.statut === "SUSPENDU") {
    return { etat: "organisation_suspendue" };
  }
  if (!point.organisation.avis_actif) {
    return { etat: "avis_inactif" };
  }

  const organisationId = point.organisation_id;
  const tousLesAvis = { organisation_id: organisationId, supprime_le: null };

  const [nbAvis, notes, publies] = await Promise.all([
    // Tous les avis, publies ou non : la note ne depend jamais du choix des commentaires.
    prisma.avis.count({ where: tousLesAvis }),
    prisma.avis.aggregate({
      where: { ...tousLesAvis, note_globale: { not: null } },
      _sum: { note_globale: true },
      _count: { _all: true },
    }),
    prisma.avis.findMany({
      where: {
        ...tousLesAvis,
        consentement_publication: true,
        publie_le: { not: null },
        commentaire: { not: null },
      },
      orderBy: { publie_le: "desc" },
      take: NOMBRE_MAX_COMMENTAIRES,
      // Aucune coordonnee dans la selection : elles ne peuvent pas sortir par erreur.
      select: {
        id: true,
        note_globale: true,
        commentaire: true,
        prenom_affiche: true,
        publie_le: true,
      },
    }),
  ]);

  const nbNotes = notes._count._all;
  const sommeNotes = notes._sum.note_globale ?? 0;
  const noteMoyenne = nbNotes > 0 ? arrondir(sommeNotes / nbNotes, 2) : null;

  const commentaires: CommentairePublic[] = [];
  for (const avis of publies) {
    // Les conditions du filtre garantissent ces valeurs : ce test rassure le typage.
    if (avis.commentaire !== null && avis.publie_le !== null) {
      commentaires.push({
        id: avis.id,
        note: avis.note_globale,
        commentaire: avis.commentaire,
        prenom: avis.prenom_affiche,
        publie_le: avis.publie_le,
      });
    }
  }

  return {
    etat: "ok",
    donnees: { note_moyenne: noteMoyenne, nb_avis: nbAvis, commentaires },
  };
}