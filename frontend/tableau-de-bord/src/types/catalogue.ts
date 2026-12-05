// Types des ecrans du catalogue (jour 3 du catalogue : categories, produits, images).
// Ils reproduisent ce que renvoie le backend (prefixe /api/v1/catalogue) :
// - GET    /categories                          : { categories }
// - POST   /categories                          : 201 { categorie }
// - PATCH  /categories/:id                      : { categorie }
// - DELETE /categories/:id                      : { id } (409 CATEGORIE_NON_VIDE si elle contient des produits)
// - GET    /produits?categorie_id=              : { produits }
// - GET    /produits/:id                        : { produit }
// - POST   /produits                            : 201 { produit }
// - PATCH  /produits/:id                        : { produit } (sert aussi a activer, desactiver, marquer en rupture)
// - DELETE /produits/:id                        : { id }
// - POST   /produits/:id/images                 : 201 { image } (fichier dans le champ "image")
// - PUT    /produits/:id/images/ordre           : { images }
// - DELETE /produits/:id/images/:image_id       : { id }
// Une valeur null venant de l'API veut dire "pas de donnee" : ne jamais l'afficher comme 0.
// Le Gestionnaire peut seulement lire (GET) ; le Responsable fait tout.

// ------------------------------------------------------------
// Limites (les memes que le backend, pour refuser avant l'envoi)
// ------------------------------------------------------------

export const NOM_CATEGORIE_MAX = 60
export const NOM_PRODUIT_MAX = 120
export const DESCRIPTION_PRODUIT_MAX = 1000
// Prix en FCFA : nombre entier, de 1 a 10 000 000.
export const PRIX_MIN = 1
export const PRIX_MAX = 10_000_000
export const TAILLE_MAX_IMAGE_PRODUIT = 5 * 1024 * 1024
export const IMAGES_MAX_PAR_PRODUIT = 10
export const TYPES_IMAGE_PRODUIT_ACCEPTES = ['image/png', 'image/jpeg', 'image/webp']

// ------------------------------------------------------------
// Categories
// ------------------------------------------------------------

export type CategorieProduit = {
  id: string
  nom: string
  ordre: number
  actif: boolean
  cree_le: string
  // Ne compte que les produits non supprimes.
  nombre_produits: number
}

export type ReponseListeCategories = {
  categories: CategorieProduit[]
}

export type ReponseCategorie = {
  categorie: CategorieProduit
}

// Creation : seul le nom est obligatoire. Sans ordre, la categorie va a la fin de la liste.
export type CorpsCreationCategorie = {
  nom: string
  ordre?: number
  actif?: boolean
}

// Modification : au moins un champ. Un champ absent n'est pas envoye.
export type CorpsModificationCategorie = {
  nom?: string
  ordre?: number
  actif?: boolean
}

// Reponse 409 (code CATEGORIE_NON_VIDE) : details de l'erreur.
export type DetailsCategorieNonVide = {
  nombre_produits: number
}

// ------------------------------------------------------------
// Images des produits
// ------------------------------------------------------------

// L'adresse (url) est deja construite par le serveur : /api/v1/images-produits/<fichier>.webp
export type ImageProduit = {
  id: string
  url: string
  ordre: number
}

export type ReponseImageProduit = {
  image: ImageProduit
}

// Nouvel ordre : tous les identifiants des images du produit, dans l'ordre voulu.
export type CorpsOrdreImages = {
  images: string[]
}

export type ReponseOrdreImages = {
  images: ImageProduit[]
}

// Reponse 409 (code IMAGES_LIMITE_ATTEINTE) : details de l'erreur.
export type DetailsImagesLimite = {
  maximum: number
}

// ------------------------------------------------------------
// Produits
// ------------------------------------------------------------

export type Produit = {
  id: string
  categorie_id: string
  nom: string
  // null = pas de description.
  description: string | null
  // Prix en FCFA, nombre entier.
  prix: number
  // false = produit cache du catalogue.
  actif: boolean
  // true = produit visible mais impossible a commander.
  en_rupture: boolean
  ordre: number
  cree_le: string
  // Deja rangees dans l'ordre choisi par le responsable.
  images: ImageProduit[]
}

export type ReponseListeProduits = {
  produits: Produit[]
}

export type ReponseProduit = {
  produit: Produit
}

// Filtre facultatif de la liste : une seule categorie.
export type FiltreProduits = {
  categorie_id?: string
}

// Creation : categorie, nom et prix sont obligatoires.
// Sans ordre, le produit va a la fin de sa categorie.
export type CorpsCreationProduit = {
  categorie_id: string
  nom: string
  description?: string
  prix: number
  actif?: boolean
  en_rupture?: boolean
  ordre?: number
}

// Modification : au moins un champ. Changer categorie_id deplace le produit.
// description: null efface la description.
export type CorpsModificationProduit = {
  categorie_id?: string
  nom?: string
  description?: string | null
  prix?: number
  actif?: boolean
  en_rupture?: boolean
  ordre?: number
}

// ------------------------------------------------------------
// Suppressions (categorie, produit, image)
// ------------------------------------------------------------

export type ReponseSuppression = {
  id: string
}