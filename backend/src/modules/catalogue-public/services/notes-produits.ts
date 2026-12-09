import { prisma } from "../../../configuration/base-de-donnees";
import type { CommentairePublic } from "../../avis-public/services/avis-publics";
import { arrondir } from "../../tableaux-de-bord/services/indicateurs";

// Notes et commentaires des produits, vus par le client (page publique, sans connexion).
// Ce fichier ne verifie ni le QR code ni la visibilite du produit : l'appelant le fait avant
// et fournit l'organisation retrouvee par le code, jamais celle envoyee par le telephone.
// Regles :
// - la note d'un produit vient de la table avis_produit (notes de clients qui ont commande ce produit) ;
// - un avis supprime ne compte plus ;
// - un commentaire n'est montre que si le client l'a autorise ET que le responsable l'a publie ;
// - jamais de coordonnees : un commentaire montre la note du produit, le texte et le prenom choisi.

// Nombre maximum de commentaires renvoyes pour un produit (les plus recemment publies d'abord).
const NOMBRE_MAX_COMMENTAIRES = 20;

export type NoteProduit = {
  // null quand le produit n'a aucune note : a ne pas afficher comme un 0.
  note_moyenne: number | null;
  nb_avis: number;
};

export type AvisDuProduit = NoteProduit & {
  commentaires: CommentairePublic[];
};

// Valeur pour un produit qui n'a encore aucune note.
export const AUCUNE_NOTE: NoteProduit = { note_moyenne: null, nb_avis: 0 };

// Note moyenne (deux decimales) et nombre d'avis de plusieurs produits en une seule lecture.
// Un produit sans note n'apparait pas dans le resultat : l'appelant utilise AUCUNE_NOTE.
export async function lireNotesProduits(
  organisationId: string,
  produitIds: string[],
): Promise<Map<string, NoteProduit>> {
  const notes = new Map<string, NoteProduit>();
  if (produitIds.length === 0) {
    return notes;
  }

  const lignes = await prisma.avisProduit.groupBy({
    by: ["produit_id"],
    where: {
      organisation_id: organisationId,
      produit_id: { in: produitIds },
      avis: { supprime_le: null },
    },
    _avg: { note: true },
    _count: { _all: true },
  });

  for (const ligne of lignes) {
    const moyenne = ligne._avg.note;
    notes.set(ligne.produit_id, {
      note_moyenne: moyenne === null ? null : arrondir(moyenne, 2),
      nb_avis: ligne._count._all,
    });
  }
  return notes;
}

// Fiche d'avis d'un produit : sa note, son nombre d'avis et les commentaires publies.
// La note affichee a cote d'un commentaire est celle donnee a CE produit, pas la note globale de l'avis.
export async function lireAvisProduit(
  organisationId: string,
  produitId: string,
): Promise<AvisDuProduit> {
  const [notes, publies] = await Promise.all([
    lireNotesProduits(organisationId, [produitId]),
    prisma.avisProduit.findMany({
      where: {
        organisation_id: organisationId,
        produit_id: produitId,
        avis: {
          supprime_le: null,
          consentement_publication: true,
          publie_le: { not: null },
          commentaire: { not: null },
        },
      },
      orderBy: { avis: { publie_le: "desc" } },
      take: NOMBRE_MAX_COMMENTAIRES,
      // Aucune coordonnee dans la selection : elles ne peuvent pas sortir par erreur.
      select: {
        note: true,
        avis: {
          select: { id: true, commentaire: true, prenom_affiche: true, publie_le: true },
        },
      },
    }),
  ]);

  const commentaires: CommentairePublic[] = [];
  for (const ligne of publies) {
    const { avis } = ligne;
    // Les conditions du filtre garantissent ces valeurs : ce test rassure le typage.
    if (avis.commentaire !== null && avis.publie_le !== null) {
      commentaires.push({
        id: avis.id,
        note: ligne.note,
        commentaire: avis.commentaire,
        prenom: avis.prenom_affiche,
        publie_le: avis.publie_le,
      });
    }
  }

  const resume = notes.get(produitId) ?? AUCUNE_NOTE;
  return { ...resume, commentaires };
}