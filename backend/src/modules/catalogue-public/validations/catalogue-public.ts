import { z } from "zod";
import { schemaCodePublic } from "../../avis-public/validations/code-public";
import { MISES_EN_AVANT } from "../../catalogue/validations/catalogue";

// Validations du catalogue public (client, sans connexion) : recherche, liste et fiche d'un produit.
// Le code du QR code identifie l'organisation et le point de contact : rien d'autre n'est lu dans l'adresse.

// Fiche d'un produit : /public/q/:code/catalogue/produits/:id
export const schemaProduitPublic = schemaCodePublic.extend({
  id: z.uuid("Identifiant de produit invalide."),
});

// Recherche, filtres par categorie et par rubrique, pagination :
// ?q=...&categorie_id=...&mise_en_avant=NOUVEAUTE&page=1&limite=20
// Un parametre inconnu est ignore (lecture seule) ; une valeur invalide est refusee.
export const schemaRechercheCatalogue = z.object({
  // Texte cherche dans le nom et la description. Vide ou absent = pas de recherche.
  q: z
    .string({ error: "La recherche doit être un texte." })
    .trim()
    .max(100, "La recherche ne doit pas dépasser 100 caractères.")
    .optional(),
  categorie_id: z.uuid("Identifiant de catégorie invalide.").optional(),
  // Rubrique de mise en avant : seuls les produits de cette rubrique sont listes.
  mise_en_avant: z
    .enum(MISES_EN_AVANT, { error: "La rubrique de mise en avant est inconnue." })
    .optional(),
  page: z.coerce
    .number({ error: "La page doit être un nombre." })
    .int("La page doit être un nombre entier.")
    .min(1, "La page doit être au moins 1.")
    .max(10_000, "La page est trop grande.")
    .default(1),
  limite: z.coerce
    .number({ error: "La limite doit être un nombre." })
    .int("La limite doit être un nombre entier.")
    .min(1, "La limite doit être au moins 1.")
    .max(50, "La limite ne doit pas dépasser 50.")
    .default(20),
});

export type DonneesRechercheCatalogue = z.infer<typeof schemaRechercheCatalogue>;