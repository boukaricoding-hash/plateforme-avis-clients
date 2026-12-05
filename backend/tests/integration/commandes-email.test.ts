import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/configuration/base-de-donnees";
import { envoyerEmail, type EmailAEnvoyer } from "../../src/utilitaires/envoi-email";

// Test de l'e-mail de nouvelle commande (jour 24) : bons destinataires, un seul envoi,
// commande gardee si l'envoi echoue. Aucun vrai e-mail ne part : l'envoi est remplace.

vi.mock("../../src/utilitaires/envoi-email", async (importerOriginal) => {
  const original = await importerOriginal<typeof import("../../src/utilitaires/envoi-email")>();
  return { ...original, envoyerEmail: vi.fn() };
});

const envoi = vi.mocked(envoyerEmail);
const suffixe = randomBytes(4).toString("hex");
const code = randomBytes(9).toString("base64url");

let organisationId: string;
let siteId: string;
let produitId: string;

function adresse(nom: string): string {
  return nom + "-" + suffixe + "@test-email-commandes.local";
}

async function creerUtilisateur(
  nom: string,
  role: "RESPONSABLE" | "GESTIONNAIRE",
  site?: string,
): Promise<void> {
  await prisma.utilisateur.create({
    data: {
      organisation_id: organisationId,
      email: adresse(nom),
      mot_de_passe_hash: "inutilise",
      nom,
      role,
      // Le resume groupe concerne les avis, pas les commandes.
      alertes_groupees: true,
      ...(site !== undefined ? { utilisateurs_sites: { create: { site_id: site } } } : {}),
    },
  });
}

function commander(cle: string = randomUUID()) {
  return request(app)
    .post("/api/v1/public/q/" + code + "/commandes")
    .send({
      cle_unique: cle,
      remarque: "<b>sans piment</b>",
      lignes: [{ produit_id: produitId, quantite: 2 }],
    });
}

function envoyes(): EmailAEnvoyer[] {
  return envoi.mock.calls.map(([email]) => email);
}

function compterEnvoisMarques(commandeId: string): Promise<number> {
  return prisma.notification.count({
    where: { commande_id: commandeId, email_envoye_le: { not: null } },
  });
}

// L'envoi se fait apres la reponse au client : on attend qu'il soit termine.
async function attendreDeuxEnvois(): Promise<void> {
  await vi.waitFor(() => expect(envoi).toHaveBeenCalledTimes(2), { timeout: 5000 });
}

beforeAll(async () => {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-EMAIL-COMMANDES-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
    },
    select: { id: true },
  });
  organisationId = organisation.id;

  const site = await prisma.site.create({
    data: { organisation_id: organisationId, nom: "Site e-mail" },
    select: { id: true },
  });
  siteId = site.id;
  const autreSite = await prisma.site.create({
    data: { organisation_id: organisationId, nom: "Autre site" },
    select: { id: true },
  });
  await prisma.pointContact.create({
    data: { organisation_id: organisationId, site_id: siteId, nom: "Table 1", code_public: code },
  });
  const categorie = await prisma.categorieProduit.create({
    data: { organisation_id: organisationId, nom: "Plats" },
    select: { id: true },
  });
  const produit = await prisma.produit.create({
    data: { organisation_id: organisationId, categorie_id: categorie.id, nom: "Poulet", prix: 1500 },
    select: { id: true },
  });
  produitId = produit.id;

  await creerUtilisateur("responsable", "RESPONSABLE");
  await creerUtilisateur("gestionnaire", "GESTIONNAIRE", siteId);
  await creerUtilisateur("ailleurs", "GESTIONNAIRE", autreSite.id);
}, 30000);

beforeEach(() => {
  envoi.mockReset();
  envoi.mockResolvedValue(true);
});

afterAll(async () => {
  const where = { organisation_id: organisationId };
  await prisma.notification.deleteMany({ where });
  await prisma.commandeSuivi.deleteMany({ where });
  await prisma.commandeLigne.deleteMany({ where });
  await prisma.commande.deleteMany({ where });
  await prisma.produit.deleteMany({ where });
  await prisma.categorieProduit.deleteMany({ where });
  await prisma.pointContact.deleteMany({ where });
  await prisma.utilisateurSite.deleteMany({ where: { utilisateur: where } });
  await prisma.utilisateur.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: organisationId } });
  await prisma.$disconnect();
}, 30000);

describe("e-mail de nouvelle commande", () => {
  it("previent le responsable et le gestionnaire du site, pas celui d'un autre site", async () => {
    const reponse = await commander().expect(201);
    await attendreDeuxEnvois();

    expect(envoyes().map((email) => email.a).sort()).toEqual(
      [adresse("gestionnaire"), adresse("responsable")].sort(),
    );
    await vi.waitFor(async () => {
      expect(await compterEnvoisMarques(reponse.body.commande.id)).toBe(2);
    });
  });

  it("donne le numero, les produits et le total, sans HTML venant du client", async () => {
    const reponse = await commander().expect(201);
    await attendreDeuxEnvois();

    const email = envoyes()[0];
    expect(email?.sujet).toContain("n° " + reponse.body.commande.numero);
    expect(email?.texte).toContain("2 x Poulet : 3 000 FCFA");
    expect(email?.texte).toContain("Total : 3 000 FCFA");
    expect(email?.html).toContain("&lt;b&gt;sans piment&lt;/b&gt;");
    expect(email?.html).not.toContain("<b>sans piment</b>");
  });

  it("n'envoie pas de deuxieme e-mail quand la commande est renvoyee", async () => {
    const cle = randomUUID();
    await commander(cle).expect(201);
    await attendreDeuxEnvois();

    await commander(cle).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(envoi).toHaveBeenCalledTimes(2);
  });

  it("garde la commande quand l'envoi echoue", async () => {
    envoi.mockResolvedValue(false);

    const reponse = await commander().expect(201);
    await attendreDeuxEnvois();

    await vi.waitFor(async () => {
      expect(await compterEnvoisMarques(reponse.body.commande.id)).toBe(0);
    });
    expect(await prisma.commande.count({ where: { id: reponse.body.commande.id } })).toBe(1);
  });
});