import { useCallback, useEffect, useState } from 'react'
import { ErreurService } from '../services/api'
import { listerCommandes } from '../services/commandes'
import type { FiltresCommandes, ReponseListeCommandes } from '../types/commandes'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Chargement de la liste des commandes de l'ecran des commandes (jour 3 du catalogue) :
// - les commandes de l'organisation (les plus recentes d'abord) et la pagination ;
// - l'actualisation automatique toutes les 10 secondes, sans faire clignoter la liste
//   (les anciennes donnees restent affichees pendant le rechargement), en pause si l'onglet est cache,
//   et une mise a jour immediate au retour sur l'onglet ;
// - si une actualisation echoue alors que des commandes sont deja affichees, elles restent a l'ecran
//   et l'erreur s'affiche en plus (avertissement) ; la liste se remet a jour au prochain succes ;
// - a chaque changement de filtre ou de page, la liste est rechargee : les commandes d'un autre
//   filtre ne s'affichent jamais (elles ne correspondraient plus a ce que l'utilisateur a choisi).
// Le Responsable et le Gestionnaire voient les commandes ; le Gestionnaire seulement celles de ses
// sites (le serveur applique ce perimetre). Les boutons de statut sont dans le hook de la fiche.
// Le hook ne fait aucun appel a l'API pour l'administrateur DTS : il n'a pas d'organisation,
// l'API lui refuse ces routes. La page doit le renvoyer ailleurs (acces = 'aucun').
// Une session expiree (401) renvoie a la page de connexion.
// Les filtres doivent garder le meme objet tant que rien ne change (useMemo dans la page),
// sinon la liste serait rechargee a chaque affichage.

const INTERVALLE_ACTUALISATION_MS = 10000

// Qui voit quoi : les deux roles de l'organisation lisent les commandes.
export type AccesCommandes = 'oui' | 'aucun'

export type ResultatCommandes = {
  acces: AccesCommandes
  // La derniere reponse de l'API pour ces filtres (commandes et pagination), ou null.
  reponse: ReponseListeCommandes | null
  // Vrai tant qu'on attend la toute premiere reponse pour ces filtres.
  chargementInitial: boolean
  // Erreur du dernier chargement (null = tout va bien). Avec une reponse deja affichee,
  // c'est un avertissement : la liste a l'ecran peut etre en retard.
  erreur: ErreurService | null
  // Relance le chargement avec les memes filtres (bouton "Reessayer").
  recharger: () => void
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

export function utiliserCommandes(filtres: FiltresCommandes): ResultatCommandes {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()

  const role = utilisateur?.role ?? null
  const acces: AccesCommandes = role === 'RESPONSABLE' || role === 'GESTIONNAIRE' ? 'oui' : 'aucun'

  // La reponse et l'erreur sont gardees avec les filtres auxquels elles appartiennent :
  // celles d'un autre filtre ne s'affichent jamais pendant un changement de filtre.
  const [chargee, setChargee] = useState<{
    filtres: FiltresCommandes
    reponse: ReponseListeCommandes
  } | null>(null)
  const [erreurCharge, setErreurCharge] = useState<{
    filtres: FiltresCommandes
    erreur: ErreurService
  } | null>(null)
  // Augmente a chaque clic sur "Reessayer" pour relancer le chargement.
  const [relance, setRelance] = useState(0)

  const recharger = useCallback(() => {
    setRelance((valeur) => valeur + 1)
  }, [])

  // --- Chargement et actualisation automatique -------------------------------------------

  useEffect(() => {
    if (acces === 'aucun') {
      return
    }

    let annule = false
    let enVol = false

    async function charger(): Promise<void> {
      if (enVol) {
        return
      }
      enVol = true
      try {
        const resultat = await listerCommandes(filtres)
        if (annule) {
          return
        }
        setChargee({ filtres, reponse: resultat })
        setErreurCharge(null)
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
        // Les commandes deja affichees pour ces filtres restent a l'ecran.
        setErreurCharge({ filtres, erreur: erreurService })
      } finally {
        enVol = false
      }
    }

    void charger()

    // Actualisation automatique, sauf si l'onglet du navigateur est cache.
    const minuteur = window.setInterval(() => {
      if (!document.hidden) {
        void charger()
      }
    }, INTERVALLE_ACTUALISATION_MS)

    // Retour sur l'onglet : on remet la liste a jour tout de suite.
    function auChangementDeVisibilite(): void {
      if (!document.hidden) {
        void charger()
      }
    }
    document.addEventListener('visibilitychange', auChangementDeVisibilite)

    // Si les filtres changent avant la reponse, l'ancienne reponse est ignoree.
    return () => {
      annule = true
      window.clearInterval(minuteur)
      document.removeEventListener('visibilitychange', auChangementDeVisibilite)
    }
  }, [acces, filtres, relance, seDeconnecter])

  const reponse = chargee !== null && chargee.filtres === filtres ? chargee.reponse : null
  const erreur =
    erreurCharge !== null && erreurCharge.filtres === filtres ? erreurCharge.erreur : null

  return {
    acces,
    reponse,
    chargementInitial: acces === 'oui' && reponse === null && erreur === null,
    erreur,
    recharger,
  }
}