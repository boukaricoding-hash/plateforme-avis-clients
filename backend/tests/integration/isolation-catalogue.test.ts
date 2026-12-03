import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { hash } from "bcryptjs";
import { app } from "../../src/app";
import { prisma } from "../../src/configuration/base-de-donnees";

// Isolation entre organisations et droits par role pour les routes du catalogue :
// categories, produits et images. L'organisation A essaie de lire ou de modifier le catalogue
// de B : tout doit etre refuse. Le Gestionnaire peut seulement lire.

// Le dossier des images est lu au chargement de l'application : on le fixe avant les imports.
const dossierImages = vi.hoisted(() => {
  const dossier = "televersements/test-isolation-catalogue-" + Date.now().toString(36);
  process.env["IMAGES_PRODUITS_DOSSIER"] = dossier;
  return dossier;
});

const suffixe = randomBytes(4).toString("hex");
const MOT_DE_PASSE = "Test-Isolation-Catalogue-2026";
const BASE = "/api/v1/catalogue";

type Agent = ReturnType<typeof request.agent>;

type OrganisationDeTest = {
  organisationId: string;
  utilisateurIds: string[];
  categorieId: string;
  produitId: string;
  imageId: string;
  imageUrl: string;
  responsable: Agent;
  gestionnaire: Agent;
};

let imagePng: Buffer;
const organisationIds: string[] = [];
const utilisateurIds: string[] = [];

async function creerUtilisateurConnecte(
  organisationId: string,
  lettre: string,
  role: "RESPONSABLE" | "GESTIONNAIRE",
): Promise<{ id: string; agent: Agent }> {
  const email = role.toLowerCase() + "-" + lettre.toLowerCase() + "-" + suffixe + "@test-isolation-catalogue.local";
  const utilisateur = await prisma.utilisateur.create({
    data: {
      email,
      mot_de_passe_hash: await hash(MOT_DE_PASSE, 4),
      nom: role + " " + lettre,
      role,
      organisation_id: organisationId,
    },
    select: { id: true },
  });
  utilisateurIds.push(utilisateur.id);

  // Un "agent" garde le cookie de session entre les requetes.
  const agent = request.agent(app);
  await agent
    .post("/api/v1/auth/login")
    .send({ email, mot_de_passe: MOT_DE_PASSE, se_souvenir: false })
    .expect(200);
  return { id: utilisateur.id, agent };
}

// Le catalogue de depart est cree par l'API, comme le ferait le responsable.
async function creerOrganisationDeTest(lettre: "A" | "B"): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-ISOLATION-CATALOGUE-" + lettre + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
    },
    select: { id: true },
  });
  organisationIds.push(organisation.id);

  const responsable = await creerUtilisateurConnecte(organisation.id, lettre, "RESPONSABLE");
  const gestionnaire = await creerUtilisateurConnecte(organisation.id, lettre, "GESTIONNAIRE");

  const categorie = await responsable.agent
    .post(BASE + "/categories")
    .send({ nom: "Categorie " + lettre })
    .expect(201);
  const categorieId = categorie.body.categorie.id as string;

  const produit = await responsable.agent
    .post(BASE + "/produits")
    .send({ categorie_id: categorieId, nom: "Produit " + lettre, prix: 1500 })
    .expect(201);
  const produitId = produit.body.produit.id as string;

  const image = await responsable.agent
    .post(BASE + "/produits/" + produitId + "/images")
    .attach("image", imagePng, "photo.png")
    .expect(201);

  return {
    organisationId: organisation.id,
    utilisateurIds: [responsable.id, gestionnaire.id],
    categorieId,
    produitId,
    imageId: image.body.image.id as string,
    imageUrl: image.body.image.url as string,
    responsable: responsable.agent,
    gestionnaire: gestionnaire.agent,
  };
}

let orgA: OrganisationDeTest;
let orgB: OrganisationDeTest;

