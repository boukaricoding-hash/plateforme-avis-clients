import "dotenv/config";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../../src/app";
import { prisma } from "../../src/configuration/base-de-donnees";

// Mises en avant des produits : choix par le Responsable, liste "mises_en_avant" et filtre par
// rubrique du catalogue public. Le test cree ses propres organisations et les supprime a la fin.

const suffixe = randomBytes(4).toString("hex");
const MOT_DE_PASSE = "Test-Mises-En-Avant-2026";
const BASE = "/api/v1/catalogue";

const organisationIds: string[] = [];
let responsable: ReturnType<typeof request.agent>;
let responsableId: string;
let codePublic: string;
let produitSimpleId: string;

type OrganisationDeTest = { organisationId: string; categorieId: string };

async function creerOrganisation(lettre: "A" | "B"): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-MISES-EN-AVANT-" + lettre + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
    },
    select: { id: true },
  });
  organisationIds.push(organisation.id);

  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: organisation.id, nom: "Plats " + lettre },
    select: { id: true },
  });
  return { organisationId: organisation.id, categorieId: categorie.id };
}

async function creerProduit(
  organisation: OrganisationDeTest,
  nom: string,
  autres: { actif?: boolean; mise_en_avant?: "NOUVEAUTE" | "COUP_DE_COEUR" } = {},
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

function lireCatalogue(parametres = "") {
  return request(app).get("/api/v1/public/q/" + codePublic + "/catalogue" + parametres);
}

function noms(produits: { nom: string }[]): string[] {
  return produits.map((produit) => produit.nom);
}

beforeAll(async () => {
  const org = await creerOrganisation("A");
  const autreOrg = await creerOrganisation("B");

  const site = await prisma.site.create({
    data: { organisation_id: org.organisationId, nom: "Site mises en avant" },
    select: { id: true },
  });
  codePublic = randomBytes(9).toString("base64url");
  await prisma.pointContact.create({
    data: {
      organisation_id: org.organisationId,
      site_id: site.id,
      nom: "Table 1",
      code_public: codePublic,
    },
  });

  await creerProduit(org, "Burger nouveau", { mise_en_avant: "NOUVEAUTE" });
  await creerProduit(org, "Tarte maison", { mise_en_avant: "COUP_DE_COEUR" });
  produitSimpleId = await creerProduit(org, "Riz simple");
  await creerProduit(org, "Plat cache", { mise_en_avant: "NOUVEAUTE", actif: false });
  await creerProduit(autreOrg, "Plat d'ailleurs", { mise_en_avant: "NOUVEAUTE" });

  const email = "responsable-" + suffixe + "@test-mises-en-avant.local";
  const utilisateur = await prisma.utilisateur.create({
    data: {
      organisation_id: org.organisationId,
      email,
      mot_de_passe_hash: await hash(MOT_DE_PASSE, 4),
      nom: "Responsable",
      role: "RESPONSABLE",
    },
    select: { id: true },
  });
  responsableId = utilisateur.id;

  // L'agent garde le cookie de session entre les requetes.
  responsable = request.agent(app);
  await responsable
    .post("/api/v1/auth/login")
    .send({ email, mot_de_passe: MOT_DE_PASSE, se_souvenir: false })
    .expect(200);
}, 30000);

afterAll(async () => {
  const where = { organisation_id: { in: organisationIds } };
  await prisma.produit.deleteMany({ where });
  await prisma.categorieProduit.deleteMany({ where });
  await prisma.pointContact.deleteMany({ where });
  await prisma.auditLog.deleteMany({ where: { OR: [where, { utilisateur_id: responsableId }] } });
  await prisma.session.deleteMany({ where: { utilisateur_id: responsableId } });
  await prisma.utilisateur.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
}, 30000);

describe("mises en avant : catalogue public", () => {
  it("liste seulement les produits visibles mis en avant de l'organisation", async () => {
    const reponse = await lireCatalogue().expect(200);

    expect(noms(reponse.body.mises_en_avant)).toEqual(["Burger nouveau", "Tarte maison"]);
    expect(reponse.body.mises_en_avant[0].mise_en_avant).toBe("NOUVEAUTE");
    expect(reponse.body.produits).toHaveLength(3);
  });

  it("filtre la liste par rubrique sans changer le carrousel", async () => {
    const reponse = await lireCatalogue("?mise_en_avant=COUP_DE_COEUR").expect(200);

    expect(noms(reponse.body.produits)).toEqual(["Tarte maison"]);
    expect(reponse.body.pagination.total).toBe(1);
    expect(reponse.body.mises_en_avant).toHaveLength(2);
  });

  it("refuse une rubrique inconnue (400)", async () => {
    await lireCatalogue("?mise_en_avant=VEDETTE").expect(400);
  });
});

describe("mises en avant : choix du Responsable", () => {
  it("ajoute puis retire la mise en avant d'un produit", async () => {
    const adresse = BASE + "/produits/" + produitSimpleId;

    const ajout = await responsable.patch(adresse).send({ mise_en_avant: "A_DECOUVRIR" }).expect(200);
    expect(ajout.body.produit.mise_en_avant).toBe("A_DECOUVRIR");
    const apresAjout = await lireCatalogue().expect(200);
    expect(noms(apresAjout.body.mises_en_avant)).toContain("Riz simple");

    const retrait = await responsable.patch(adresse).send({ mise_en_avant: null }).expect(200);
    expect(retrait.body.produit.mise_en_avant).toBeNull();
    const apresRetrait = await lireCatalogue().expect(200);
    expect(noms(apresRetrait.body.mises_en_avant)).not.toContain("Riz simple");
  });

  it("refuse une rubrique inconnue sur un produit (400)", async () => {
    await responsable
      .patch(BASE + "/produits/" + produitSimpleId)
      .send({ mise_en_avant: "VEDETTE" })
      .expect(400);
  });
});