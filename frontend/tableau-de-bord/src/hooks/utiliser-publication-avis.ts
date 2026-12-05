import { useCallback, useState } from 'react'
import { ErreurService } from '../services/api'
import { changerPublicationAvis } from '../services/avis'
import type { AuteurPublication } from '../types/avis'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Publication du commentaire d'un avis sur la page publique (fiche d'un avis, jour 3 du catalogue) :
// - l'etat actuel : commentaire affiche ou non, depuis quand, par quel responsable ;
// - afficher ou retirer le commentaire, avec son etat : en cours, erreur.
// Le hook recoit l'avis deja charge par la fiche (la fiche complete convient telle quelle) :
// il n'appelle l'API que pour changer la publication. Apres un changement reussi, l'etat est mis
// a jour avec la reponse de l'API.
// Regles (le serveur les applique aussi, avec une erreur 409) :
// - afficher n'est possible que si le client a coche la case de consentement a la publication
//   (consentement_publication, a ne pas confondre avec le consentement aux coordonnees)
//   et s'il a ecrit un commentaire ;
// - retirer est toujours possible.
// Seul le Responsable change la publication ; le Gestionnaire voit l'etat sans bouton
// (le serveur lui refuse l'ecriture avec un 403).
// Ce hook suppose que le composant est recree quand l'identifiant change (cle sur l'identifiant) :
// il ne remet pas son etat a zero de lui-meme.

// Ce que le hook lit sur l'avis : un sous-ensemble de FicheAvis.
export type EntreePublicationAvis = {
  id: string
  commentaire: string | null
  consentement_publication: boolean
  publie_le: string | null
  publie_par: AuteurPublication | null
}

export type ResultatPublicationAvis = {
  // Vrai pour le Responsable : lui seul voit le bouton.
  peutModifier: boolean
  // Vrai si le commentaire est affiche publiquement en ce moment.
  publie: boolean
  // Date ISO complete (UTC) ; null = non publie.
  publieLe: string | null
  // Responsable qui a affiche le commentaire ; null s'il n'est pas publie.
  publiePar: AuteurPublication | null
  // Vrai si le client a consenti a la publication de son commentaire.
  consentement: boolean
  // Vrai si l'avis a un commentaire (non vide) a publier.
  aCommentaire: boolean
  // Vrai si on peut afficher le commentaire : consentement et commentaire presents.
  peutAfficher: boolean
  enCours: boolean
  // Erreur de la derniere tentative (null = tout va bien).
  erreur: ErreurService | null
  // true : afficher le commentaire ; false : le retirer. Renvoie true si c'est fait.
  changer: (publie: boolean) => Promise<boolean>
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

export function utiliserPublicationAvis(avis: EntreePublicationAvis): ResultatPublicationAvis {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()
  const { id } = avis

  const peutModifier = utilisateur?.role === 'RESPONSABLE'

  // Etat de depart pris sur l'avis ; ensuite, il suit les reponses de l'API.
  const [etat, setEtat] = useState<{ publieLe: string | null; publiePar: AuteurPublication | null }>(
    { publieLe: avis.publie_le, publiePar: avis.publie_par },
  )
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<ErreurService | null>(null)

  const changer = useCallback(
    async (publie: boolean): Promise<boolean> => {
      setEnCours(true)
      setErreur(null)
      try {
        const reponse = await changerPublicationAvis(id, publie)
        setEtat({ publieLe: reponse.publie_le, publiePar: reponse.publie_par })
        return true
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          // Session expiree : retour a la page de connexion.
          void seDeconnecter()
          return false
        }
        setErreur(erreurService)
        return false
      } finally {
        setEnCours(false)
      }
    },
    [id, seDeconnecter],
  )

  const aCommentaire = avis.commentaire !== null && avis.commentaire.trim() !== ''

  return {
    peutModifier,
    publie: etat.publieLe !== null,
    publieLe: etat.publieLe,
    publiePar: etat.publiePar,
    consentement: avis.consentement_publication,
    aCommentaire,
    peutAfficher: avis.consentement_publication && aCommentaire,
    enCours,
    erreur,
    changer,
  }
}