beforeAll(async () => {
  imagePng = await sharp({
    create: { width: 2000, height: 1000, channels: 3, background: { r: 200, g: 80, b: 40 } },
  })
    .png()
    .toBuffer();
  orgA = await creerOrganisationDeTest("A");
  orgB = await creerOrganisationDeTest("B");
}, 60000);

afterAll(async () => {
  const dansLesOrganisations = { organisation_id: { in: organisationIds } };
  await prisma.imageProduit.deleteMany({ where: dansLesOrganisations });
  await prisma.produit.deleteMany({ where: dansLesOrganisations });
  await prisma.categorieProduit.deleteMany({ where: dansLesOrganisations });
  await prisma.auditLog.deleteMany({
    where: { OR: [dansLesOrganisations, { utilisateur_id: { in: utilisateurIds } }] },
  });
  await prisma.session.deleteMany({ where: { utilisateur_id: { in: utilisateurIds } } });
  await prisma.utilisateur.deleteMany({ where: { id: { in: utilisateurIds } } });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
  await fs.rm(path.resolve(dossierImages), { recursive: true, force: true });
}, 30000);

// Photo en base du catalogue d'une organisation : sert a verifier que rien n'a change.
async function etatCatalogue(organisationId: string) {
  const where = { organisation_id: organisationId };
  return {
    categories: await prisma.categorieProduit.findMany({ where, orderBy: { id: "asc" } }),
    produits: await prisma.produit.findMany({ where, orderBy: { id: "asc" } }),
    images: await prisma.imageProduit.findMany({ where, orderBy: { id: "asc" } }),
  };
}

describe("isolation catalogue : acces sans connexion", () => {
  it("toutes les routes refusent un visiteur non connecte (401)", async () => {
    const categorie = BASE + "/categories/" + orgB.categorieId;
    const produit = BASE + "/produits/" + orgB.produitId;
    await request(app).get(BASE + "/categories").expect(401);
    await request(app).post(BASE + "/categories").send({ nom: "Pirate" }).expect(401);
    await request(app).patch(categorie).send({ nom: "Pirate" }).expect(401);
    await request(app).delete(categorie).expect(401);
    await request(app).get(BASE + "/produits").expect(401);
    await request(app).get(produit).expect(401);
    await request(app).post(BASE + "/produits").send({ nom: "Pirate" }).expect(401);
    await request(app).patch(produit).send({ prix: 1 }).expect(401);
    await request(app).delete(produit).expect(401);
    await request(app).post(produit + "/images").expect(401);
    await request(app).put(produit + "/images/ordre").send({ images: [orgB.imageId] }).expect(401);
    await request(app).delete(produit + "/images/" + orgB.imageId).expect(401);
  });
});

describe("isolation catalogue : le Gestionnaire est en lecture seule", () => {
  it("il peut lire les categories et les produits de son organisation", async () => {
    await orgA.gestionnaire.get(BASE + "/categories").expect(200);
    await orgA.gestionnaire.get(BASE + "/produits").expect(200);
    await orgA.gestionnaire.get(BASE + "/produits/" + orgA.produitId).expect(200);
  });

  it("toutes les routes de modification le refusent (403)", async () => {
    const avant = await etatCatalogue(orgA.organisationId);
    const g = orgA.gestionnaire;
    const categorie = BASE + "/categories/" + orgA.categorieId;
    const produit = BASE + "/produits/" + orgA.produitId;
    await g.post(BASE + "/categories").send({ nom: "Nouvelle" }).expect(403);
    await g.patch(categorie).send({ nom: "Autre nom" }).expect(403);
    await g.delete(categorie).expect(403);
    await g
      .post(BASE + "/produits")
      .send({ categorie_id: orgA.categorieId, nom: "Nouveau", prix: 100 })
      .expect(403);
    await g.patch(produit).send({ prix: 1 }).expect(403);
    await g.delete(produit).expect(403);
    await g.post(produit + "/images").expect(403);
    await g.put(produit + "/images/ordre").send({ images: [orgA.imageId] }).expect(403);
    await g.delete(produit + "/images/" + orgA.imageId).expect(403);
    expect(await etatCatalogue(orgA.organisationId)).toEqual(avant);
  });
});

