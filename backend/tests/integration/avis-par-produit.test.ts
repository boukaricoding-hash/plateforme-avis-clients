import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { prisma } from "../../src/configuration/base-de-donnees";
import { empreinteJeton } from "../../src/modules/authentification/services/sessions";

// Test des notes par produit (jour 24) : jeton de commande, produits commandes, commande annulee ou trop
// ancienne, moyenne du catalogue et commentaires publies. Il cree ses propres organisations et les supprime a la fin.

const suffixe = randomBytes(4).toString("hex");
const NAVIGATEUR = "Test-Telephone-Avis-Produit";
const MS_JOUR = 24 * 60 * 60 * 1000;
const MESSAGE_COMMANDE_INTROUVABLE = "Commande introuvable ou trop ancienne.";

let app: Express;
const organisationIds: string[] = [];
let dernierNumero = 0;

type OrganisationDeTest = { organisationId: string; siteId: string; categorieId: string };
type ErreurRecue = { champ: string; message: string };

let org: OrganisationDeTest;
let autreOrg: OrganisationDeTest;
let codePoint: string;
let versionId: string;
let idEtoiles: string;
let idNps: string;

let poulet: string;
let jus: string;
let gateau: string;
let produitMoyenne: string;
let produitSansNote: string;
let produitCommentaires: string;
let produitMasque: string;
let produitAutreOrg: string;

async function creerOrganisation(lettre: "A" | "B"): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-AVIS-PRODUIT-" + lettre + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
    },
    select: { id: true },
  });
  organisationIds.push(organisation.id);

  const site = await prisma.site.create({
    data: { organisation_id: organisation.id, nom: "Site avis produit " + lettre },
    select: { id: true },
  });
  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: organisation.id, nom: "Plats " + lettre },
    select: { id: true },
  });
  return { organisationId: organisation.id, siteId: site.id, categorieId: categorie.id };
}

async function creerProduit(
  organisation: OrganisationDeTest,
  nom: string,
  autres: { actif?: boolean } = {},
): Promise<string> {
  const produit = await prisma.produit.create({
    data: {
      organisation_id: organisation.organisationId,
      categorie_id: organisation.categorieId,
      nom,
      prix: 1000,
      ...autres,
    },
    select: { id: true },
  });
  return produit.id;
}

// Une commande de test avec son jeton de suivi (43 caracteres, seule l'empreinte va en base).
async function creerCommande(
  organisation: OrganisationDeTest,
  produitIds: string[],
  options: { statut?: "NOUVELLE" | "ANNULEE"; ageJours?: number } = {},
): Promise<{ id: string; jeton: string }> {
  const jeton = randomBytes(32).toString("base64url");
  dernierNumero += 1;
  const commande = await prisma.commande.create({
    data: {
      organisation_id: organisation.organisationId,
      site_id: organisation.siteId,
      numero: dernierNumero,
      statut: options.statut ?? "NOUVELLE",
      total: produitIds.length * 1000,
      jeton_suivi_hash: empreinteJeton(jeton),
      cree_le: new Date(Date.now() - (options.ageJours ?? 0) * MS_JOUR),
      lignes: {
        create: produitIds.map((produitId) => ({
          organisation_id: organisation.organisationId,
          produit_id: produitId,
          nom_produit: "Produit de test",
          prix_unitaire: 1000,
          quantite: 1,
        })),
      },
    },
    select: { id: true },
  });
  return { id: commande.id, jeton };
}

function corpsAvis(autres: Record<string, unknown> = {}) {
  return {
    version_id: versionId,
    langue: "fr",
    reponses: [
      { question_id: idEtoiles, valeur: 5 },
      { question_id: idNps, valeur: 10 },
    ],
    ...autres,
  };
}

// Envoi sans cookie : chaque appel ressemble a un nouvel appareil.
function envoyerAvis(corps: object) {
  return request(app)
    .post("/api/v1/public/q/" + codePoint + "/avis")
    .set("User-Agent", NAVIGATEUR)
    .send(corps);
}

function lireCatalogue() {
  return request(app).get("/api/v1/public/q/" + codePoint + "/catalogue");
}

function lireAvisProduit(produitId: string) {
  return request(app).get("/api/v1/public/q/" + codePoint + "/catalogue/produits/" + produitId + "/avis");
}

async function compter(): Promise<{ avis: number; notes: number }> {
  const where = { organisation_id: org.organisationId };
  return {
    avis: await prisma.avis.count({ where }),
    notes: await prisma.avisProduit.count({ where }),
  };
}

