import type { PaginationAvis } from './avis'

// Types des ecrans des commandes (jour 3 du catalogue : liste et fiche d'une commande).
// Ils reproduisent ce que renvoie le backend (prefixe /api/v1/commandes) :
// - GET   /commandes?statut=&site=&point=&from=&to=&page=&limite= : { commandes, pagination }
// - GET   /commandes/:id                                         : { commande }
// - PATCH /commandes/:id/statut                                  : { statut, suivi }
// Erreurs 409 du changement de statut (details toujours null) :
// - STATUT_INCHANGE, CHANGEMENT_STATUT_INTERDIT, CONFLIT_STATUT
// Les deux roles (Responsable et Gestionnaire) voient les commandes ; le Gestionnaire
// seulement celles de ses sites (le serveur applique ce perimetre).
// Le jeton de suivi du client et la cle unique ne sortent jamais de l'API.
// Une valeur null venant de l'API veut dire "pas de donnee" : ne jamais l'afficher comme 0.

// ------------------------------------------------------------
// Statuts
// ------------------------------------------------------------

// Meme liste que le backend (enum StatutCommande). Les rappels continuent tant que
// la commande est NOUVELLE ou EN_PREPARATION ; SERVIE et ANNULEE sont des etats finaux.
export const STATUTS_COMMANDE = ['NOUVELLE', 'EN_PREPARATION', 'SERVIE', 'ANNULEE'] as const

export type StatutCommande = (typeof STATUTS_COMMANDE)[number]

// Type d'une ligne d'historique (enum TypeSuivi du backend).
export type TypeSuiviCommande = 'CHANGEMENT_STATUT' | 'NOTE'

// Limite du commentaire joint a un changement de statut.
export const COMMENTAIRE_STATUT_MAX = 500

// ------------------------------------------------------------
// Elements communs
// ------------------------------------------------------------

export type SiteCommande = {
  id: string
  nom: string
}

// Table, comptoir, stand... Le type reste un texte libre. null = commande sans point de contact.
export type PointContactCommande = {
  id: string
  nom: string
  type: string
}

export type PaginationCommandes = PaginationAvis

// ------------------------------------------------------------
// GET /commandes (liste)
// ------------------------------------------------------------

// Une ligne de la liste. Les plus recentes d'abord.
export type LigneCommande = {
  id: string
  // Numero court, propre a l'organisation (celui dit au client : "numero 14").
  numero: number
  statut: StatutCommande
  // Nom ou numero de table donne par le client ; null s'il n'a rien indique.
  client_nom: string | null
  // Total en FCFA, calcule par le serveur.
  total: number
  cree_le: string
  modifie_le: string
  nombre_rappels: number
  site: SiteCommande
  point_contact: PointContactCommande | null
  // Somme des quantites de la commande.
  nombre_articles: number
}

export type ReponseListeCommandes = {
  commandes: LigneCommande[]
  pagination: PaginationCommandes
}

// Filtres envoyes dans l'adresse. Un filtre absent n'est pas envoye.
// from et to sont des jours complets au format AAAA-MM-JJ, bornes comprises.
export type FiltresCommandes = {
  statut?: StatutCommande
  site?: string
  point?: string
  from?: string
  to?: string
  page?: number
  limite?: number
}

// ------------------------------------------------------------
// GET /commandes/:id (fiche)
// ------------------------------------------------------------

// Une ligne de la commande : nom et prix copies au moment de la commande.
export type LigneDetailCommande = {
  id: string
  produit_id: string
  nom_produit: string
  // Prix unitaire en FCFA, tel qu'il etait au moment de la commande.
  prix_unitaire: number
  quantite: number
}

export type AuteurSuivi = {
  id: string
  nom: string
}

// Une ligne de l'historique, du plus recent au plus ancien.
export type SuiviCommande = {
  id: string
  type: TypeSuiviCommande
  // null sur la toute premiere ligne (creation de la commande).
  ancien_statut: StatutCommande | null
  nouveau_statut: StatutCommande | null
  commentaire: string | null
  cree_le: string
  // null quand le changement ne vient pas d'un utilisateur (creation par le client).
  utilisateur: AuteurSuivi | null
}

export type Commande = {
  id: string
  numero: number
  statut: StatutCommande
  client_nom: string | null
  client_tel: string | null
  remarque: string | null
  total: number
  cree_le: string
  modifie_le: string
  // null = aucun rappel envoye pour l'instant.
  dernier_rappel_le: string | null
  nombre_rappels: number
  site: SiteCommande
  point_contact: PointContactCommande | null
  lignes: LigneDetailCommande[]
  suivis: SuiviCommande[]
}

export type ReponseCommande = {
  commande: Commande
}

// ------------------------------------------------------------
// PATCH /commandes/:id/statut
// ------------------------------------------------------------

// L'auteur vient de la session, jamais du corps. Le commentaire est facultatif.
export type CorpsChangementStatutCommande = {
  statut: StatutCommande
  commentaire?: string
}

// Reponse : le nouveau statut et la ligne d'historique qui vient d'etre creee.
export type ReponseChangementStatutCommande = {
  statut: StatutCommande
  suivi: SuiviCommande
}