describe("isolation catalogue : A ne touche pas au catalogue de B", () => {
  it("A ne voit ni les categories ni les produits de B dans ses listes", async () => {
    const categories = await orgA.responsable.get(BASE + "/categories").expect(200);
    const idsCategories = (categories.body.categories as { id: string }[]).map((c) => c.id);
    expect(idsCategories).toEqual([orgA.categorieId]);

    const produits = await orgA.responsable.get(BASE + "/produits").expect(200);
    const idsProduits = (produits.body.produits as { id: string }[]).map((p) => p.id);
    expect(idsProduits).toEqual([orgA.produitId]);

    const filtre = await orgA.responsable
      .get(BASE + "/produits?categorie_id=" + orgB.categorieId)
      .expect(200);
    expect(filtre.body.produits).toEqual([]);
  });

  it("A ne peut ni lire, ni modifier, ni supprimer les elements de B (404)", async () => {
    const avant = await etatCatalogue(orgB.organisationId);
    const a = orgA.responsable;
    const categorie = BASE + "/categories/" + orgB.categorieId;
    const produit = BASE + "/produits/" + orgB.produitId;
    await a.patch(categorie).send({ nom: "Pirate" }).expect(404);
    await a.delete(categorie).expect(404);
    await a.get(produit).expect(404);
    await a.patch(produit).send({ prix: 1 }).expect(404);
    await a.delete(produit).expect(404);
    await a.post(produit + "/images").attach("image", imagePng, "pirate.png").expect(404);
    await a.put(produit + "/images/ordre").send({ images: [orgB.imageId] }).expect(404);
    await a.delete(produit + "/images/" + orgB.imageId).expect(404);
    expect(await etatCatalogue(orgB.organisationId)).toEqual(avant);
  });

  it("A ne peut pas ranger un produit dans une categorie de B (404)", async () => {
    const avantA = await etatCatalogue(orgA.organisationId);
    const avantB = await etatCatalogue(orgB.organisationId);
    await orgA.responsable
      .post(BASE + "/produits")
      .send({ categorie_id: orgB.categorieId, nom: "Intrus", prix: 100 })
      .expect(404);
    await orgA.responsable
      .patch(BASE + "/produits/" + orgA.produitId)
      .send({ categorie_id: orgB.categorieId })
      .expect(404);
    expect(await etatCatalogue(orgA.organisationId)).toEqual(avantA);
    expect(await etatCatalogue(orgB.organisationId)).toEqual(avantB);
  });

  it("A ne peut pas utiliser une image de B avec son propre produit", async () => {
    const avant = await etatCatalogue(orgB.organisationId);
    const produit = BASE + "/produits/" + orgA.produitId;
    await orgA.responsable.delete(produit + "/images/" + orgB.imageId).expect(404);
    await orgA.responsable.put(produit + "/images/ordre").send({ images: [orgB.imageId] }).expect(400);
    expect(await etatCatalogue(orgB.organisationId)).toEqual(avant);
  });

  it("l'organisation envoyee dans la requete est refusee (400)", async () => {
    await orgA.responsable
      .post(BASE + "/categories")
      .send({ nom: "Intruse", organisation_id: orgB.organisationId })
      .expect(400);
  });
});

describe("catalogue : image servie en WebP et reduite", () => {
  it("l'adresse publique renvoie une image WebP de 1200 pixels au plus", async () => {
    const reponse = await request(app).get(orgA.imageUrl).expect(200);
    expect(reponse.headers["content-type"]).toBe("image/webp");
    const infos = await sharp(reponse.body as Buffer).metadata();
    expect(infos.format).toBe("webp");
    expect(infos.width).toBe(1200);
    expect(infos.height).toBe(600);
  });
});