import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { creerUneCommandePublique } from "../controleurs/commandes-public.controleur";

export const routesCommandesPublic = Router();

// Anti-robot : nombre de commandes envoyees par minute et par adresse IP.
// La limite est large : plusieurs clients d'un meme restaurant ou d'une meme boutique
// partagent souvent le meme Wi-Fi. La valeur est lue a chaque requete (utile pour les tests).
function limiteCommandesParMinute(): number {
  const valeur = Number(process.env["LIMITE_COMMANDES_PAR_MINUTE"]);
  return Number.isInteger(valeur) && valeur >= 1 ? valeur : 20;
}

const limiteEnvoiCommande = rateLimit({
  windowMs: 60 * 1000,
  limit: () => limiteCommandesParMinute(),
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

// Route publique : aucune connexion demandee.
routesCommandesPublic.post("/q/:code/commandes", limiteEnvoiCommande, creerUneCommandePublique);