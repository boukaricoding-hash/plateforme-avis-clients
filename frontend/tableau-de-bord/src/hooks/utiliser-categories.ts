import { useCallback, useEffect, useState } from 'react'
import { ErreurService } from '../services/api'
import {
  creerCategorie,
  listerCategories,
  modifierCategorie,
  supprimerCategorie,
} from '../services/catalogue'
import type {
  CategorieProduit,
  CorpsCreationCategorie,
  CorpsModificationCategorie,
  DetailsCategorieNonVide,
} from '../types/catalogue'
import type { EtatAction } from './utiliser-sites-points'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Toutes les donnees des categories de l'ecran du catalogue (jour 3), au meme endroit :
// - les categories de l'organisation, dans l'ordre choisi (comme le serveur : ordre, puis nom) ;
// - les actions creer, modifier, activer ou desactiver, et supprimer, avec leur etat :
//   en cours, succes, erreur.
// Le Responsable peut tout modifier ; le Gestionnaire lit seulement (le serveur refuse ses
// ecritures avec un 403, et la page cache les boutons).
// Le hook ne fait aucun appel a l'API pour l'administrateur DTS : il n'a pas d'organisation,
// l'API lui refuse ces routes. La page doit le renvoyer ailleurs (acces = 'aucun').
// Une session expiree (401) renvoie a la page de connexion.
// nombre_produits est celui du dernier chargement : apres l'ajout ou la suppression d'un produit,
// la page appelle recharger() pour remettre les compteurs a jour.

// Qui voit quoi : le Responsable modifie, le Gestionnaire lit seulement.
export type AccesCategories = 'responsable' | 'gestionnaire' | 'aucun'

export type ActionsCategories = EtatAction & {
  // Cree une categorie (seul le nom est obligatoire). Renvoie true si c'est fait.
  creer: (corps: CorpsCreationCategorie) => Promise<boolean>
  // Seuls les champs a changer sont envoyes (au moins un). Renvoie true si c'est fait.
  modifier: (id: string, corps: CorpsModificationCategorie) => Promise<boolean>
  // true : activer la categorie ; false : la desactiver. Renvoie true si c'est fait.
  changerStatut: (id: string, actif: boolean) => Promise<boolean>
}

export type ActionSuppressionCategorie = EtatAction & {
  // Nombre de produits restants quand la suppression est refusee (409) ; sinon null.
  // La categorie doit alors d'abord etre videe (produits deplaces ou supprimes).
  nombreProduits: number | null
  // Suppression douce, seulement si la categorie est vide. Renvoie true si c'est fait.
  supprimer: (id: string) => Promise<boolean>
}

export type ResultatCategories = {
  acces: AccesCategories
  // Vrai pour le Responsable : lui seul voit les boutons de modification.
  peutModifier: boolean
  // Categories de l'organisation ; null tant qu'elles ne sont pas chargees.
  categories: CategorieProduit[] | null
  chargement: boolean
  // Erreur du chargement de la liste (null = tout va bien).
  erreur: ErreurService | null
  // Relance le chargement (bouton "Reessayer", ou apres un changement de produits).
  recharger: () => void
  actions: ActionsCategories
  suppression: ActionSuppressionCategorie
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Tri des categories comme le serveur : ordre croissant, puis nom.
function trierCategories(categories: CategorieProduit[]): CategorieProduit[] {
  return [...categories].sort(
    (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr', { numeric: true }),
  )
}

// Le serveur refuse la suppression avec un 409 dont les details donnent le nombre de produits.
function nombreProduitsDepuisErreur(erreur: ErreurService | null): number | null {
  if (erreur === null || erreur.code !== 'CATEGORIE_NON_VIDE') {
    return null
  }
  const details: unknown = erreur.details
  if (typeof details !== 'object' || details === null) {
    return null
  }
  const { nombre_produits: nombre } = details as Partial<DetailsCategorieNonVide>
  return typeof nombre === 'number' ? nombre : null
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

export function utiliserCategories(): ResultatCategories {
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()

  const role = utilisateur?.role ?? null
  const acces: AccesCategories =
    role === 'RESPONSABLE' ? 'responsable' : role === 'GESTIONNAIRE' ? 'gestionnaire' : 'aucun'

  const [categories, setCategories] = useState<CategorieProduit[] | null>(null)
  const [erreur, setErreur] = useState<ErreurService | null>(null)
  // Augmente a chaque clic sur "Reessayer" pour relancer le chargement.
  const [relance, setRelance] = useState(0)

  const actionEcriture = utiliserAction(seDeconnecter)
  const actionSuppression = utiliserAction(seDeconnecter)

  const recharger = useCallback(() => {
    setErreur(null)
    setRelance((valeur) => valeur + 1)
  }, [])

  // --- Chargement des categories ----------------------------------------------------------

  useEffect(() => {
    if (acces === 'aucun') {
      return
    }

    let annule = false

    async function charger(): Promise<void> {
      try {
        const resultat = await listerCategories()
        if (annule) {
          return
        }
        setCategories(trierCategories(resultat))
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
        setErreur(erreurService)
      }
    }

    void charger()

    return () => {
      annule = true
    }
  }, [acces, relance, seDeconnecter])

  // --- Creer, modifier, activer ou desactiver ----------------------------------------------

  const { executer: executerEcriture } = actionEcriture

  const creer = useCallback(
    async (corps: CorpsCreationCategorie): Promise<boolean> => {
      const categorie = await executerEcriture(() => creerCategorie(corps))
      if (categorie === null) {
        return false
      }
      setCategories((avant) => trierCategories([...(avant ?? []), categorie]))
      return true
    },
    [executerEcriture],
  )

  const modifier = useCallback(
    async (id: string, corps: CorpsModificationCategorie): Promise<boolean> => {
      const categorie = await executerEcriture(() => modifierCategorie(id, corps))
      if (categorie === null) {
        return false
      }
      setCategories((avant) =>
        avant === null
          ? avant
          : trierCategories(avant.map((c) => (c.id === categorie.id ? categorie : c))),
      )
      return true
    },
    [executerEcriture],
  )

  const changerStatut = useCallback(
    async (id: string, actif: boolean): Promise<boolean> => modifier(id, { actif }),
    [modifier],
  )

  // --- Supprimer ------------------------------------------------------------------------------

  const { executer: executerSuppression } = actionSuppression

  const supprimer = useCallback(
    async (id: string): Promise<boolean> => {
      const idSupprime = await executerSuppression(() => supprimerCategorie(id))
      if (idSupprime === null) {
        return false
      }
      setCategories((avant) => (avant === null ? avant : avant.filter((c) => c.id !== idSupprime)))
      return true
    },
    [executerSuppression],
  )

  return {
    acces,
    peutModifier: acces === 'responsable',
    categories,
    chargement: acces !== 'aucun' && categories === null && erreur === null,
    erreur,
    recharger,
    actions: {
      enCours: actionEcriture.enCours,
      succes: actionEcriture.succes,
      erreur: actionEcriture.erreur,
      creer,
      modifier,
      changerStatut,
    },
    suppression: {
      enCours: actionSuppression.enCours,
      succes: actionSuppression.succes,
      erreur: actionSuppression.erreur,
      nombreProduits: nombreProduitsDepuisErreur(actionSuppression.erreur),
      supprimer,
    },
  }
}