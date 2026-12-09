import { useCallback, useEffect, useState } from 'react'
import { ErreurService, lireAvisProduit } from '../services/api-public'
import type { EtatAvisPublics } from './utiliser-avis-publics'

// Memes 3 etats que les avis publics du commerce : chargement, erreur, pret (note, nombre d'avis, commentaires).
export type EtatAvisProduit = EtatAvisPublics

// Chaque etat garde le QR code et le produit auxquels il correspond.
type EtatAvecCle = { cle: string } & EtatAvisProduit

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Charge la note moyenne, le nombre d'avis et les commentaires publies d'UN produit.
// Ce bloc est secondaire : la fiche du produit doit rester utilisable si le chargement echoue
// (pas de reseau, module avis inactif). recharger() relance le chargement.
export function utiliserAvisProduit(
  code: string,
  produitId: string,
): {
  etat: EtatAvisProduit
  recharger: () => void
} {
  const cle = `${code}/${produitId}`
  const [etat, setEtat] = useState<EtatAvecCle>({ cle, statut: 'chargement' })
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    const cleCourante = `${code}/${produitId}`
    let annule = false
    lireAvisProduit(code, produitId)
      .then((reponse) => {
        if (!annule) {
          setEtat({ cle: cleCourante, statut: 'pret', avis: reponse })
        }
      })
      .catch((erreur: unknown) => {
        if (!annule) {
          setEtat({ cle: cleCourante, statut: 'erreur', erreur: versErreurService(erreur) })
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

  // Le produit a change : on repart de zero sans attendre le prochain rendu.
  const courant: EtatAvisProduit = etat.cle === cle ? etat : { statut: 'chargement' }

  return { etat: courant, recharger }
}