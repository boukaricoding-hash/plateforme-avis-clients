import { useCallback, useEffect, useState } from 'react'
import { ErreurService } from '../services/api'
import { changerStatutCommande, lireCommande } from '../services/commandes'
import type { Commande, StatutCommande } from '../types/commandes'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Toutes les donnees de la fiche d'une commande (jour 3 du catalogue), au meme endroit :
// - le chargement de la fiche (produits, total, point de contact, historique) ;
// - le changement de statut (avec un commentaire facultatif).
// Apres un changement reussi, la fiche affichee est mise a jour tout de suite avec la reponse
// de l'API (nouveau statut, nouvelle ligne en tete de l'historique), puis relue en silence pour
// avoir aussi la date de modification exacte. Si cette relecture echoue, la mise a jour reste.
// Le Responsable et le Gestionnaire peuvent changer le statut (dans leur perimetre).
// Le hook ne fait aucun appel a l'API pour l'administrateur DTS : il n'a pas d'organisation,
// l'API lui refuse ces routes. La page doit le renvoyer ailleurs (acces = 'aucun').
// Pas d'actualisation automatique : la liste se met a jour toute seule, la fiche s'actualise
// avec le bouton ou apres un changement de statut.
// Ce hook suppose que l'ecran est recree quand l'identifiant change (cle sur l'identifiant) :
// il ne remet pas son etat a zero de lui-meme.

// Qui voit quoi : les deux roles de l'organisation lisent et traitent les commandes.
export type AccesFicheCommande = 'oui' | 'aucun'

export type ResultatFicheCommande = {
  acces: AccesFicheCommande
  commande: Commande | null
  // Vrai tant qu'on attend la toute premiere reponse.
  chargementInitial: boolean
  chargementEnCours: boolean
  // Erreur de chargement de la fiche.
  erreur: ErreurService | null
  // La commande n'existe pas, est d'une autre organisation, hors du perimetre, ou l'identifiant est invalide.
  introuvable: boolean
  recharger: () => void

  // Renvoie true si le statut a ete change (l'ecran peut alors vider son champ de commentaire).
  changerStatut: (statut: StatutCommande, commentaire: string) => Promise<boolean>
  statutEnCours: boolean
  erreurStatut: ErreurService | null
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Codes de l'API quand le statut ne peut pas etre change : deja ce statut, changement interdit
// (commande deja Servie ou Annulee), ou quelqu'un vient de le changer. Dans les trois cas,
// la fiche affichee n'est plus a jour.
const CODES_STATUT_PERIME = ['STATUT_INCHANGE', 'CHANGEMENT_STATUT_INTERDIT', 'CONFLIT_STATUT']

export function utiliserFicheCommande(id: string): ResultatFicheCommande {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()

  const role = utilisateur?.role ?? null
  const acces: AccesFicheCommande = role === 'RESPONSABLE' || role === 'GESTIONNAIRE' ? 'oui' : 'aucun'

  const [commande, setCommande] = useState<Commande | null>(null)
  const [enCours, setEnCours] = useState(true)
  const [erreur, setErreur] = useState<ErreurService | null>(null)
  // Augmente a chaque clic sur "Reessayer" pour relancer le chargement.
  const [relance, setRelance] = useState(0)

  const [statutEnCours, setStatutEnCours] = useState(false)
  const [erreurStatut, setErreurStatut] = useState<ErreurService | null>(null)

  const recharger = useCallback(() => {
    setRelance((valeur) => valeur + 1)
  }, [])

  // --- Chargement de la fiche ------------------------------------------------

  useEffect(() => {
    if (acces === 'aucun') {
      return
    }

    let annule = false

    async function charger(): Promise<void> {
      setEnCours(true)
      try {
        const resultat = await lireCommande(id)
        if (annule) {
          return
        }
        setCommande(resultat)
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
        setCommande(null)
        setErreur(erreurService)
      } finally {
        if (!annule) {
          setEnCours(false)
        }
      }
    }

    void charger()

    return () => {
      annule = true
    }
  }, [acces, id, relance, seDeconnecter])

  // --- Changer le statut -----------------------------------------------------

  const changerStatut = useCallback(
    async (statut: StatutCommande, commentaire: string): Promise<boolean> => {
      const texte = commentaire.trim()
      setStatutEnCours(true)
      setErreurStatut(null)
      try {
        const resultat = await changerStatutCommande(id, {
          statut,
          commentaire: texte === '' ? undefined : texte,
        })
        setCommande((avant) =>
          avant === null
            ? avant
            : {
                ...avant,
                statut: resultat.statut,
                suivis: [resultat.suivi, ...avant.suivis],
              },
        )
        // Relecture en silence : date de modification exacte. En cas d'echec, on garde la mise a jour.
        try {
          setCommande(await lireCommande(id))
        } catch {
          // Le statut et l'historique affiches sont deja les bons.
        }
        return true
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          void seDeconnecter()
          return false
        }
        setErreurStatut(erreurService)
        if (CODES_STATUT_PERIME.includes(erreurService.code)) {
          // On remet la fiche a jour : le statut et l'historique affiches doivent etre les vrais.
          try {
            setCommande(await lireCommande(id))
          } catch {
            // Si ce rechargement echoue aussi, l'erreur du statut reste affichee.
          }
        }
        return false
      } finally {
        setStatutEnCours(false)
      }
    },
    [id, seDeconnecter],
  )

  return {
    acces,
    commande,
    chargementInitial: acces === 'oui' && commande === null && erreur === null,
    chargementEnCours: enCours,
    erreur,
    introuvable: erreur !== null && (erreur.statut === 404 || erreur.statut === 400),
    recharger,
    changerStatut,
    statutEnCours,
    erreurStatut,
  }
}