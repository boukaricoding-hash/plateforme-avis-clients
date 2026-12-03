// Catalogue de demonstration du Restaurant Demo : 4 categories, 12 produits.
// Ce fichier ne contient que des donnees : il est lu par prisma/seed.ts.
// Les prix sont en FCFA, en nombres entiers, sans decimales.
// L'ordre des categories et des produits est celui de ces listes.
// Les photos ne sont pas ici : elles s'ajoutent par l'API des images.

export type ProduitDemo = {
  nom: string;
  description: string;
  prix: number;
  // false = produit en rupture (le serveur refuse de le commander)
  disponible: boolean;
};

export type CategorieDemo = {
  nom: string;
  produits: ProduitDemo[];
};

export const CATALOGUE_DEMO: CategorieDemo[] = [
  {
    nom: "Plats",
    produits: [
      {
        nom: "Riz au gras",
        description: "Riz cuit dans une sauce tomate relevée, servi avec du poulet et de la salade.",
        prix: 2500,
        disponible: true,
      },
      {
        nom: "Fufu sauce arachide",
        description: "Fufu de igname pilé, sauce d'arachide onctueuse et viande de bœuf.",
        prix: 3000,
        disponible: true,
      },
      {
        nom: "Attiéké poisson",
        description: "Semoule de manioc, poisson frit, oignons et piment frais.",
        prix: 3500,
        disponible: true,
      },
    ],
  },
  {
    nom: "Grillades",
    produits: [
      {
        nom: "Poulet braisé et alloco",
        description: "Demi-poulet mariné et braisé au feu de bois, avec des bananes plantain frites.",
        prix: 4000,
        disponible: true,
      },
      {
        nom: "Poisson braisé",
        description: "Tilapia entier braisé, accompagné de sauce pimentée et d'oignons.",
        prix: 4500,
        disponible: true,
      },
      {
        nom: "Brochettes de bœuf",
        description: "Quatre brochettes de bœuf grillées, épices du pays et oignons.",
        prix: 2000,
        disponible: true,
      },
    ],
  },
  {
    nom: "Boissons",
    produits: [
      {
        nom: "Jus de bissap",
        description: "Jus frais de fleurs d'hibiscus, légèrement sucré.",
        prix: 500,
        disponible: true,
      },
      {
        nom: "Jus de gingembre",
        description: "Jus de gingembre frais, bien relevé, servi glacé.",
        prix: 500,
        disponible: true,
      },
      {
        nom: "Eau minérale 50 cl",
        description: "Bouteille d'eau minérale fraîche.",
        prix: 400,
        disponible: true,
      },
    ],
  },
  {
    nom: "Desserts",
    produits: [
      {
        nom: "Beignets sucrés",
        description: "Cinq beignets dorés, saupoudrés de sucre.",
        prix: 500,
        disponible: true,
      },
      {
        nom: "Salade de fruits frais",
        description: "Ananas, mangue, papaye et banane de saison.",
        prix: 1500,
        disponible: true,
      },
      {
        nom: "Glace vanille ou chocolat",
        description: "Deux boules de glace au choix.",
        prix: 1000,
        // en rupture : sert a tester le refus d'une commande sur un produit indisponible
        disponible: false,
      },
    ],
  },
];