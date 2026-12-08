import { z } from "zod";

// Validations du catalogue (responsable) : categories, produits, ordre des images.
// L'organisation vient toujours de la session : tout champ en trop est refuse (strictObject).

export const schemaIdCategorie = z.object({
  id: z.uuid("Identifiant de catégorie invalide."),
});

export const schemaIdProduit = z.object({
  id: z.uuid("Identifiant de produit invalide."),
});

// Adresse d'une image : /produits/:id/images/:image_id
export const schemaIdImage = z.object({
  id: z.uuid("Identifiant de produit invalide."),
  image_id: z.uuid("Identifiant d'image invalide."),
});

// Filtre facultatif de la liste des produits : ?categorie_id=...
export const schemaFiltreProduits = z.object({
  categorie_id: z.uuid("Identifiant de catégorie invalide.").optional(),
});

const nomCategorie = z
  .string({ error: "Le nom doit être un texte." })
  .trim()
  .min(1, "Le nom est obligatoire.")
  .max(60, "Le nom ne doit pas dépasser 60 caractères.");

const nomProduit = z
  .string({ error: "Le nom doit être un texte." })
  .trim()
  .min(1, "Le nom est obligatoire.")
  .max(120, "Le nom ne doit pas dépasser 120 caractères.");

const description = z
  .string({ error: "La description doit être un texte." })
  .trim()
  .max(1000, "La description ne doit pas dépasser 1000 caractères.");

// Prix en FCFA : nombre entier, sans decimales.
const prix = z
  .number({ error: "Le prix doit être un nombre." })
  .int("Le prix doit être un nombre entier, en FCFA.")
  .min(1, "Le prix doit être supérieur à 0.")
  .max(10_000_000, "Le prix ne doit pas dépasser 10 000 000 FCFA.");

const ordre = z
  .number({ error: "L'ordre doit être un nombre." })
  .int("L'ordre doit être un nombre entier.")
  .min(0, "L'ordre ne peut pas être négatif.")
  .max(10_000, "L'ordre ne doit pas dépasser 10 000.");

const actif = z.boolean({ error: "Le champ actif doit être vrai ou faux." });
const enRupture = z.boolean({ error: "Le champ en_rupture doit être vrai ou faux." });
const categorieId = z.uuid("Identifiant de catégorie invalide.");

// Rubriques de mise en avant : doivent rester identiques a l'enum MiseEnAvant du schema Prisma.
export const MISES_EN_AVANT = ["NOUVEAUTE", "COUP_DE_COEUR", "A_DECOUVRIR"] as const;
const miseEnAvant = z.enum(MISES_EN_AVANT, { error: "La rubrique de mise en avant est inconnue." });

// Sans ordre envoye, le service place l'element a la fin de la liste.
export const schemaCreationCategorie = z.strictObject({
  nom: nomCategorie,
  ordre: ordre.optional(),
  actif: actif.default(true),
});

export const schemaModificationCategorie = z
  .strictObject({
    nom: nomCategorie.optional(),
    ordre: ordre.optional(),
    actif: actif.optional(),
  })
  .refine((donnees) => Object.keys(donnees).length > 0, {
    message: "Aucune modification envoyée.",
  });

export const schemaCreationProduit = z.strictObject({
  categorie_id: categorieId,
  nom: nomProduit,
  description: description.optional(),
  prix,
  // actif false = produit cache du catalogue ; en_rupture true = visible mais non commandable
  actif: actif.default(true),
  en_rupture: enRupture.default(false),
  // sans valeur ou null = produit non mis en avant (un produit n'a qu'une rubrique)
  mise_en_avant: miseEnAvant.nullable().optional(),
  ordre: ordre.optional(),
});

export const schemaModificationProduit = z
  .strictObject({
    categorie_id: categorieId.optional(),
    nom: nomProduit.optional(),
    // null efface la description.
    description: description.nullable().optional(),
    prix: prix.optional(),
    // sert a activer, desactiver et marquer en rupture
    actif: actif.optional(),
    en_rupture: enRupture.optional(),
    // null retire la mise en avant.
    mise_en_avant: miseEnAvant.nullable().optional(),
    ordre: ordre.optional(),
  })
  .refine((donnees) => Object.keys(donnees).length > 0, {
    message: "Aucune modification envoyée.",
  });

// Nouvel ordre des images d'un produit : tous les identifiants, dans l'ordre voulu.
export const schemaOrdreImages = z.strictObject({
  images: z
    .array(z.uuid("Identifiant d'image invalide."))
    .min(1, "La liste des images est vide.")
    .max(20, "Trop d'images dans la liste.")
    .refine((ids) => new Set(ids).size === ids.length, "Une image est citée deux fois."),
});

export type DonneesCreationCategorie = z.infer<typeof schemaCreationCategorie>;
export type DonneesModificationCategorie = z.infer<typeof schemaModificationCategorie>;
export type DonneesCreationProduit = z.infer<typeof schemaCreationProduit>;
export type DonneesModificationProduit = z.infer<typeof schemaModificationProduit>;
export type DonneesOrdreImages = z.infer<typeof schemaOrdreImages>;