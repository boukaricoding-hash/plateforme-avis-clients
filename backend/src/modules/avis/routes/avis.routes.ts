import { Router } from "express";
import { exigerConnexion } from "../../../middleware/exiger-connexion";
import { exigerOrganisation } from "../../../middleware/exiger-organisation";
import { exigerRole } from "../../../middleware/exiger-role";
import { listerLesAvis, lireUnAvis } from "../controleurs/avis.controleur";
import { changerLaPublication } from "../controleurs/publication.controleur";
import { ajouterUneNote, changerLeStatut } from "../controleurs/suivi.controleur";

export const routesAvis = Router();

// Toutes les routes : connecte + une organisation associee au compte.
routesAvis.use(exigerConnexion, exigerOrganisation);

routesAvis.get("/", exigerRole("RESPONSABLE", "GESTIONNAIRE"), listerLesAvis);
routesAvis.get("/:id", exigerRole("RESPONSABLE", "GESTIONNAIRE"), lireUnAvis);
routesAvis.patch("/:id/statut", exigerRole("RESPONSABLE", "GESTIONNAIRE"), changerLeStatut);
routesAvis.post("/:id/notes", exigerRole("RESPONSABLE", "GESTIONNAIRE"), ajouterUneNote);

// Publication d'un commentaire sur la page publique : decision reservee au responsable.
routesAvis.patch("/:id/publication", exigerRole("RESPONSABLE"), changerLaPublication);