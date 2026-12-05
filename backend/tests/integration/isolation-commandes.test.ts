import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { hash } from "bcryptjs";
import { app } from "../../src/app";
import { prisma } from "../../src/configuration/base-de-donnees";

// Isolation entre organisations pour les routes du jour 24 : commandes, catalogue public
// et publication des avis. L'organisation A essaie de lire ou de modifier les donnees de B :
// tout doit etre refuse. Il cree ses propres organisations et les supprime a la fin.

const suffixe = randomBytes(4).toString("hex");
const MOT_DE_PASSE = "Test-Isolation-Commandes-2026";

type Agent = ReturnType<typeof request.agent>;

type OrganisationDeTest = {
  siteId: string;
  pointId: string;
  code: string;
  produitId: string;
  commandeId: string;
  avisId: string;
  responsable: Agent;
};

const organisationIds: string[] = [];
const utilisateurIds: string[] = [];

let a: OrganisationDeTest;
let b: OrganisationDeTest;
let gestionnaireSansCommande: Agent;

async function connecter(
  organisationId: string,
  role: "RESPONSABLE" | "GESTIONNAIRE",
  siteId?: string,
): Promise<Agent> {
  const email = role.toLowerCase() + "-" + utilisateurIds.length + "-" + suffixe + "@test-isolation-commandes.local";
  const utilisateur = await prisma.utilisateur.create({
    data: {
      organisation_id: organisationId,
      email,
      mot_de_passe_hash: await hash(MOT_DE_PASSE, 4),
      nom: role,
      role,
      ...(siteId !== undefined ? { utilisateurs_sites: { create: { site_id: siteId } } } : {}),
    },
    select: { id: true },
  });
  utilisateurIds.push(utilisateur.id);

  const agent = request.agent(app);
  await agent
    .post("/api/v1/auth/login")
    .send({ email, mot_de_passe: MOT_DE_PASSE, se_souvenir: false })
    .expect(200);
  return agent;
}

async function creerOrganisation(lettre: "A" | "B"): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-ISOLATION-COMMANDES-" + lettre + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
    },
    select: { id: true },
  });
  const organisationId = organisation.id;
  organisationIds.push(organisationId);

  const site = await prisma.site.create({
    data: { organisation_id: organisationId, nom: "Site " + lettre },
    select: { id: true },
  });
  const code = randomBytes(9).toString("base64url");
  const point = await prisma.pointContact.create({
    data: { organisation_id: organisationId, site_id: site.id, nom: "Table " + lettre, code_public: code },
    select: { id: true },
  });
  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: organisationId, nom: "Plats " + lettre },
    select: { id: true },
  });
  const produit = await prisma.produit.create({
    data: { organisation_id: organisationId, categorie_id: categorie.id, nom: "Plat " + lettre, prix: 1000 },
    select: { id: true },
  });
  const commande = await prisma.commande.create({
    data: {
      organisation_id: organisationId,
      site_id: site.id,
      point_contact_id: point.id,
      numero: 1,
      total: 1000,
      jeton_suivi_hash: randomBytes(32).toString("hex"),
      lignes: {
        create: [
          {
            organisation_id: organisationId,
            produit_id: produit.id,
            nom_produit: "Plat " + lettre,
            prix_unitaire: 1000,
            quantite: 1,
          },
        ],
      },
    },
    select: { id: true },
  });

  const questionnaire = await prisma.questionnaire.create({
    data: {
      organisation_id: organisationId,
      titre: { fr: "Questionnaire " + lettre },
      statut: "ACTIF",
      versions: { create: { numero: 1, publie_le: new Date() } },
    },
    select: { versions: { select: { id: true } } },
  });
  const version = questionnaire.versions[0];
  if (!version) {
    throw new Error("Questionnaire de test incomplet.");
  }
  const avis = await prisma.avis.create({
    data: {
      organisation_id: organisationId,
      site_id: site.id,
      point_contact_id: point.id,
      version_id: version.id,
      note_globale: lettre === "A" ? 5 : 2,
      commentaire: "Commentaire " + lettre,
      consentement_publication: true,
    },
    select: { id: true },
  });

  return {
    siteId: site.id,
    pointId: point.id,
    code,
    produitId: produit.id,
    commandeId: commande.id,
    avisId: avis.id,
    responsable: await connecter(organisationId, "RESPONSABLE"),
  };
}

async function lireStatut(commandeId: string): Promise<string> {
  const commande = await prisma.commande.findUniqueOrThrow({
    where: { id: commandeId },
    select: { statut: true },
  });
  return commande.statut;
}

function idsDe(corps: { commandes: { id: string }[] }): string[] {
  return corps.commandes.map((commande) => commande.id);
}

