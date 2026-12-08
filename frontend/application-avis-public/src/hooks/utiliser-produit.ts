import { useCallback, useEffect, useState } from 'react'
import { ErreurService, lireProduit } from '../services/api-public'
import type { ProduitPublic } from '../types/commerce-public'

// Les 3 etats possibles du chargement de la fiche d'un produit.
export type EtatProduit =
  | { statut: 'chargement' }
  | { statut: 'erreur'; erreur: ErreurService }
  | { statut: 'pret'; produit: ProduitPublic }

// Chaque etat garde l'appel auquel il correspond (QR code + produit).
type EtatAvecCle = { cle: string } & EtatProduit

function creerCle(code: string | undefined, produitId: string | undefined): string {
  return `${code ?? ''}|${produitId ?? ''}`
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Charge la fiche d'un produit : chargement, erreur (404 si le produit n'existe plus) ou produit.
// recharger() relance le chargement (bouton "Reessayer").
export function utiliserProduit(
  code: string | undefined,
  produitId: string | undefined,
): {
  etat: EtatProduit
  recharger: () => void
} {
  const cle = creerCle(code, produitId)
  const [etat, setEtat] = useState<EtatAvecCle>({ cle, statut: 'chargement' })
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    if (code === undefined || produitId === undefined) {
      return undefined
    }
    const cleAppel = creerCle(code, produitId)
    let annule = false
    lireProduit(code, produitId)
      .then((reponse) => {
        if (!annule) {
          setEtat({ cle: cleAppel, statut: 'pret', produit: reponse.produit })
        }
      })
      .catch((erreur: unknown) => {
        if (!annule) {
          setEtat({ cle: cleAppel, statut: 'erreur', erreur: versErreurService(erreur) })
        }
      })
    return () => {
      annule = true
    }
  }, [code, produitId, tentative])

  const recharger = useCallback(() => {
    setEtat({ cle, statut: 'chargement' })
    setTentative((n) => n + 1)
  }, [cle])

  let courant: EtatProduit
  if (code === undefined || produitId === undefined) {
    courant = {
      statut: 'erreur',
      erreur: new ErreurService(404, 'PRODUIT_INTROUVABLE', 'Produit absent.', null),
    }
  } else if (etat.cle !== cle) {
    // Le QR code ou le produit a change : on repart de zero.
    courant = { statut: 'chargement' }
  } else {
    courant = etat
  }

  return { etat: courant, recharger }
}