import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { prisma } from "../../src/configuration/base-de-donnees";

// Test des commandes envoyees par le client (jour 24) : prix recalcules par le serveur,
// commande envoyee deux fois, refus. Il cree ses propres organisations et les supprime a la fin.

const suffixe = randomBytes(4).toString("hex");

let app: Express;
const organisationIds: string[] = [];

type PointDeTest = { id: string; code: string };

type OrganisationDeTest = {
  organisationId: string;
  siteId: string;
  categorieId: string;
  responsableId: string;
};

let org: OrganisationDeTest;
let autreOrg: OrganisationDeTest;

let table1: PointDeTest;
let table2: PointDeTest;

let poulet: string;
let jus: string;
let enRupture: string;
let cache: string;
let supprime: string;
let categorieCachee: string;
let produitAutreOrg: string;
let gestionnaireAilleursId: string;

async function creerOrganisation(lettre: "A" | "B"): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-COMMANDES-" + lettre + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
    },
    select: { id: true },
  });
  organisationIds.push(organisation.id);

  const site = await prisma.site.create({
    data: { organisation_id: organisation.id, nom: "Site commandes " + lettre },
    select: { id: true },
  });
  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: organisation.id, nom: "Plats " + lettre },
    select: { id: true },
  });
  const responsableId = await creerUtilisateur(organisation.id, "RESPONSABLE", lettre);

  return {
    organisationId: organisation.id,
    siteId: site.id,
    categorieId: categorie.id,
    responsableId,
  };
}

// Aucune connexion dans ce test : le mot de passe n'est jamais utilise.
async function creerUtilisateur(
  organisationId: string,
  role: "RESPONSABLE" | "GESTIONNAIRE",
  lettre: string,
): Promise<string> {
  const utilisateur = await prisma.utilisateur.create({
    data: {
      organisation_id: organisationId,
      email: "commandes-" + role.toLowerCase() + "-" + lettre + "-" + suffixe + "@test.local",
      mot_de_passe_hash: "inutilise",
      nom: role + " " + lettre,
      role,
    },
    select: { id: true },
  });
  return utilisateur.id;
}

async function creerPoint(organisation: OrganisationDeTest, nom: string): Promise<PointDeTest> {
  const code = randomBytes(9).toString("base64url");
  const point = await prisma.pointContact.create({
    data: {
      organisation_id: organisation.organisationId,
      site_id: organisation.siteId,
      nom,
      code_public: code,
    },
    select: { id: true },
  });
  return { id: point.id, code };
}

async function creerProduit(
  organisation: OrganisationDeTest,
  nom: string,
  prix: number,
  autres: { actif?: boolean; en_rupture?: boolean; supprime_le?: Date; categorie_id?: string } = {},
): Promise<string> {
  const produit = await prisma.produit.create({
    data: {
      organisation_id: organisation.organisationId,
      categorie_id: organisation.categorieId,
      nom,
      prix,
      ...autres,
    },
    select: { id: true },
  });
  return produit.id;
}

function envoyer(code: string, corps: object) {
  return request(app).post("/api/v1/public/q/" + code + "/commandes").send(corps);
}

function corpsCommande(
  lignes: { produit_id: string; quantite: number }[],
  cle: string = randomUUID(),
) {
  return { cle_unique: cle, lignes };
}

async function compterCommandes(): Promise<number> {
  return prisma.commande.count({ where: { organisation_id: org.organisationId } });
}

beforeAll(async () => {
  // Reglage de test, pose AVANT de charger l'application.
  process.env["LIMITE_COMMANDES_PAR_MINUTE"] = "100";
  ({ app } = await import("../../src/app"));

  org = await creerOrganisation("A");
  autreOrg = await creerOrganisation("B");

  table1 = await creerPoint(org, "Table 1");
  table2 = await creerPoint(org, "Table 2");

  poulet = await creerProduit(org, "Poulet braise", 1500);
  jus = await creerProduit(org, "Jus de bissap", 500);
  enRupture = await creerProduit(org, "Poisson grille", 2000, { en_rupture: true });
  cache = await creerProduit(org, "Plat cache", 1000, { actif: false });
  supprime = await creerProduit(org, "Plat supprime", 1000, { supprime_le: new Date() });

  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: org.organisationId, nom: "Categorie cachee", actif: false },
    select: { id: true },
  });
  categorieCachee = await creerProduit(org, "Plat de categorie cachee", 1000, {
    categorie_id: categorie.id,
  });

  produitAutreOrg = await creerProduit(autreOrg, "Produit d'une autre organisation", 100);

  // Gestionnaire sans le site des tables : il ne doit pas etre prevenu.
  gestionnaireAilleursId = await creerUtilisateur(org.organisationId, "GESTIONNAIRE", "A");
}, 30000);