// Envoie un avis qui doit etre refuse (400) et verifie que rien n'a ete enregistre, pas meme l'avis.
async function envoyerEtVerifierRefus(corps: object): Promise<ErreurRecue[]> {
  const avant = await compter();
  const reponse = await envoyerAvis(corps).expect(400);
  expect(reponse.body.code).toBe("AVIS_INVALIDE");
  expect(await compter()).toEqual(avant);
  return reponse.body.details as ErreurRecue[];
}

// Cree une commande avec ce produit, envoie un avis qui note le produit et renvoie l'identifiant de l'avis.
async function donnerAvisProduit(
  produitId: string,
  note: number,
  autres: Record<string, unknown> = {},
): Promise<string> {
  const commande = await creerCommande(org, [produitId]);
  const reponse = await envoyerAvis(
    corpsAvis({ produits: [{ produit_id: produitId, note }], jeton_commande: commande.jeton, ...autres }),
  ).expect(201);
  return reponse.body.id as string;
}

beforeAll(async () => {
  // Reglages de test, poses AVANT de charger l'application.
  process.env["SEL_EMPREINTE"] ??= "sel-de-test-" + suffixe + "-0123456789";
  process.env["ANTI_DOUBLON_SEUIL_RESEAU"] = "100";
  process.env["LIMITE_AVIS_PAR_MINUTE"] = "100";
  process.env["LIMITE_CATALOGUE_PAR_MINUTE"] = "100";
  ({ app } = await import("../../src/app"));

  org = await creerOrganisation("A");
  autreOrg = await creerOrganisation("B");

  const questionnaire = await prisma.questionnaire.create({
    data: {
      organisation_id: org.organisationId,
      titre: { fr: "Questionnaire test avis produit" },
      statut: "ACTIF",
      versions: {
        create: {
          numero: 1,
          publie_le: new Date(),
          questions: {
            create: [
              { ordre: 1, type: "ETOILES", libelle: { fr: "Note ?" }, echelle_min: 1, echelle_max: 5 },
              { ordre: 2, type: "NPS", libelle: { fr: "Recommanderiez-vous ?" }, echelle_min: 0, echelle_max: 10 },
            ],
          },
        },
      },
    },
    select: {
      id: true,
      versions: {
        select: {
          id: true,
          questions: { orderBy: { ordre: "asc" }, select: { id: true } },
        },
      },
    },
  });
  const version = questionnaire.versions[0];
  const etoiles = version?.questions[0];
  const nps = version?.questions[1];
  if (!version || !etoiles || !nps) {
    throw new Error("Questionnaire de test incomplet.");
  }
  versionId = version.id;
  idEtoiles = etoiles.id;
  idNps = nps.id;

  codePoint = randomBytes(9).toString("base64url");
  await prisma.pointContact.create({
    data: {
      organisation_id: org.organisationId,
      site_id: org.siteId,
      questionnaire_id: questionnaire.id,
      nom: "Table avis produit",
      code_public: codePoint,
    },
  });

  poulet = await creerProduit(org, "Poulet braise");
  jus = await creerProduit(org, "Jus de bissap");
  gateau = await creerProduit(org, "Gateau jamais commande");
  produitMoyenne = await creerProduit(org, "Produit pour la moyenne");
  produitSansNote = await creerProduit(org, "Produit sans note");
  produitCommentaires = await creerProduit(org, "Produit pour les commentaires");
  produitMasque = await creerProduit(org, "Produit masque", { actif: false });
  produitAutreOrg = await creerProduit(autreOrg, "Produit d'une autre organisation");
}, 30000);

afterAll(async () => {
  const where = { organisation_id: { in: organisationIds } };
  await prisma.notification.deleteMany({ where });
  await prisma.alerte.deleteMany({ where });
  await prisma.avisProduit.deleteMany({ where });
  await prisma.reponse.deleteMany({ where });
  await prisma.avis.deleteMany({ where });
  await prisma.agregatQuotidien.deleteMany({ where });
  await prisma.commandeLigne.deleteMany({ where });
  await prisma.commande.deleteMany({ where });
  await prisma.produit.deleteMany({ where });
  await prisma.categorieProduit.deleteMany({ where });
  await prisma.pointContact.deleteMany({ where });
  await prisma.question.deleteMany({
    where: { version: { questionnaire: { organisation_id: { in: organisationIds } } } },
  });
  await prisma.questionnaireVersion.deleteMany({
    where: { questionnaire: { organisation_id: { in: organisationIds } } },
  });
  await prisma.questionnaire.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
}, 30000);

