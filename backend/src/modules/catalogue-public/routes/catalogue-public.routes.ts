import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  lireLeCataloguePublic,
  lireUnAvisProduitPublic,
  lireUnProduitPublic,
} from "../controleurs/catalogue-public.controleur";

export const routesCataloguePublic = Router();

// Anti-robot : nombre de lectures du catalogue par minute et par adresse IP.
// La limite est large : la recherche se relance a chaque saisie et plusieurs clients
// peuvent partager le meme Wi-Fi. La valeur est lue a chaque requete (utile pour les tests).
function limiteCatalogueParMinute(): number {
  const valeur = Number(process.env["LIMITE_CATALOGUE_PAR_MINUTE"]);
  return Number.isInteger(valeur) && valeur >= 1 ? valeur : 120;
}

const limiteCatalogue = rateLimit({
  windowMs: 60 * 1000,
  limit: () => limiteCatalogueParMinute(),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      code: "TROP_DE_REQUETES",
      message: "Trop de tentatives. Reessayez dans une minute.",
      details: null,
    });
  },
});

// Routes publiques : aucune connexion demandee.
routesCataloguePublic.get("/q/:code/catalogue", limiteCatalogue, lireLeCataloguePublic);
routesCataloguePublic.get(
  "/q/:code/catalogue/produits/:id",
  limiteCatalogue,
  lireUnProduitPublic,
);
routesCataloguePublic.get(
  "/q/:code/catalogue/produits/:id/avis",
  limiteCatalogue,
  lireUnAvisProduitPublic,
);