beforeAll(async () => {
  a = await creerOrganisation("A");
  b = await creerOrganisation("B");

  // Gestionnaire de A rattache a un autre site que celui de la commande.
  const organisationA = organisationIds[0] as string;
  const autreSite = await prisma.site.create({
    data: { organisation_id: organisationA, nom: "Autre site A" },
    select: { id: true },
  });
  gestionnaireSansCommande = await connecter(organisationA, "GESTIONNAIRE", autreSite.id);
}, 30000);

afterAll(async () => {
  const where = { organisation_id: { in: organisationIds } };
  await prisma.notification.deleteMany({ where });
  await prisma.commandeSuivi.deleteMany({ where });
  await prisma.commandeLigne.deleteMany({ where });
  await prisma.avis.deleteMany({ where });
  await prisma.commande.deleteMany({ where });
  await prisma.produit.deleteMany({ where });
  await prisma.categorieProduit.deleteMany({ where });
  await prisma.pointContact.deleteMany({ where });
  await prisma.questionnaireVersion.deleteMany({ where: { questionnaire: where } });
  await prisma.questionnaire.deleteMany({ where });
  await prisma.auditLog.deleteMany({
    where: { OR: [where, { utilisateur_id: { in: utilisateurIds } }] },
  });
  await prisma.session.deleteMany({ where: { utilisateur_id: { in: utilisateurIds } } });
  await prisma.utilisateurSite.deleteMany({ where: { utilisateur_id: { in: utilisateurIds } } });
  await prisma.utilisateur.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
}, 30000);

describe("commandes vues par le responsable", () => {
  it("refuse l'acces sans connexion (401)", async () => {
    await request(app).get("/api/v1/commandes").expect(401);
    await request(app).get("/api/v1/commandes/" + a.commandeId).expect(401);
    await request(app)
      .patch("/api/v1/commandes/" + a.commandeId + "/statut")
      .send({ statut: "SERVIE" })
      .expect(401);
  });

  it("ne liste que les commandes de son organisation, meme avec les filtres de B", async () => {
    const liste = await a.responsable.get("/api/v1/commandes").expect(200);
    expect(idsDe(liste.body)).toEqual([a.commandeId]);

    for (const filtre of ["site=" + b.siteId, "point=" + b.pointId]) {
      const reponse = await a.responsable.get("/api/v1/commandes?" + filtre).expect(200);
      expect(reponse.body.commandes).toEqual([]);
    }
  });

  it("ne lit pas la commande d'une autre organisation (404)", async () => {
    await a.responsable.get("/api/v1/commandes/" + b.commandeId).expect(404);
    await b.responsable.get("/api/v1/commandes/" + b.commandeId).expect(200);
  });

  it("ne change pas le statut de la commande d'une autre organisation (404)", async () => {
    await a.responsable
      .patch("/api/v1/commandes/" + b.commandeId + "/statut")
      .send({ statut: "ANNULEE" })
      .expect(404);

    expect(await lireStatut(b.commandeId)).toBe("NOUVELLE");
    expect(await prisma.commandeSuivi.count({ where: { commande_id: b.commandeId } })).toBe(0);
  });

  it("limite le gestionnaire aux commandes de ses sites", async () => {
    const liste = await gestionnaireSansCommande.get("/api/v1/commandes").expect(200);
    expect(liste.body.commandes).toEqual([]);

    await gestionnaireSansCommande.get("/api/v1/commandes/" + a.commandeId).expect(404);
    await gestionnaireSansCommande
      .patch("/api/v1/commandes/" + a.commandeId + "/statut")
      .send({ statut: "SERVIE" })
      .expect(404);
    expect(await lireStatut(a.commandeId)).toBe("NOUVELLE");
  });
});

describe("routes publiques : le QR code de A ne donne rien de B", () => {
  const base = () => "/api/v1/public/q/" + a.code;

  it("n'affiche que le catalogue de A", async () => {
    const reponse = await request(app).get(base() + "/catalogue").expect(200);
    expect(reponse.body.produits.map((produit: { id: string }) => produit.id)).toEqual([a.produitId]);

    await request(app).get(base() + "/catalogue/produits/" + b.produitId).expect(404);
  });

  it("refuse de commander un produit de B (400)", async () => {
    const reponse = await request(app)
      .post(base() + "/commandes")
      .send({ cle_unique: randomUUID(), lignes: [{ produit_id: b.produitId, quantite: 1 }] })
      .expect(400);
    expect(reponse.body.code).toBe("COMMANDE_INVALIDE");
  });

  it("ne publie pas l'avis d'une autre organisation (404), et la note reste separee", async () => {
    await a.responsable
      .patch("/api/v1/avis/" + b.avisId + "/publication")
      .send({ publie: true })
      .expect(404);
    await b.responsable
      .patch("/api/v1/avis/" + b.avisId + "/publication")
      .send({ publie: true })
      .expect(200);

    const reponse = await request(app).get(base() + "/avis-publics").expect(200);
    expect(reponse.body).toEqual({ note_moyenne: 5, nb_avis: 1, commentaires: [] });
  });
});