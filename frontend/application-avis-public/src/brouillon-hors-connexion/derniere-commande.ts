import type { ReponseCreationCommande } from '../types/commerce-public'

// Derniere commande confirmee, gardee sur le telephone (localStorage), une par QR code.
// Elle contient le jeton de suivi donne une seule fois par le serveur et les produits commandes :
// c'est ce qui permet de proposer l'etape "Que souhaitez-vous noter ?" dans le questionnaire.
// Le serveur verifie toujours le jeton : une commande annulee, trop ancienne ou un faux jeton ne note rien.

export type ProduitCommande = {
  produit_id: string
  nom: string
}

export type DerniereCommande = {
  jeton_suivi: string
  // Numero court de la commande, pour l'affichage.
  numero: number
  produits: ProduitCommande[]
  // Date d'enregistrement sur le telephone (millisecondes).
  enregistree_le: number
}

const PREFIXE = 'derniere-commande:'
// Meme limite que le serveur : au-dela de 7 jours, la commande ne peut plus etre notee.
const DUREE_MAX_MS = 7 * 24 * 60 * 60 * 1000

function cleStockage(code: string): string {
  return PREFIXE + code
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

// Verifie la forme d'un produit lu : le stockage peut contenir n'importe quoi.
function versProduit(valeur: unknown): ProduitCommande | null {
  if (!estObjet(valeur)) {
    return null
  }
  const { produit_id, nom } = valeur
  if (typeof produit_id !== 'string' || typeof nom !== 'string') {
    return null
  }
  return { produit_id, nom }
}

// Verifie la forme d'une commande lue. Un seul produit abime rend toute la commande inutilisable.
function versDerniereCommande(valeur: unknown): DerniereCommande | null {
  if (!estObjet(valeur)) {
    return null
  }
  const { jeton_suivi, numero, produits, enregistree_le } = valeur
  if (
    typeof jeton_suivi !== 'string' ||
    jeton_suivi === '' ||
    typeof numero !== 'number' ||
    !Array.isArray(produits) ||
    typeof enregistree_le !== 'number'
  ) {
    return null
  }
  const produitsValides: ProduitCommande[] = []
  for (const brut of produits) {
    const produit = versProduit(brut)
    if (produit === null) {
      return null
    }
    produitsValides.push(produit)
  }
  return { jeton_suivi, numero, produits: produitsValides, enregistree_le }
}

// Lit la derniere commande d'un QR code, ou null s'il n'y en a pas, si elle a plus de 7 jours ou si elle est abimee.
// Le stockage peut etre bloque (navigation privee) : dans ce cas, null aussi.
export function lireDerniereCommande(code: string): DerniereCommande | null {
  try {
    const texte = localStorage.getItem(cleStockage(code))
    if (texte === null) {
      return null
    }
    const commande = versDerniereCommande(JSON.parse(texte) as unknown)
    if (commande === null || Date.now() - commande.enregistree_le > DUREE_MAX_MS) {
      effacerDerniereCommande(code)
      return null
    }
    return commande
  } catch {
    return null
  }
}

// Enregistre la commande que le serveur vient de confirmer.
// Sans jeton de suivi (renvoi d'une commande deja creee), on ne touche a rien : le premier jeton reste valable.
// Un echec (stockage plein ou bloque) est ignore : seule l'etape de notation des produits manquera.
export function sauverDerniereCommande(code: string, reponse: ReponseCreationCommande): void {
  if (reponse.jeton_suivi === null) {
    return
  }
  const produits: ProduitCommande[] = []
  for (const ligne of reponse.commande.lignes) {
    // Un produit commande deux fois dans la meme commande n'est propose qu'une fois.
    if (!produits.some((produit) => produit.produit_id === ligne.produit_id)) {
      produits.push({ produit_id: ligne.produit_id, nom: ligne.nom_produit })
    }
  }
  const aEcrire: DerniereCommande = {
    jeton_suivi: reponse.jeton_suivi,
    numero: reponse.commande.numero,
    produits,
    enregistree_le: Date.now(),
  }
  try {
    localStorage.setItem(cleStockage(code), JSON.stringify(aEcrire))
  } catch {
    // Rien a faire.
  }
}

// Efface la derniere commande, par exemple apres l'envoi de l'avis.
export function effacerDerniereCommande(code: string): void {
  try {
    localStorage.removeItem(cleStockage(code))
  } catch {
    // Rien a faire.
  }
}