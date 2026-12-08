import type { LignePanier } from '../types/commerce-public'
import { creerCleUnique } from '../utilitaires/cle-unique'

// Panier et commande en attente, gardes sur le telephone (localStorage), un par QR code.
// Il contient les produits choisis, le nom ou la table, la remarque et la cle unique
// de l'envoi : un renvoi apres coupure du reseau garde la meme cle, donc une seule commande.
// Les prix gardes ici servent seulement a l'affichage : le serveur les recalcule toujours.

export type PanierStocke = {
  lignes: LignePanier[]
  // Nom ou numero de table, pour que le commercant retrouve la commande.
  client_nom: string
  remarque: string
  cle_unique: string
  // Vrai des que le client a touche Envoyer et que le serveur n'a pas encore confirme.
  // C'est ce qui declenche le renvoi automatique au retour du reseau.
  envoi_en_attente: boolean
  // Date de derniere modification (millisecondes).
  mis_a_jour_le: number
}

// Memes limites que le serveur : on les applique aussi ici pour ne jamais envoyer une commande refusee.
export const QUANTITE_MAX = 99
export const LIGNES_MAX = 50
export const NOM_MAX = 100
export const REMARQUE_MAX = 500

const PREFIXE = 'panier-commande:'
// Un panier plus vieux que 24 heures est oublie.
const DUREE_MAX_MS = 24 * 60 * 60 * 1000

function cleStockage(code: string): string {
  return PREFIXE + code
}

// Panier vide, avec une nouvelle cle unique.
export function creerPanierVide(): PanierStocke {
  return {
    lignes: [],
    client_nom: '',
    remarque: '',
    cle_unique: creerCleUnique(),
    envoi_en_attente: false,
    mis_a_jour_le: Date.now(),
  }
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

// Verifie la forme d'une ligne lue : le stockage peut contenir n'importe quoi.
function versLigne(valeur: unknown): LignePanier | null {
  if (!estObjet(valeur)) {
    return null
  }
  const { produit_id, nom, prix, image_url, quantite } = valeur
  if (
    typeof produit_id !== 'string' ||
    typeof nom !== 'string' ||
    typeof prix !== 'number' ||
    !Number.isFinite(prix) ||
    (image_url !== null && typeof image_url !== 'string') ||
    typeof quantite !== 'number' ||
    !Number.isInteger(quantite) ||
    quantite < 1 ||
    quantite > QUANTITE_MAX
  ) {
    return null
  }
  return { produit_id, nom, prix, image_url, quantite }
}

// Verifie la forme d'un panier lu. Une seule ligne abimee rend tout le panier inutilisable.
function versPanier(valeur: unknown): PanierStocke | null {
  if (!estObjet(valeur)) {
    return null
  }
  const { lignes, client_nom, remarque, cle_unique, envoi_en_attente, mis_a_jour_le } = valeur
  if (
    !Array.isArray(lignes) ||
    lignes.length > LIGNES_MAX ||
    typeof client_nom !== 'string' ||
    typeof remarque !== 'string' ||
    typeof cle_unique !== 'string' ||
    typeof envoi_en_attente !== 'boolean' ||
    typeof mis_a_jour_le !== 'number'
  ) {
    return null
  }
  const lignesValides: LignePanier[] = []
  for (const brute of lignes) {
    const ligne = versLigne(brute)
    if (ligne === null) {
      return null
    }
    lignesValides.push(ligne)
  }
  return {
    lignes: lignesValides,
    client_nom,
    remarque,
    cle_unique,
    envoi_en_attente,
    mis_a_jour_le,
  }
}

// Lit le panier d'un QR code, ou null s'il n'y en a pas, s'il est trop vieux ou abime.
// Le stockage peut etre bloque (navigation privee) : dans ce cas, null aussi.
export function lirePanier(code: string): PanierStocke | null {
  try {
    const texte = localStorage.getItem(cleStockage(code))
    if (texte === null) {
      return null
    }
    const panier = versPanier(JSON.parse(texte) as unknown)
    if (panier === null || Date.now() - panier.mis_a_jour_le > DUREE_MAX_MS) {
      effacerPanier(code)
      return null
    }
    return panier
  } catch {
    return null
  }
}

// Enregistre le panier. Un echec (stockage plein ou bloque) est ignore :
// la page continue de fonctionner, seule la protection hors connexion manque.
export function sauverPanier(code: string, panier: PanierStocke): void {
  try {
    const aEcrire: PanierStocke = { ...panier, mis_a_jour_le: Date.now() }
    localStorage.setItem(cleStockage(code), JSON.stringify(aEcrire))
  } catch {
    // Rien a faire.
  }
}

export function effacerPanier(code: string): void {
  try {
    localStorage.removeItem(cleStockage(code))
  } catch {
    // Rien a faire.
  }
}

// Ajoute un produit, ou augmente sa quantite s'il est deja dans le panier.
// La quantite reste entre 1 et QUANTITE_MAX, et le panier ne depasse pas LIGNES_MAX produits.
export function ajouterProduit(lignes: LignePanier[], produit: Omit<LignePanier, 'quantite'>, quantite = 1): LignePanier[] {
  const existante = lignes.find((ligne) => ligne.produit_id === produit.produit_id)
  if (existante) {
    return lignes.map((ligne) =>
      ligne.produit_id === produit.produit_id
        ? { ...ligne, quantite: Math.min(QUANTITE_MAX, ligne.quantite + quantite) }
        : ligne,
    )
  }
  if (lignes.length >= LIGNES_MAX) {
    return lignes
  }
  return [...lignes, { ...produit, quantite: Math.min(QUANTITE_MAX, Math.max(1, quantite)) }]
}

// Change la quantite d'un produit. Une quantite de 0 ou moins retire la ligne.
export function changerQuantite(lignes: LignePanier[], produitId: string, quantite: number): LignePanier[] {
  if (quantite < 1) {
    return retirerProduit(lignes, produitId)
  }
  return lignes.map((ligne) =>
    ligne.produit_id === produitId ? { ...ligne, quantite: Math.min(QUANTITE_MAX, quantite) } : ligne,
  )
}

export function retirerProduit(lignes: LignePanier[], produitId: string): LignePanier[] {
  return lignes.filter((ligne) => ligne.produit_id !== produitId)
}

// Nombre total d'articles (pour la pastille de la barre du panier).
export function compterArticles(lignes: LignePanier[]): number {
  return lignes.reduce((somme, ligne) => somme + ligne.quantite, 0)
}

// Total affiche au client avant l'envoi. Le serveur recalcule le vrai total.
export function calculerTotalAffiche(lignes: LignePanier[]): number {
  return lignes.reduce((somme, ligne) => somme + ligne.prix * ligne.quantite, 0)
}