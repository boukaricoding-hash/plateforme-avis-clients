// Types du commerce public (jour 4 du catalogue).
// Ils reproduisent ce que renvoie le backend, sans connexion :
// - GET  /api/v1/public/q/{code}                               : le QR, avec les modules proposes
// - GET  /api/v1/public/q/{code}/catalogue                     : les produits, la recherche, les pages
// - GET  /api/v1/public/q/{code}/catalogue/produits/{id}       : la fiche d'un produit
// - POST /api/v1/public/q/{code}/commandes                     : l'envoi d'une commande
// - GET  /api/v1/public/q/{code}/avis-publics                  : note moyenne et commentaires publies
// - GET  /api/v1/public/q/{code}/catalogue/produits/{id}/avis : note et commentaires publies d'un produit
// Les dates arrivent en texte (ISO 8601). Les prix sont des entiers en FCFA.

import type { QuestionnairePublic } from './avis-public'

// ------------------------------------------------------------
// Reponse du QR code, avec les modules
// ------------------------------------------------------------

// Ce que propose ce QR code. Un seul module actif : l'application ouvre directement cet ecran.
export type ModulesQr = {
  avis: boolean
  catalogue: boolean
}

// Meme reponse que le questionnaire, plus "modules".
// "questionnaire" vaut null quand le module avis n'est pas disponible (QR qui propose seulement le catalogue).
export type ReponseQrPublic = Omit<QuestionnairePublic, 'questionnaire'> & {
  modules: ModulesQr
  questionnaire: QuestionnairePublic['questionnaire'] | null
}

// ------------------------------------------------------------
// Catalogue
// ------------------------------------------------------------

export type ImageProduit = {
  id: string
  // Adresse de l'image, du type /api/v1/images-produits/... (image reduite, en WebP).
  url: string
  ordre: number
}

export type CategorieCatalogue = {
  id: string
  nom: string
}

// Rubriques de mise en avant choisies par le commercant (les memes que le backend).
// Un produit n'en a qu'une ; null = produit non mis en avant.
export const MISES_EN_AVANT = ['NOUVEAUTE', 'COUP_DE_COEUR', 'A_DECOUVRIR'] as const

export type MiseEnAvant = (typeof MISES_EN_AVANT)[number]

export type ProduitPublic = {
  id: string
  categorie_id: string
  nom: string
  description: string | null
  // Prix unitaire en FCFA. Affichage seulement : le serveur recalcule toujours le prix d'une commande.
  prix: number
  // Un produit en rupture reste visible, mais ne peut pas etre commande.
  en_rupture: boolean
  mise_en_avant: MiseEnAvant | null
  images: ImageProduit[]
  // Note moyenne des clients qui ont commande ce produit : null = aucune note, a ne pas afficher comme un 0.
  note_moyenne: number | null
  nb_avis: number
}

export type PaginationCatalogue = {
  page: number
  limite: number
  total: number
  pages: number
}

export type ReponseCatalogue = {
  point_contact: { nom: string; type: string }
  organisation: {
    nom: string
    logo_url: string | null
    couleur_principale: string | null
    langue_defaut: string
  }
  // Seulement les categories qui ont au moins un produit visible.
  categories: CategorieCatalogue[]
  // Produits mis en avant (carrousel et rubriques) : 8 au plus par rubrique, sans tenir compte
  // de la recherche, de la categorie ni de la page en cours. Vide = rien n'est mis en avant.
  mises_en_avant: ProduitPublic[]
  produits: ProduitPublic[]
  pagination: PaginationCatalogue
}

// Filtres de la lecture du catalogue : ?q=...&categorie_id=...&mise_en_avant=NOUVEAUTE&page=1&limite=20
export type FiltresCatalogue = {
  // Texte cherche dans le nom et la description (sans tenir compte des accents ni des majuscules).
  q?: string
  categorie_id?: string
  // Seuls les produits de cette rubrique sont listes.
  mise_en_avant?: MiseEnAvant
  page?: number
  limite?: number
}

// ------------------------------------------------------------
// Panier (garde sur le telephone)
// ------------------------------------------------------------

// Une ligne du panier. Le nom, le prix et l'image servent seulement a l'affichage hors connexion :
// ils ne sont jamais envoyes au serveur.
export type LignePanier = {
  produit_id: string
  nom: string
  prix: number
  image_url: string | null
  quantite: number
}

// ------------------------------------------------------------
// Commande
// ------------------------------------------------------------

export type StatutCommande = 'NOUVELLE' | 'EN_PREPARATION' | 'SERVIE' | 'ANNULEE'

// Une ligne envoyee : seulement le produit et la quantite, jamais le prix.
export type LigneEnvoyee = {
  produit_id: string
  quantite: number
}

// Corps du POST d'une commande.
export type CorpsCommande = {
  // Cle unique generee par le telephone : un renvoi ne cree pas de doublon.
  cle_unique: string
  lignes: LigneEnvoyee[]
  // Nom ou numero de table, pour que le commercant retrouve la commande.
  client_nom?: string
  client_tel?: string
  remarque?: string
}

// Une ligne de la commande enregistree : nom et prix copies au moment de la commande.
export type LigneCommandeCreee = {
  produit_id: string
  nom_produit: string
  prix_unitaire: number
  quantite: number
}

export type CommandeCreee = {
  id: string
  // Numero court de l'organisation, affiche au client ("numero 14").
  numero: number
  statut: StatutCommande
  // Total recalcule par le serveur, en FCFA.
  total: number
  cree_le: string
  lignes: LigneCommandeCreee[]
}

// Reponse du POST : 201 pour une nouvelle commande, 200 pour un renvoi avec la meme cle unique.
export type ReponseCreationCommande = {
  commande: CommandeCreee
  // Donne une seule fois, a la creation. null quand la commande existait deja.
  jeton_suivi: string | null
}

// ------------------------------------------------------------
// Avis publics
// ------------------------------------------------------------

// Un commentaire publie : jamais de coordonnees, seulement la note, le texte et le prenom choisi.
export type CommentairePublic = {
  id: string
  note: number | null
  commentaire: string
  prenom: string | null
  publie_le: string
}

export type ReponseAvisPublics = {
  // null quand aucun avis n'est note : ne pas l'afficher comme un 0.
  note_moyenne: number | null
  // Calcules sur tous les avis, publies ou non.
  nb_avis: number
  // Les 20 derniers commentaires publies au plus.
  commentaires: CommentairePublic[]
}

// ------------------------------------------------------------
// Erreurs propres au commerce
// ------------------------------------------------------------

// Codes d'erreur du catalogue et des commandes qui decident quel message afficher.
export const CODES_ERREUR_COMMERCE = [
  'CATALOGUE_INACTIF',
  'AVIS_INACTIF',
  'COMMANDE_INVALIDE',
  'TROP_DE_REQUETES',
] as const

export type CodeErreurCommerce = (typeof CODES_ERREUR_COMMERCE)[number]