describe("notes par produit : avis refuses", () => {
  it("refuse un jeton de commande inconnu", async () => {
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({
        produits: [{ produit_id: poulet, note: 4 }],
        jeton_commande: randomBytes(32).toString("base64url"),
      }),
    );
    expect(erreurs).toEqual([{ champ: "jeton_commande", message: MESSAGE_COMMANDE_INTROUVABLE }]);
  });

  it("refuse des produits sans jeton de commande", async () => {
    const erreurs = await envoyerEtVerifierRefus(corpsAvis({ produits: [{ produit_id: poulet, note: 4 }] }));
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["jeton_commande"]);
  });

  it("refuse un jeton qui n'a pas la bonne forme", async () => {
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits: [{ produit_id: poulet, note: 4 }], jeton_commande: "trop-court" }),
    );
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["jeton_commande"]);
  });

  it("refuse plus de 5 produits notes", async () => {
    const produits = Array.from({ length: 6 }, () => ({ produit_id: randomUUID(), note: 3 }));
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits, jeton_commande: randomBytes(32).toString("base64url") }),
    );
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["produits"]);
  });

  it("refuse le jeton d'une commande d'une autre organisation, avec le meme message", async () => {
    const commandeAilleurs = await creerCommande(autreOrg, [produitAutreOrg]);
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits: [{ produit_id: poulet, note: 4 }], jeton_commande: commandeAilleurs.jeton }),
    );
    expect(erreurs).toEqual([{ champ: "jeton_commande", message: MESSAGE_COMMANDE_INTROUVABLE }]);
  });

  it("refuse une commande annulee", async () => {
    const commande = await creerCommande(org, [poulet], { statut: "ANNULEE" });
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits: [{ produit_id: poulet, note: 4 }], jeton_commande: commande.jeton }),
    );
    expect(erreurs).toEqual([{ champ: "jeton_commande", message: MESSAGE_COMMANDE_INTROUVABLE }]);
  });

  it("refuse une commande de plus de 7 jours", async () => {
    const commande = await creerCommande(org, [poulet], { ageJours: 8 });
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits: [{ produit_id: poulet, note: 4 }], jeton_commande: commande.jeton }),
    );
    expect(erreurs).toEqual([{ champ: "jeton_commande", message: MESSAGE_COMMANDE_INTROUVABLE }]);
  });

  it("refuse un produit qui ne figure pas dans la commande", async () => {
    const commande = await creerCommande(org, [poulet]);
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({ produits: [{ produit_id: gateau, note: 5 }], jeton_commande: commande.jeton }),
    );
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["produits." + gateau]);
  });

  it("refuse tout l'avis si un seul produit n'a pas ete commande", async () => {
    const commande = await creerCommande(org, [poulet]);
    const erreurs = await envoyerEtVerifierRefus(
      corpsAvis({
        produits: [
          { produit_id: poulet, note: 5 },
          { produit_id: gateau, note: 5 },
        ],
        jeton_commande: commande.jeton,
      }),
    );
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["produits." + gateau]);
  });

  it("refuse de noter deux fois le meme produit pour la meme commande", async () => {
    const commande = await creerCommande(org, [poulet]);
    const corps = corpsAvis({ produits: [{ produit_id: poulet, note: 5 }], jeton_commande: commande.jeton });
    await envoyerAvis(corps).expect(201);

    const erreurs = await envoyerEtVerifierRefus(corps);
    expect(erreurs.map((erreur) => erreur.champ)).toEqual(["produits." + poulet]);
    expect(await prisma.avisProduit.count({ where: { commande_id: commande.id } })).toBe(1);
  });
});

describe("notes par produit : avis enregistres", () => {
  it("enregistre une note par produit de la commande sans toucher a la note globale (201)", async () => {
    const commande = await creerCommande(org, [poulet, jus]);
    const reponse = await envoyerAvis(
      corpsAvis({
        produits: [
          { produit_id: poulet, note: 2 },
          { produit_id: jus, note: 1 },
        ],
        jeton_commande: commande.jeton,
      }),
    ).expect(201);

    const notes = await prisma.avisProduit.findMany({
      where: { commande_id: commande.id },
      select: { produit_id: true, note: true, organisation_id: true, avis_id: true },
    });
    expect(notes).toHaveLength(2);
    const parProduit: Record<string, number> = {};
    for (const ligne of notes) {
      parProduit[ligne.produit_id] = ligne.note;
      expect(ligne.organisation_id).toBe(org.organisationId);
      expect(ligne.avis_id).toBe(reponse.body.id);
    }
    expect(parProduit).toEqual({ [poulet]: 2, [jus]: 1 });

    // La note globale (CSAT) vient des questions, jamais des notes par produit.
    const avis = await prisma.avis.findUniqueOrThrow({
      where: { id: reponse.body.id as string },
      select: { note_globale: true, nps: true },
    });
    expect(avis.note_globale).toBe(5);
    expect(avis.nps).toBe(10);
  });

  it("accepte une commande de 6 jours", async () => {
    const commande = await creerCommande(org, [jus], { ageJours: 6 });
    await envoyerAvis(
      corpsAvis({ produits: [{ produit_id: jus, note: 4 }], jeton_commande: commande.jeton }),
    ).expect(201);
    expect(await prisma.avisProduit.count({ where: { commande_id: commande.id } })).toBe(1);
  });

  it("garde un avis sans produits comme avant, sans jeton (201)", async () => {
    const avant = await compter();
    await envoyerAvis(corpsAvis()).expect(201);
    expect(await compter()).toEqual({ avis: avant.avis + 1, notes: avant.notes });
  });
});

