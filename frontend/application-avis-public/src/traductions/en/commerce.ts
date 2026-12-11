import type { TextesCommerce } from '../fr/commerce'

// Textes du catalogue, du panier et de la commande en anglais (jour 4 du catalogue).
// Le type oblige a avoir exactement les memes cles que le francais.
// Pas de pluriel automatique : les textes qui comptent des articles ou des avis
// sont ecrits pour rester justes avec 1 comme avec plusieurs.
export const enCommerce: TextesCommerce = {
  choix: {
    titre: 'What would you like to do?',
    sousTitre: 'Pick whatever suits you.',
    donnerAvis: 'Give my feedback',
    donnerAvisAide: 'A few quick questions, under a minute.',
    voirCatalogue: 'View the catalogue',
    voirCatalogueAide: 'Browse the products and place your order.',
  },
  commerce: {
    retour: 'Back',
    // Catalogue
    catalogueTitre: 'Catalogue',
    chargementCatalogue: 'Loading the catalogue…',
    erreurPage: 'Unable to load the catalogue.',
    reessayer: 'Try again',
    catalogueVide: 'No products are available right now.',
    aucunResultat: 'No product matches your search.',
    effacerFiltres: 'Clear filters',
    rechercher: 'Search for a product',
    rechercherPlaceholder: 'Search for a product…',
    effacerRecherche: 'Clear search',
    categories: 'Categories',
    toutesCategories: 'All',
    pagination: 'Catalogue pages',
    pagePrecedente: 'Previous',
    pageSuivante: 'Next',
    pageSur: 'Page {page} of {pages}',
    // Page catalogue en rayons (un slider par categorie)
    accueilTitre: 'Welcome to {nom}',
    accueilSousTitre: 'Browse our products and add what you like to your basket.',
    produitsDansRayon: 'Products: {nombre}',
    voirTout: 'See all',
    voirToutRayon: 'See all products: {nom}',
    resteADecouvrir: '{nombre} more to discover',
    resultatsTitre: 'Results',
    // Produit
    enRupture: 'Out of stock',
    dansLePanier: 'In your basket: {quantite}',
    ajouterAuPanier: 'Add {nom} to basket',
    chargementProduit: 'Loading the product…',
    produitIntrouvable: 'This product is no longer available.',
    retourCatalogue: 'Back to the catalogue',
    voirPhoto: 'Photo {numero} of {total}',
    produitEnRupture: 'This product is out of stock and cannot be ordered right now.',
    dejaDansLePanier: 'Already in your basket: {quantite}',
    envoiEnCours: 'An order is being sent. You will be able to add products afterwards.',
    ajouterAuPanierFiche: 'Add to basket',
    // Quantite
    quantiteDe: 'Quantity of {nom}',
    diminuerQuantite: 'Decrease the quantity of {nom}',
    augmenterQuantite: 'Increase the quantity of {nom}',
    // Panier
    voirPanier: 'View basket',
    nombreArticles: ', items: {nombre}',
    panierTitre: 'Your basket',
    panierVide: 'Your basket is empty.',
    retirer: 'Remove',
    retirerProduit: 'Remove {nom} from basket',
    commandeRefusee: 'Some products can no longer be ordered.',
    commandeRefuseeAide: 'Remove them from your basket, then send your order again.',
    horsConnexionCommande:
      'No connection. Your order is saved on your phone and will be sent as soon as the network is back.',
    nomOuTable: 'Your name or table number',
    nomOuTablePlaceholder: 'E.g. Table 5',
    nomOuTableAide: 'So that your order can be found easily.',
    // Shop QR code: no tables, only the name is asked
    nomBoutique: 'Your name',
    nomBoutiquePlaceholder: 'E.g. Awa',
    nomBoutiqueAide: 'So that your order can be found easily.',
    remarque: 'Note (optional)',
    remarquePlaceholder: 'E.g. no onions',
    total: 'Total',
    paiementSurPlace: 'Payment is made on the spot.',
    envoyerCommande: 'Send the order',
    envoiEnCoursBouton: 'Sending…',
    // Avis publics
    avisClients: 'Customer reviews',
    clientAnonyme: 'A customer',
    noteSurCinq: '{note} out of 5',
    nombreAvis: 'Reviews: {nombre}',
    // Etape "Que souhaitez-vous noter ?" (notes par produit dans le questionnaire)
    noter: {
      titre: 'What would you like to rate?',
      aide: 'Choose a product you ordered, then give it your stars. You can skip this step.',
      chargement: 'Loading your products…',
      commande: 'Ordered',
      votreNote: 'Your rating: {note}/5',
      aucun: 'No products found.',
      nonCommande: 'You can only rate the products you ordered.',
      maximum: 'You can rate up to {nombre} products.',
      continuer: 'Continue',
      passer: 'Skip',
    },
    // Featured products: carousel and sections under the search bar
    carrousel: {
      titre: 'Featured products',
      diapositive: 'Product {numero} of {total}',
      allerA: 'Go to product {numero} of {total}',
      position: 'Product {numero} of {total}',
    },
    rubriques: {
      titre: 'Sections',
      NOUVEAUTE: 'New arrivals',
      COUP_DE_COEUR: 'Favourites',
      A_DECOUVRIR: 'Discover',
    },
  },
  commandeEnvoyee: {
    titre: 'Order sent',
    message: 'Thank you! Your order has been received.',
    numeroLibelle: 'Order number',
    paiementSurPlace: 'Payment on the spot',
    recapitulatif: 'Summary',
    commanderEncore: 'Order something else',
    donnerAvis: 'Give my feedback',
  },
}