import { useCallback, useEffect, useState } from 'react'
import { ErreurService } from '../services/api'
import { listerAvis } from '../services/avis'
import type { ReponseListeAvis } from '../types/avis'
import { LIMITE_PAR_DEFAUT } from './utiliser-filtres-avis'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Chargement de la liste des avis dont le commentaire est affiche publiquement
// (page des avis publies, jour 3 du catalogue) :
// - c'est la liste des avis avec le filtre publie, les plus recents d'abord ;
// - a chaque changement de page, la liste est rechargee ; pendant ce rechargement, la liste deja
//   affichee reste a l'ecran (pas de clignotement) ;
// - si le chargement echoue, on n'affiche plus l'ancienne liste : l'erreur est affichee avec un
//   bouton pour reessayer ;
// - pas d'actualisation automatique : le bouton d'actualisation relance le chargement a la demande ;
// - une page trop grande (adresse tapee a la main) donne une liste vide avec un total superieur
//   a zero : c'est l'ecran qui propose alors de revenir a la derniere page.
// Le Responsable et le Gestionnaire voient la liste ; le Gestionnaire seulement les avis de ses
// sites (le serveur applique ce perimetre). Pour retirer un commentaire de la page publique,
// l'ecran renvoie vers la fiche de l'avis (hook de la publication).
// Le hook ne fait aucun appel a l'API pour l'administrateur DTS : il n'a pas d'organisation,
// l'API lui refuse ces routes. La page doit le renvoyer ailleurs (acces = 'aucun').
// Une session expiree (401) renvoie a la page de connexion.

// Qui voit quoi : les deux roles de l'organisation lisent les avis publies.
export type AccesAvisPublies = 'oui' | 'aucun'

export type ResultatAvisPublies = {
  acces: AccesAvisPublies
  // La derniere reponse de l'API (avis et pagination), ou null.
  reponse: ReponseListeAvis | null
  // Vrai tant qu'on attend la toute premiere reponse.
  chargementInitial: boolean
  // Vrai pendant tout chargement (premier, nouvelle page, bouton Actualiser).
  chargementEnCours: boolean
  erreur: ErreurService | null
  // Relance le chargement de la meme page.
  recharger: () => void
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// page : la page demandee (1 pour la premiere), choisie par l'ecran.
export function utiliserAvisPublies(page: number): ResultatAvisPublies {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()

  const role = utilisateur?.role ?? null
  const acces: AccesAvisPublies = role === 'RESPONSABLE' || role === 'GESTIONNAIRE' ? 'oui' : 'aucun'

  const [reponse, setReponse] = useState<ReponseListeAvis | null>(null)
  const [enCours, setEnCours] = useState(true)
  const [erreur, setErreur] = useState<ErreurService | null>(null)
  // Augmente a chaque clic sur "Actualiser" ou "Reessayer" pour relancer le chargement.
  const [relance, setRelance] = useState(0)

  const recharger = useCallback(() => {
    setRelance((valeur) => valeur + 1)
  }, [])

  useEffect(() => {
    if (acces === 'aucun') {
      return
    }

    let annule = false

    async function charger(): Promise<void> {
      setEnCours(true)
      try {
        const resultat = await listerAvis({
          publie: true,
          tri: 'soumis_le',
          ordre: 'desc',
          page,
          limite: LIMITE_PAR_DEFAUT,
        })
        if (annule) {
          return
        }
        setReponse(resultat)
        setErreur(null)
      } catch (e) {
        if (annule) {
          return
        }
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          // Session expiree : retour a la page de connexion.
          void seDeconnecter()
          return
        }
        setReponse(null)
        setErreur(erreurService)
      } finally {
        if (!annule) {
          setEnCours(false)
        }
      }
    }

    void charger()

    // Si la page change avant la reponse, l'ancienne reponse est ignoree.
    return () => {
      annule = true
    }
  }, [acces, page, relance, seDeconnecter])

  return {
    acces,
    reponse,
    chargementInitial: acces === 'oui' && reponse === null && erreur === null,
    chargementEnCours: acces === 'oui' && enCours,
    erreur,
    recharger,
  }
}