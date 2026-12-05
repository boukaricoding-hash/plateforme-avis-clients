import { useCallback, useEffect, useState } from 'react'
import { ErreurService } from '../services/api'
import { listerProduits, modifierProduit, supprimerProduit } from '../services/catalogue'
import type { Produit } from '../types/catalogue'
import type { EtatAction } from './utiliser-sites-points'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Toutes les donnees de la liste des produits de l'ecran du catalogue (jour 3), au meme endroit :
// - les produits de l'organisation, ou d'une seule categorie si la page en choisit une ;
// - les actions rapides des cartes : activer ou cacher, marquer en rupture, supprimer,
//   avec leur etat : en cours, succes, erreur.
// La creation et la modification complete d'un produit (nom, prix, description, images) passent
// par le hook du formulaire : apres un enregistrement, la page appelle recharger().
// Le Responsable peut tout modifier ; le Gestionnaire lit seulement (le serveur refuse ses
// ecritures avec un 403, et la page cache les boutons).
// Le hook ne fait aucun appel a l'API pour l'administrateur DTS : il n'a pas d'organisation,
// l'API lui refuse ces routes. La page doit le renvoyer ailleurs (acces = 'aucun').
// Une session expiree (401) renvoie a la page de connexion.
// Ordre des produits : celui du serveur (categorie, puis ordre choisi, puis nom).

// Qui voit quoi : le Responsable modifie, le Gestionnaire lit seulement.
export type AccesProduits = 'responsable' | 'gestionnaire' | 'aucun'

export type ActionsProduits = EtatAction & {
  // true : produit visible dans le catalogue ; false : produit cache. Renvoie true si c'est fait.
  changerActif: (id: string, actif: boolean) => Promise<boolean>
  // true : produit visible mais impossible a commander. Renvoie true si c'est fait.
  changerRupture: (id: string, enRupture: boolean) => Promise<boolean>
  // Suppression douce : les commandes deja passees gardent leur historique.
  // Renvoie true si c'est fait.
  supprimer: (id: string) => Promise<boolean>
}

export type ResultatProduits = {
  acces: AccesProduits
  // Vrai pour le Responsable : lui seul voit les boutons de modification.
  peutModifier: boolean
  // Produits de la categorie demandee (ou de toutes) ; null tant qu'ils ne sont pas charges.
  produits: Produit[] | null
  chargement: boolean
  // Erreur du chargement de la liste (null = tout va bien).
  erreur: ErreurService | null
  // Relance le chargement (bouton "Reessayer", ou apres l'enregistrement d'un produit).
  recharger: () => void
  actions: ActionsProduits
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Etat commun d'une action (en cours, succes, erreur) et son execution.
// Une session expiree (401) deconnecte l'utilisateur ; l'action renvoie alors null.
function utiliserAction(seDeconnecter: () => Promise<void>) {
  const [enCours, setEnCours] = useState(false)
  const [succes, setSucces] = useState(false)
  const [erreur, setErreur] = useState<ErreurService | null>(null)

  const executer = useCallback(
    async <T>(appel: () => Promise<T>): Promise<T | null> => {
      setSucces(false)
      setErreur(null)
      setEnCours(true)
      try {
        const resultat = await appel()
        setSucces(true)
        return resultat
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          void seDeconnecter()
          return null
        }
        setErreur(erreurService)
        return null
      } finally {
        setEnCours(false)
      }
    },
    [seDeconnecter],
  )

  return { enCours, succes, erreur, executer }
}

// categorieId : la categorie choisie par la page, ou null pour tous les produits.
export function utiliserProduits(categorieId: string | null): ResultatProduits {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()

  const role = utilisateur?.role ?? null
  const acces: AccesProduits =
    role === 'RESPONSABLE' ? 'responsable' : role === 'GESTIONNAIRE' ? 'gestionnaire' : 'aucun'

  // Les produits et l'erreur sont gardes avec la categorie a laquelle ils appartiennent :
  // ceux d'une autre categorie ne s'affichent jamais pendant un changement de filtre.
  const cle = categorieId ?? ''
  const [charges, setCharges] = useState<{ cle: string; liste: Produit[] } | null>(null)
  const [erreurCharge, setErreurCharge] = useState<{
    cle: string
    erreur: ErreurService
  } | null>(null)
  // Augmente a chaque clic sur "Reessayer" (ou apres un enregistrement) pour recharger.
  const [relance, setRelance] = useState(0)

  const action = utiliserAction(seDeconnecter)

  const recharger = useCallback(() => {
    setErreurCharge(null)
    setRelance((valeur) => valeur + 1)
  }, [])

  // --- Chargement des produits ------------------------------------------------------------

  useEffect(() => {
    if (acces === 'aucun') {
      return
    }

    let annule = false

    async function charger(): Promise<void> {
      try {
        const resultat = await listerProduits(
          categorieId === null ? undefined : { categorie_id: categorieId },
        )
        if (annule) {
          return
        }
        setCharges({ cle: categorieId ?? '', liste: resultat })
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
        setErreurCharge({ cle: categorieId ?? '', erreur: erreurService })
      }
    }

    void charger()

    return () => {
      annule = true
    }
  }, [acces, categorieId, relance, seDeconnecter])

  const produits = charges !== null && charges.cle === cle ? charges.liste : null
  const erreur = erreurCharge !== null && erreurCharge.cle === cle ? erreurCharge.erreur : null

  // --- Actions rapides ---------------------------------------------------------------------

  const { executer } = action

  // Remplace le produit modifie dans la liste (sa place ne change pas).
  const remplacerProduit = useCallback((produit: Produit) => {
    setCharges((avant) =>
      avant === null
        ? avant
        : { ...avant, liste: avant.liste.map((p) => (p.id === produit.id ? produit : p)) },
    )
  }, [])

  const changerActif = useCallback(
    async (id: string, actif: boolean): Promise<boolean> => {
      const produit = await executer(() => modifierProduit(id, { actif }))
      if (produit === null) {
        return false
      }
      remplacerProduit(produit)
      return true
    },
    [executer, remplacerProduit],
  )

  const changerRupture = useCallback(
    async (id: string, enRupture: boolean): Promise<boolean> => {
      const produit = await executer(() => modifierProduit(id, { en_rupture: enRupture }))
      if (produit === null) {
        return false
      }
      remplacerProduit(produit)
      return true
    },
    [executer, remplacerProduit],
  )

  const supprimer = useCallback(
    async (id: string): Promise<boolean> => {
      const idSupprime = await executer(() => supprimerProduit(id))
      if (idSupprime === null) {
        return false
      }
      setCharges((avant) =>
        avant === null
          ? avant
          : { ...avant, liste: avant.liste.filter((p) => p.id !== idSupprime) },
      )
      return true
    },
    [executer],
  )

  return {
    acces,
    peutModifier: acces === 'responsable',
    produits,
    chargement: acces !== 'aucun' && produits === null && erreur === null,
    erreur,
    recharger,
    actions: {
      enCours: action.enCours,
      succes: action.succes,
      erreur: action.erreur,
      changerActif,
      changerRupture,
      supprimer,
    },
  }
}