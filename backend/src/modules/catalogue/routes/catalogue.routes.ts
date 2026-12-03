import { Router } from "express";
import { exigerConnexion } from "../../../middleware/exiger-connexion";
import { exigerOrganisation } from "../../../middleware/exiger-organisation";
import { exigerRole } from "../../../middleware/exiger-role";
import {
  creerUneCategorie,
  listerLesCategories,
  modifierUneCategorie,
  supprimerUneCategorie,
} from "../controleurs/categories.controleur";
import {
  creerUnProduit,
  lireUnProduit,
  listerLesProduits,
  modifierUnProduit,
  supprimerUnProduit,
} from "../controleurs/produits.controleur";
import {
  envoyerImageProduit,
  ordonnerImagesProduit,
  retirerImageProduit,
} from "../controleurs/images.controleur";

export const routesCatalogue = Router();

// Toutes les routes : connecte + une organisation associee au compte.
routesCatalogue.use(exigerConnexion, exigerOrganisation);

// Categories : le Gestionnaire peut seulement lister, le Responsable fait tout.
routesCatalogue.get("/categories", exigerRole("RESPONSABLE", "GESTIONNAIRE"), listerLesCategories);
routesCatalogue.post("/categories", exigerRole("RESPONSABLE"), creerUneCategorie);
routesCatalogue.patch("/categories/:id", exigerRole("RESPONSABLE"), modifierUneCategorie);
routesCatalogue.delete("/categories/:id", exigerRole("RESPONSABLE"), supprimerUneCategorie);

// Produits : meme regle (lecture pour les deux roles, ecriture pour le Responsable).
routesCatalogue.get("/produits", exigerRole("RESPONSABLE", "GESTIONNAIRE"), listerLesProduits);
routesCatalogue.get("/produits/:id", exigerRole("RESPONSABLE", "GESTIONNAIRE"), lireUnProduit);
routesCatalogue.post("/produits", exigerRole("RESPONSABLE"), creerUnProduit);
routesCatalogue.patch("/produits/:id", exigerRole("RESPONSABLE"), modifierUnProduit);
routesCatalogue.delete("/produits/:id", exigerRole("RESPONSABLE"), supprimerUnProduit);

// Images des produits : Responsable seulement.
// La route "ordre" est declaree avant les routes avec un identifiant d'image.
routesCatalogue.put("/produits/:id/images/ordre", exigerRole("RESPONSABLE"), ordonnerImagesProduit);
routesCatalogue.post("/produits/:id/images", exigerRole("RESPONSABLE"), envoyerImageProduit);
routesCatalogue.delete("/produits/:id/images/:image_id", exigerRole("RESPONSABLE"), retirerImageProduit);