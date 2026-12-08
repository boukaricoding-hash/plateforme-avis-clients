import { useCallback, useEffect, useState } from 'react'
import { ErreurService, lireAvisPublics } from '../services/api-public'
import type { ReponseAvisPublics } from '../types/commerce-public'

// Les 3 etats possibles du chargement des avis publics.
export type EtatAvisPublics =
  | { statut: 'chargement' }
  | { statut: 'erreur'; erreur: ErreurService }
  | { statut: 'pret'; avis: ReponseAvisPublics }

// Chaque etat garde le QR code auquel il correspond.
type EtatAvecCle = { cle: string } & EtatAvisPublics

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Charge la note moyenne, le nombre d'avis et les commentaires publies d'un QR code.
// Ce bloc est secondaire : l'ecran qui l'affiche doit rester utilisable si le chargement echoue
// (pas de reseau, module avis inactif). recharger() relance le chargement.
export function utiliserAvisPublics(code: string | undefined): {
  etat: EtatAvisPublics
  recharger: () => void
} {
  const cle = code ?? ''
  const [etat, setEtat] = useState<EtatAvecCle>({ cle, statut: 'chargement' })
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    if (code === undefined) {
      return undefined
    }
    let annule = false
    lireAvisPublics(code)
      .then((reponse) => {
        if (!annule) {
          setEtat({ cle: code, statut: 'pret', avis: reponse })
        }
      })
      .catch((erreur: unknown) => {
        if (!annule) {
          setEtat({ cle: code, statut: 'erreur', erreur: versErreurService(erreur) })
        }
      })
    return () => {
      annule = true
    }
  }, [code, tentative])

  const recharger = useCallback(() => {
    setEtat({ cle, statut: 'chargement' })
    setTentative((n) => n + 1)
  }, [cle])

  let courant: EtatAvisPublics
  if (code === undefined) {
    courant = {
      statut: 'erreur',
      erreur: new ErreurService(404, 'QR_INTROUVABLE', 'QR code absent.', null),
    }
  } else if (etat.cle !== cle) {
    // Le QR code a change : on repart de zero.
    courant = { statut: 'chargement' }
  } else {
    courant = etat
  }

  return { etat: courant, recharger }
}