afterAll(async () => {
  const where = { organisation_id: { in: organisationIds } };
  await prisma.notification.deleteMany({ where });
  await prisma.commandeSuivi.deleteMany({ where });
  await prisma.commandeLigne.deleteMany({ where });
  await prisma.commande.deleteMany({ where });
  await prisma.produit.deleteMany({ where });
  await prisma.categorieProduit.deleteMany({ where });
  await prisma.pointContact.deleteMany({ where });
  await prisma.utilisateur.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
}, 30000);

describe("envoi d'une commande : calcul des prix", () => {
  it("recalcule les prix et ignore ceux envoyes par le telephone (201)", async () => {
    const reponse = await envoyer(table1.code, {
      cle_unique: randomUUID(),
      total: 1,
      lignes: [
        { produit_id: poulet, quantite: 2, prix: 1, prix_unitaire: 1 },
        { produit_id: jus, quantite: 3, prix: 1 },
      ],
      client_nom: "Table 1",
    }).expect(201);

    expect(reponse.body.commande.total).toBe(4500);
    expect(reponse.body.commande.statut).toBe("NOUVELLE");
    expect(typeof reponse.body.jeton_suivi).toBe("string");

    const enBase = await prisma.commande.findUniqueOrThrow({
      where: { id: reponse.body.commande.id },
      include: { lignes: { orderBy: { nom_produit: "asc" } }, suivis: true },
    });
    expect(enBase.total).toBe(4500);
    expect(enBase.point_contact_id).toBe(table1.id);
    expect(enBase.lignes.map((ligne) => [ligne.nom_produit, ligne.prix_unitaire, ligne.quantite]))
      .toEqual([
        ["Jus de bissap", 500, 3],
        ["Poulet braise", 1500, 2],
      ]);
    expect(enBase.suivis).toHaveLength(1);
    // Le jeton en clair n'est jamais garde en base.
    expect(enBase.jeton_suivi_hash).not.toBe(reponse.body.jeton_suivi);
  });

  it("previent le responsable, pas le gestionnaire d'un autre site", async () => {
    const reponse = await envoyer(table1.code, corpsCommande([{ produit_id: jus, quantite: 1 }]))
      .expect(201);

    const notifications = await prisma.notification.findMany({
      where: { commande_id: reponse.body.commande.id },
    });
    expect(notifications.map((notification) => notification.utilisateur_id)).toEqual([
      org.responsableId,
    ]);
    expect(notifications[0]?.type).toBe("NOUVELLE_COMMANDE");
    expect(notifications[0]?.utilisateur_id).not.toBe(gestionnaireAilleursId);
  });

  it("garde le prix paye quand le catalogue change ensuite", async () => {
    const produit = await creerProduit(org, "Plat du jour", 1000);
    const reponse = await envoyer(table1.code, corpsCommande([{ produit_id: produit, quantite: 2 }]))
      .expect(201);

    await prisma.produit.update({ where: { id: produit }, data: { prix: 9000 } });

    const enBase = await prisma.commande.findUniqueOrThrow({
      where: { id: reponse.body.commande.id },
      include: { lignes: true },
    });
    expect(enBase.total).toBe(2000);
    expect(enBase.lignes[0]?.prix_unitaire).toBe(1000);
  });
});

