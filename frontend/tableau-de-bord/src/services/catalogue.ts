import type {
  CategorieProduit,
  CorpsCreationCategorie,
  CorpsCreationProduit,
  CorpsModificationCategorie,
  CorpsModificationProduit,
  CorpsOrdreImages,
  FiltreProduits,
  ImageProduit,
  Produit,
  ReponseCategorie,
  ReponseImageProduit,
  ReponseListeCategories,
  ReponseListeProduits,
  ReponseOrdreImages,
  ReponseProduit,
  ReponseSuppression,
} from '../types/catalogue'
import { appeler } from './api'

// Tous les appels des ecrans du catalogue (jour 3 du catalogue). Lecture : Responsable et
// Gestionnaire. Ecriture : Responsable seulement (le serveur repond 403 sinon).
// Les composants n'appellent jamais fetch directement.

// ------------------------------------------------------------
// Categories
// ------------------------------------------------------------

// GET /catalogue/categories : toutes les categories de MON organisation, dans l'ordre choisi.
export async function listerCategories(): Promise<CategorieProduit[]> {
  const reponse = await appeler<ReponseListeCategories>('/catalogue/categories')
  return reponse.categories
}

// POST /catalogue/categories : cree une categorie. Seul le nom est obligatoire.
export async function creerCategorie(corps: CorpsCreationCategorie): Promise<CategorieProduit> {
  const reponse = await appeler<ReponseCategorie>('/catalogue/categories', {
    method: 'POST',
    body: JSON.stringify(corps),
  })
  return reponse.categorie
}

// PATCH /catalogue/categories/:id : seuls les champs envoyes changent (au moins un).
export async function modifierCategorie(
  id: string,
  corps: CorpsModificationCategorie,
): Promise<CategorieProduit> {
  const reponse = await appeler<ReponseCategorie>(`/catalogue/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(corps),
  })
  return reponse.categorie
}

// DELETE /catalogue/categories/:id : renvoie l'identifiant supprime.
// Erreur 409 CATEGORIE_NON_VIDE (details { nombre_produits }) tant qu'il reste des produits dedans.
export async function supprimerCategorie(id: string): Promise<string> {
  const reponse = await appeler<ReponseSuppression>(
    `/catalogue/categories/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
  return reponse.id
}

// ------------------------------------------------------------
// Produits
// ------------------------------------------------------------

// GET /catalogue/produits : les produits de MON organisation, par categorie puis dans l'ordre choisi.
// Filtre facultatif : une seule categorie.
export async function listerProduits(filtre?: FiltreProduits): Promise<Produit[]> {
  const adresse =
    filtre?.categorie_id !== undefined && filtre.categorie_id !== ''
      ? `?categorie_id=${encodeURIComponent(filtre.categorie_id)}`
      : ''
  const reponse = await appeler<ReponseListeProduits>(`/catalogue/produits${adresse}`)
  return reponse.produits
}

// GET /catalogue/produits/:id : un produit avec ses images (404 s'il n'est pas dans MON organisation).
export async function lireProduit(id: string): Promise<Produit> {
  const reponse = await appeler<ReponseProduit>(`/catalogue/produits/${encodeURIComponent(id)}`)
  return reponse.produit
}

// POST /catalogue/produits : cree un produit (categorie, nom et prix obligatoires).
// Les images s'ajoutent ensuite, une par une, avec envoyerImageProduit.
export async function creerProduit(corps: CorpsCreationProduit): Promise<Produit> {
  const reponse = await appeler<ReponseProduit>('/catalogue/produits', {
    method: 'POST',
    body: JSON.stringify(corps),
  })
  return reponse.produit
}

// PATCH /catalogue/produits/:id : seuls les champs envoyes changent (au moins un).
// Sert aussi a activer, desactiver, marquer en rupture ou deplacer dans une autre categorie.
// description a null efface la description.
export async function modifierProduit(
  id: string,
  corps: CorpsModificationProduit,
): Promise<Produit> {
  const reponse = await appeler<ReponseProduit>(`/catalogue/produits/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(corps),
  })
  return reponse.produit
}

// DELETE /catalogue/produits/:id : suppression douce, les commandes deja passees gardent leur historique.
// Renvoie l'identifiant supprime.
export async function supprimerProduit(id: string): Promise<string> {
  const reponse = await appeler<ReponseSuppression>(`/catalogue/produits/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  return reponse.id
}

// ------------------------------------------------------------
// Images des produits
// ------------------------------------------------------------

// POST /catalogue/produits/:id/images : envoie UNE image dans le champ "image"
// (PNG, JPEG ou WebP, 5 Mo au plus). Elle est reduite et convertie en WebP par le serveur,
// puis placee a la fin des images du produit.
// Erreurs 400 : IMAGE_FORMAT_INVALIDE, IMAGE_TROP_VOLUMINEUSE, IMAGE_MANQUANTE, IMAGE_INVALIDE.
// Erreur 409 IMAGES_LIMITE_ATTEINTE (details { maximum }).
export async function envoyerImageProduit(produitId: string, fichier: File): Promise<ImageProduit> {
  const formulaire = new FormData()
  formulaire.append('image', fichier)
  const reponse = await appeler<ReponseImageProduit>(
    `/catalogue/produits/${encodeURIComponent(produitId)}/images`,
    { method: 'POST', body: formulaire },
  )
  return reponse.image
}

// PUT /catalogue/produits/:id/images/ordre : donne le nouvel ordre des images.
// La liste doit contenir TOUTES les images du produit (erreur 400 IMAGES_DIFFERENTES sinon).
// Renvoie les images rangees dans le nouvel ordre.
export async function ordonnerImagesProduit(
  produitId: string,
  identifiants: string[],
): Promise<ImageProduit[]> {
  const corps: CorpsOrdreImages = { images: identifiants }
  const reponse = await appeler<ReponseOrdreImages>(
    `/catalogue/produits/${encodeURIComponent(produitId)}/images/ordre`,
    { method: 'PUT', body: JSON.stringify(corps) },
  )
  return reponse.images
}

// DELETE /catalogue/produits/:id/images/:image_id : retire l'image (ligne et fichier).
// Renvoie l'identifiant de l'image retiree.
export async function retirerImageProduit(produitId: string, imageId: string): Promise<string> {
  const reponse = await appeler<ReponseSuppression>(
    `/catalogue/produits/${encodeURIComponent(produitId)}/images/${encodeURIComponent(imageId)}`,
    { method: 'DELETE' },
  )
  return reponse.id
}