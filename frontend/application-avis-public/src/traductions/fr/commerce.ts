// Textes du catalogue, du panier et de la commande en francais (jour 4 du catalogue).
// Les textes entre accolades, comme {nom}, sont remplaces par le code.
// Pas de pluriel automatique : les textes qui comptent des articles ou des avis
// sont ecrits pour rester justes avec 1 comme avec plusieurs.
export const frCommerce = {
  choix: {
    titre: 'Que souhaitez-vous faire ?',
    sousTitre: 'Choisissez ce qui vous convient.',
    donnerAvis: 'Donner mon avis',
    donnerAvisAide: 'Quelques questions rapides, moins d’une minute.',
    voirCatalogue: 'Voir le catalogue',
    voirCatalogueAide: 'Parcourez les produits et passez votre commande.',
  },
  commerce: {
    retour: 'Retour',
    // Catalogue
    catalogueTitre: 'Catalogue',
    chargementCatalogue: 'Chargement du catalogue…',
    erreurPage: 'Impossible de charger le catalogue.',
    reessayer: 'Réessayer',
    catalogueVide: 'Aucun produit n’est disponible pour le moment.',
    aucunResultat: 'Aucun produit ne correspond à votre recherche.',
    effacerFiltres: 'Effacer les filtres',
    rechercher: 'Rechercher un produit',
    rechercherPlaceholder: 'Rechercher un produit…',
    effacerRecherche: 'Effacer la recherche',
    categories: 'Catégories',
    toutesCategories: 'Tout',
    pagination: 'Pages du catalogue',
    pagePrecedente: 'Précédent',
    pageSuivante: 'Suivant',
    pageSur: 'Page {page} sur {pages}',
    // Page catalogue en rayons (un slider par categorie)
    accueilTitre: 'Bienvenue chez {nom}',
    accueilSousTitre: 'Parcourez nos produits et ajoutez vos envies au panier.',
    produitsDansRayon: 'Produits : {nombre}',
    voirTout: 'Voir tout',
    voirToutRayon: 'Voir tous les produits : {nom}',
    resteADecouvrir: 'Encore {nombre} à découvrir',
    resultatsTitre: 'Résultats',
    // Produit
    enRupture: 'En rupture',
    dansLePanier: 'Dans le panier : {quantite}',
    ajouterAuPanier: 'Ajouter {nom} au panier',
    chargementProduit: 'Chargement du produit…',
    produitIntrouvable: 'Ce produit n’est plus disponible.',
    retourCatalogue: 'Retour au catalogue',
    voirPhoto: 'Photo {numero} sur {total}',
    produitEnRupture: 'Ce produit est en rupture : il ne peut pas être commandé pour le moment.',
    dejaDansLePanier: 'Déjà dans votre panier : {quantite}',
    envoiEnCours: 'Une commande est en cours d’envoi. Vous pourrez ajouter des produits ensuite.',
    ajouterAuPanierFiche: 'Ajouter au panier',
    // Quantite
    quantiteDe: 'Quantité de {nom}',
    diminuerQuantite: 'Diminuer la quantité de {nom}',
    augmenterQuantite: 'Augmenter la quantité de {nom}',
    // Panier
    voirPanier: 'Voir le panier',
    nombreArticles: ', articles : {nombre}',
    panierTitre: 'Votre panier',
    panierVide: 'Votre panier est vide.',
    retirer: 'Retirer',
    retirerProduit: 'Retirer {nom} du panier',
    commandeRefusee: 'Certains produits ne peuvent plus être commandés.',
    commandeRefuseeAide: 'Retirez-les de votre panier, puis envoyez à nouveau votre commande.',
    horsConnexionCommande:
      'Pas de connexion. Votre commande est gardée sur votre téléphone et partira dès que le réseau sera de retour.',
    nomOuTable: 'Votre nom ou numéro de table',
    nomOuTablePlaceholder: 'Ex. : Table 5',
    nomOuTableAide: 'Pour que votre commande soit retrouvée facilement.',
    // QR Boutique : pas de tables, on demande seulement le nom
    nomBoutique: 'Votre nom',
    nomBoutiquePlaceholder: 'Ex. : Awa',
    nomBoutiqueAide: 'Pour que votre commande soit retrouvée facilement.',
    remarque: 'Remarque (facultatif)',
    remarquePlaceholder: 'Ex. : sans oignons',
    total: 'Total',
    paiementSurPlace: 'Le paiement se fait sur place.',
    envoyerCommande: 'Envoyer la commande',
    envoiEnCoursBouton: 'Envoi en cours…',
    // Avis publics
    avisClients: 'Avis des clients',
    clientAnonyme: 'Un client',
    noteSurCinq: '{note} sur 5',
    nombreAvis: '{nombre} avis',
    // Etape "Que souhaitez-vous noter ?" (notes par produit dans le questionnaire)
    noter: {
      titre: 'Que souhaitez-vous noter ?',
      aide: 'Choisissez un produit commandé, puis donnez-lui vos étoiles. Vous pouvez passer cette étape.',
      chargement: 'Chargement de vos produits…',
      commande: 'Commandé',
      votreNote: 'Votre note : {note}/5',
      aucun: 'Aucun produit trouvé.',
      nonCommande: 'Vous ne pouvez noter que les produits que vous avez commandés.',
      maximum: 'Vous pouvez noter {nombre} produits au plus.',
      continuer: 'Continuer',
      passer: 'Passer',
    },
    // Mises en avant : carrousel et rubriques sous la barre de recherche
    carrousel: {
      titre: 'Produits mis en avant',
      diapositive: 'Produit {numero} sur {total}',
      allerA: 'Aller au produit {numero} sur {total}',
      position: 'Produit {numero} sur {total}',
    },
    rubriques: {
      titre: 'Rubriques',
      NOUVEAUTE: 'Nouveautés',
      COUP_DE_COEUR: 'Coups de cœur',
      A_DECOUVRIR: 'À découvrir',
    },
  },
  commandeEnvoyee: {
    titre: 'Commande envoyée',
    message: 'Merci ! Votre commande a bien été transmise.',
    numeroLibelle: 'Numéro de commande',
    paiementSurPlace: 'Paiement sur place',
    recapitulatif: 'Récapitulatif',
    commanderEncore: 'Commander autre chose',
    donnerAvis: 'Donner mon avis',
  },
}

export type TextesCommerce = typeof frCommerce