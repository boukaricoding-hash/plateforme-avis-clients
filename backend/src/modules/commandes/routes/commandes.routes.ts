import { Router } from "express";
import { exigerConnexion } from "../../../middleware/exiger-connexion";
import { exigerOrganisation } from "../../../middleware/exiger-organisation";
import { exigerRole } from "../../../middleware/exiger-role";
import {
  changerLeStatutDeLaCommande,
  listerLesCommandes,
  lireUneCommande,
} from "../controleurs/commandes.controleur";

export const routesCommandes = Router();

// Toutes les routes : connecte + une organisation associee au compte.
routesCommandes.use(exigerConnexion, exigerOrganisation);

// Le Gestionnaire ne voit que les commandes de ses sites (perimetre applique dans le service).
routesCommandes.get("/", exigerRole("RESPONSABLE", "GESTIONNAIRE"), listerLesCommandes);
routesCommandes.get("/:id", exigerRole("RESPONSABLE", "GESTIONNAIRE"), lireUneCommande);
routesCommandes.patch(
  "/:id/statut",
  exigerRole("RESPONSABLE", "GESTIONNAIRE"),
  changerLeStatutDeLaCommande,
);