describe("commande envoyee deux fois", () => {
  it("un renvoi avec la meme cle ne cree qu'une commande (201 puis 200)", async () => {
    const corps = corpsCommande([{ produit_id: poulet, quantite: 1 }]);
    const avant = await compterCommandes();

    const premier = await envoyer(table1.code, corps).expect(201);
    const second = await envoyer(table1.code, corps).expect(200);

    expect(second.body.commande.id).toBe(premier.body.commande.id);
    expect(second.body.commande.numero).toBe(premier.body.commande.numero);
    expect(second.body.jeton_suivi).toBeNull();
    expect(await compterCommandes()).toBe(avant + 1);
    expect(
      await prisma.notification.count({ where: { commande_id: premier.body.commande.id } }),
    ).toBe(1);
  });

  it("deux envois au meme instant ne creent qu'une commande", async () => {
    const corps = corpsCommande([{ produit_id: poulet, quantite: 1 }]);
    const avant = await compterCommandes();

    const reponses = await Promise.all([envoyer(table1.code, corps), envoyer(table1.code, corps)]);

    expect(reponses.map((reponse) => reponse.status).sort()).toEqual([200, 201]);
    expect(reponses[0]?.body.commande.id).toBe(reponses[1]?.body.commande.id);
    expect(await compterCommandes()).toBe(avant + 1);
  });

  it("la meme cle sur un autre QR code donne une autre commande, au numero suivant", async () => {
    const corps = corpsCommande([{ produit_id: jus, quantite: 1 }]);

    const premier = await envoyer(table1.code, corps).expect(201);
    const second = await envoyer(table2.code, corps).expect(201);

    expect(second.body.commande.id).not.toBe(premier.body.commande.id);
    expect(second.body.commande.numero).toBe(premier.body.commande.numero + 1);
  });
});

describe("commandes refusees", () => {
  it("refuse un produit en rupture, cache, supprime ou d'une autre organisation (400)", async () => {
    const avant = await compterCommandes();

    for (const produit of [enRupture, cache, supprime, categorieCachee, produitAutreOrg]) {
      const reponse = await envoyer(
        table1.code,
        // Un produit valide dans la meme commande : tout doit etre refuse.
        corpsCommande([
          { produit_id: poulet, quantite: 1 },
          { produit_id: produit, quantite: 1 },
        ]),
      ).expect(400);
      expect(reponse.body.code).toBe("COMMANDE_INVALIDE");
      expect(reponse.body.details[0].champ).toBe("lignes.1.produit_id");
    }

    expect(await compterCommandes()).toBe(avant);
  });

  it("refuse un corps invalide (400)", async () => {
    const avant = await compterCommandes();
    const ligne = { produit_id: poulet, quantite: 1 };

    await envoyer(table1.code, { lignes: [ligne] }).expect(400);
    await envoyer(table1.code, corpsCommande([])).expect(400);
    await envoyer(table1.code, corpsCommande([{ produit_id: poulet, quantite: 0 }])).expect(400);
    await envoyer(table1.code, corpsCommande([{ produit_id: poulet, quantite: -2 }])).expect(400);
    await envoyer(table1.code, corpsCommande([{ produit_id: poulet, quantite: 1.5 }])).expect(400);
    await envoyer(table1.code, corpsCommande([{ produit_id: poulet, quantite: 100 }])).expect(400);
    await envoyer(table1.code, corpsCommande([ligne, ligne])).expect(400);

    expect(await compterCommandes()).toBe(avant);
  });

  it("refuse un QR code inconnu (404) ou desactive (410)", async () => {
    const corps = corpsCommande([{ produit_id: poulet, quantite: 1 }]);
    await envoyer(randomBytes(9).toString("base64url"), corps).expect(404);

    const point = await creerPoint(org, "Table desactivee");
    await prisma.pointContact.update({ where: { id: point.id }, data: { actif: false } });
    await envoyer(point.code, corps).expect(410);
  });

  it("refuse quand le catalogue est coupe (409) ou l'organisation suspendue (403)", async () => {
    const corps = corpsCommande([{ produit_id: poulet, quantite: 1 }]);
    const where = { id: org.organisationId };
    const avant = await compterCommandes();

    await prisma.organisation.update({ where, data: { catalogue_actif: false } });
    const coupe = await envoyer(table1.code, corps).expect(409);
    expect(coupe.body.code).toBe("CATALOGUE_INACTIF");

    await prisma.organisation.update({
      where,
      data: { catalogue_actif: true, statut: "SUSPENDU" },
    });
    await envoyer(table1.code, corps).expect(403);

    await prisma.organisation.update({ where, data: { statut: "ACTIF" } });
    expect(await compterCommandes()).toBe(avant);
  });
});