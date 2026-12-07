import { useCallback, useEffect, useState } from 'react'
import {
  NOM_MAX,
  REMARQUE_MAX,
  ajouterProduit,
  calculerTotalAffiche,
  changerQuantite,
  compterArticles,
  creerPanierVide,
  effacerPanier,
  lirePanier,
  retirerProduit,
  sauverPanier,
} from '../brouillon-hors-connexion/panier'
import type { PanierStocke } from '../brouillon-hors-connexion/panier'
import type { LignePanier } from '../types/commerce-public'

type EtatPanier = {
  code: string
  panier: PanierStocke
  // Vrai des qu'une action du client a change le panier : seul un panier modifie est enregistre.
  // Ouvrir la page sans rien toucher ne prolonge donc pas la duree de vie du panier.
  modifie: boolean
}

// Relit le panier d'un QR code sur le telephone, ou en cree un vide.
function relire(code: string): EtatPanier {
  return { code, panier: lirePanier(code) ?? creerPanierVide(), modifie: false }
}

// Un panier sans produit, sans nom, sans remarque et sans envoi en cours n'a pas besoin d'etre garde.
function estVide(panier: PanierStocke): boolean {
  return (
    panier.lignes.length === 0 &&
    panier.client_nom === '' &&
    panier.remarque === '' &&
    !panier.envoi_en_attente
  )
}

export type ValeurPanier = {
  panier: PanierStocke
  // Nombre total d'articles (pastille de la barre du panier).
  nombreArticles: number
  // Total affiche avant l'envoi : le serveur recalcule le vrai total.
  total: number
  // Quantite d'un produit dans le panier (0 s'il n'y est pas).
  quantiteDe: (produitId: string) => number
  ajouter: (produit: Omit<LignePanier, 'quantite'>, quantite?: number) => void
  // Une quantite de 0 ou moins retire la ligne.
  modifierQuantite: (produitId: string, quantite: number) => void
  retirer: (produitId: string) => void
  changerNom: (texte: string) => void
  changerRemarque: (texte: string) => void
  // Appele par l'envoi : vrai au toucher d'Envoyer, faux quand le serveur a repondu.
  marquerEnvoiEnAttente: (valeur: boolean) => void
  // Vide le panier apres une commande confirmee, avec une nouvelle cle unique.
  vider: () => void
}

// Panier d'un QR code, garde sur le telephone a chaque changement.
// Pendant un envoi en attente, le contenu est fige : une meme cle unique correspond
// toujours a la meme commande, donc un renvoi ne peut jamais creer une commande differente.
export function utiliserPanier(code: string): ValeurPanier {
  const [etat, setEtat] = useState<EtatPanier>(() => relire(code))

  // Le code a change (autre QR code) : on relit le panier de ce QR code.
  if (etat.code !== code) {
    setEtat(relire(code))
  }

  // Enregistrement sur le telephone. Un panier vide efface l'entree au lieu de la garder.
  useEffect(() => {
    if (!etat.modifie) {
      return
    }
    if (estVide(etat.panier)) {
      effacerPanier(etat.code)
    } else {
      sauverPanier(etat.code, etat.panier)
    }
  }, [etat])

  // Applique un changement du client, sauf pendant un envoi en attente.
  const modifier = useCallback((transformer: (panier: PanierStocke) => PanierStocke) => {
    setEtat((avant) => {
      if (avant.panier.envoi_en_attente) {
        return avant
      }
      return { ...avant, panier: transformer(avant.panier), modifie: true }
    })
  }, [])

  const ajouter = useCallback(
    (produit: Omit<LignePanier, 'quantite'>, quantite = 1) => {
      modifier((panier) => ({ ...panier, lignes: ajouterProduit(panier.lignes, produit, quantite) }))
    },
    [modifier],
  )

  const modifierQuantite = useCallback(
    (produitId: string, quantite: number) => {
      modifier((panier) => ({ ...panier, lignes: changerQuantite(panier.lignes, produitId, quantite) }))
    },
    [modifier],
  )

  const retirer = useCallback(
    (produitId: string) => {
      modifier((panier) => ({ ...panier, lignes: retirerProduit(panier.lignes, produitId) }))
    },
    [modifier],
  )

  const changerNom = useCallback(
    (texte: string) => {
      modifier((panier) => ({ ...panier, client_nom: texte.slice(0, NOM_MAX) }))
    },
    [modifier],
  )

  const changerRemarque = useCallback(
    (texte: string) => {
      modifier((panier) => ({ ...panier, remarque: texte.slice(0, REMARQUE_MAX) }))
    },
    [modifier],
  )

  const marquerEnvoiEnAttente = useCallback((valeur: boolean) => {
    setEtat((avant) => ({
      ...avant,
      panier: { ...avant.panier, envoi_en_attente: valeur },
      modifie: true,
    }))
  }, [])

  const vider = useCallback(() => {
    setEtat((avant) => ({ ...avant, panier: creerPanierVide(), modifie: true }))
  }, [])

  const quantiteDe = (produitId: string): number =>
    etat.panier.lignes.find((ligne) => ligne.produit_id === produitId)?.quantite ?? 0

  return {
    panier: etat.panier,
    nombreArticles: compterArticles(etat.panier.lignes),
    total: calculerTotalAffiche(etat.panier.lignes),
    quantiteDe,
    ajouter,
    modifierQuantite,
    retirer,
    changerNom,
    changerRemarque,
    marquerEnvoiEnAttente,
    vider,
  }
}