describe("notes par produit : catalogue public", () => {
  it("donne la note moyenne et le nombre d'avis, et ignore un avis supprime", async () => {
    await donnerAvisProduit(produitMoyenne, 5);
    const secondAvis = await donnerAvisProduit(produitMoyenne, 4);

    const catalogue = await lireCatalogue().expect(200);
    const produits = catalogue.body.produits as { id: string; note_moyenne: number | null; nb_avis: number }[];
    const moyenne = produits.find((produit) => produit.id === produitMoyenne);
    const sansNote = produits.find((produit) => produit.id === produitSansNote);
    expect(moyenne).toMatchObject({ note_moyenne: 4.5, nb_avis: 2 });
    // Un produit sans note n'a pas un faux 0 : la note est vide.
    expect(sansNote).toMatchObject({ note_moyenne: null, nb_avis: 0 });

    const fiche = await lireAvisProduit(produitMoyenne).expect(200);
    expect(fiche.body).toMatchObject({ note_moyenne: 4.5, nb_avis: 2 });

    await prisma.avis.update({ where: { id: secondAvis }, data: { supprime_le: new Date() } });
    const apres = await lireAvisProduit(produitMoyenne).expect(200);
    expect(apres.body).toMatchObject({ note_moyenne: 5, nb_avis: 1 });
  });
});

describe("notes par produit : fiche et commentaires", () => {
  it("montre seulement le commentaire consenti ET publie, avec la note du produit et sans coordonnees", async () => {
    // Avis A : consentement + publie par le commercant -> visible. Note du produit 3, note globale 5.
    const avisPublie = await donnerAvisProduit(produitCommentaires, 3, {
      commentaire: "Excellent plat, bien chaud.",
      consentement_publication: true,
      prenom_affiche: "Awa",
      consentement: true,
      contact_nom: "Nom Secret",
      contact_tel: "+228 90 00 00 00",
      contact_email: "secret@exemple.test",
    });
    await prisma.avis.update({ where: { id: avisPublie }, data: { publie_le: new Date() } });

    // Avis B : consentement mais jamais publie -> invisible.
    await donnerAvisProduit(produitCommentaires, 4, {
      commentaire: "Commentaire en attente de publication.",
      consentement_publication: true,
      prenom_affiche: "Kofi",
    });

    // Avis C : publie mais sans consentement du client -> invisible.
    const avisSansConsentement = await donnerAvisProduit(produitCommentaires, 5, {
      commentaire: "Commentaire sans consentement.",
    });
    await prisma.avis.update({ where: { id: avisSansConsentement }, data: { publie_le: new Date() } });

    const reponse = await lireAvisProduit(produitCommentaires).expect(200);
    expect(reponse.headers["cache-control"]).toContain("no-store");

    // Les trois notes comptent dans la moyenne, mais un seul commentaire est montre.
    expect(reponse.body).toMatchObject({ note_moyenne: 4, nb_avis: 3 });
    expect(reponse.body.commentaires).toHaveLength(1);
    expect(reponse.body.commentaires[0]).toMatchObject({
      id: avisPublie,
      note: 3,
      commentaire: "Excellent plat, bien chaud.",
      prenom: "Awa",
    });
    expect(Object.keys(reponse.body.commentaires[0]).sort()).toEqual([
      "commentaire",
      "id",
      "note",
      "prenom",
      "publie_le",
    ]);

    const texte = JSON.stringify(reponse.body);
    for (const secret of ["Nom Secret", "+228 90 00 00 00", "secret@exemple.test", "en attente", "sans consentement"]) {
      expect(texte).not.toContain(secret);
    }
  });

  it("repond 404 pour un produit inconnu, masque ou d'une autre organisation", async () => {
    await lireAvisProduit(randomUUID()).expect(404);
    await lireAvisProduit(produitMasque).expect(404);
    await lireAvisProduit(produitAutreOrg).expect(404);
  });
});