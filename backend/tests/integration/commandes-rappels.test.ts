import "dotenv/config";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/configuration/base-de-donnees";
import { executerRappelsCommandes } from "../../src/taches-arriere-plan/rappels-commandes";

// Test des rappels de commandes (jour 24) : relance toutes les 30 minutes (ou l'intervalle
// de l'organisation) tant que la commande est Nouvelle ou En preparation, puis plus rien
// une fois Servie ou Annulee. Il cree ses propres organisations et les supprime a la fin.
// Il appelle directement un passage de la tache : le minuteur n'est jamais lance.

const suffixe = randomBytes(4).toString("hex");
const UNE_MINUTE = 60 * 1000;

const organisationIds: string[] = [];
const utilisateurIds: string[] = [];

type OrganisationDeTest = {
  organisationId: string;
  siteId: string;
  pointId: string;
  responsableId: string;
  gestionnaireDuSiteId: string;
  gestionnaireAilleursId: string;
  prochainNumero: number;
};

let org: OrganisationDeTest;
let orgRapide: OrganisationDeTest;
let autreOrg: OrganisationDeTest;
let orgSuspendue: OrganisationDeTest;

async function creerUtilisateur(
  organisationId: string,
  role: "RESPONSABLE" | "GESTIONNAIRE",
  nom: string,
): Promise<string> {
  const utilisateur = await prisma.utilisateur.create({
    data: {
      organisation_id: organisationId,
      email: "rappels-" + nom + "-" + suffixe + "@test.local",
      mot_de_passe_hash: "inutilise",
      nom: "Rappels " + nom,
      role,
    },
    select: { id: true },
  });
  utilisateurIds.push(utilisateur.id);
  return utilisateur.id;
}

async function creerOrganisation(
  nom: string,
  reglages: { intervalle_rappel_minutes?: number; statut?: "ACTIF" | "SUSPENDU" } = {},
): Promise<OrganisationDeTest> {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: {
      nom: "TEST-RAPPELS-" + nom + "-" + suffixe,
      secteur_id: secteur.id,
      statut: "ACTIF",
      catalogue_actif: true,
      ...reglages,
    },
    select: { id: true },
  });
  organisationIds.push(organisation.id);

  const site = await prisma.site.create({
    data: { organisation_id: organisation.id, nom: "Site rappels " + nom },
    select: { id: true },
  });
  // Un deuxieme site : le gestionnaire "ailleurs" n'est rattache qu'a celui-ci.
  const autreSite = await prisma.site.create({
    data: { organisation_id: organisation.id, nom: "Autre site rappels " + nom },
    select: { id: true },
  });
  const point = await prisma.pointContact.create({
    data: {
      organisation_id: organisation.id,
      site_id: site.id,
      nom: "Table " + nom,
      code_public: randomBytes(9).toString("base64url"),
    },
    select: { id: true },
  });

  const responsableId = await creerUtilisateur(organisation.id, "RESPONSABLE", "resp-" + nom);
  const gestionnaireDuSiteId = await creerUtilisateur(organisation.id, "GESTIONNAIRE", "site-" + nom);
  const gestionnaireAilleursId = await creerUtilisateur(
    organisation.id,
    "GESTIONNAIRE",
    "ailleurs-" + nom,
  );
  await prisma.utilisateurSite.create({
    data: { utilisateur_id: gestionnaireDuSiteId, site_id: site.id },
  });
  await prisma.utilisateurSite.create({
    data: { utilisateur_id: gestionnaireAilleursId, site_id: autreSite.id },
  });

  return {
    organisationId: organisation.id,
    siteId: site.id,
    pointId: point.id,
    responsableId,
    gestionnaireDuSiteId,
    gestionnaireAilleursId,
    prochainNumero: 1,
  };
}

// Cree une commande directement en base, avec une date de creation choisie.
async function creerCommande(
  organisation: OrganisationDeTest,
  ageEnMinutes: number,
  maintenant: Date,
  autres: {
    statut?: "NOUVELLE" | "EN_PREPARATION" | "SERVIE" | "ANNULEE";
    dernier_rappel_le?: Date;
    nombre_rappels?: number;
  } = {},
): Promise<string> {
  const commande = await prisma.commande.create({
    data: {
      organisation_id: organisation.organisationId,
      site_id: organisation.siteId,
      point_contact_id: organisation.pointId,
      numero: organisation.prochainNumero,
      total: 4500,
      jeton_suivi_hash: randomBytes(16).toString("hex"),
      cree_le: new Date(maintenant.getTime() - ageEnMinutes * UNE_MINUTE),
      ...autres,
    },
    select: { id: true },
  });
  organisation.prochainNumero += 1;
  return commande.id;
}

async function lireCommande(id: string) {
  return prisma.commande.findUniqueOrThrow({
    where: { id },
    select: { nombre_rappels: true, dernier_rappel_le: true },
  });
}

async function lireRappels(commandeId: string) {
  return prisma.notification.findMany({
    where: { commande_id: commandeId, type: "RAPPEL_COMMANDE" },
    orderBy: { utilisateur_id: "asc" },
  });
}

beforeAll(async () => {
  org = await creerOrganisation("A");
  orgRapide = await creerOrganisation("RAPIDE", { intervalle_rappel_minutes: 1 });
  autreOrg = await creerOrganisation("B");
  orgSuspendue = await creerOrganisation("SUSPENDUE", { statut: "SUSPENDU" });
}, 30000);

afterAll(async () => {
  const where = { organisation_id: { in: organisationIds } };
  await prisma.notification.deleteMany({ where });
  await prisma.commandeSuivi.deleteMany({ where });
  await prisma.commandeLigne.deleteMany({ where });
  await prisma.commande.deleteMany({ where });
  await prisma.utilisateurSite.deleteMany({ where: { utilisateur_id: { in: utilisateurIds } } });
  await prisma.pointContact.deleteMany({ where });
  await prisma.utilisateur.deleteMany({ where });
  await prisma.site.deleteMany({ where });
  await prisma.organisation.deleteMany({ where: { id: { in: organisationIds } } });
  await prisma.$disconnect();
}, 30000);

describe("rappel d'une commande en attente", () => {
  it("relance une commande Nouvelle apres 30 minutes, avec les bons destinataires", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(org, 31, maintenant);

    await executerRappelsCommandes(maintenant);

    const commande = await lireCommande(commandeId);
    expect(commande.nombre_rappels).toBe(1);
    expect(commande.dernier_rappel_le?.getTime()).toBe(maintenant.getTime());

    const rappels = await lireRappels(commandeId);
    // Le responsable et le gestionnaire du site, jamais le gestionnaire d'un autre site.
    expect(rappels.map((rappel) => rappel.utilisateur_id).sort()).toEqual(
      [org.responsableId, org.gestionnaireDuSiteId].sort(),
    );
    expect(rappels.map((rappel) => rappel.utilisateur_id)).not.toContain(
      org.gestionnaireAilleursId,
    );
    expect(rappels.every((rappel) => rappel.organisation_id === org.organisationId)).toBe(true);
    expect(rappels[0]?.titre).toContain("Rappel");
  });

  it("relance aussi une commande En preparation", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(org, 45, maintenant, { statut: "EN_PREPARATION" });

    await executerRappelsCommandes(maintenant);

    expect((await lireCommande(commandeId)).nombre_rappels).toBe(1);
    expect(await lireRappels(commandeId)).toHaveLength(2);
  });

  it("ne relance pas une commande trop recente", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(org, 10, maintenant);

    await executerRappelsCommandes(maintenant);

    expect((await lireCommande(commandeId)).nombre_rappels).toBe(0);
    expect(await lireRappels(commandeId)).toHaveLength(0);
  });

  it("ne relance qu'une fois par intervalle, puis relance de nouveau 30 minutes apres", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(org, 31, maintenant);

    await executerRappelsCommandes(maintenant);
    // Un passage une minute plus tard : rien de nouveau.
    await executerRappelsCommandes(new Date(maintenant.getTime() + UNE_MINUTE));
    expect((await lireCommande(commandeId)).nombre_rappels).toBe(1);
    expect(await lireRappels(commandeId)).toHaveLength(2);

    // 30 minutes apres le premier rappel : le deuxieme part.
    await executerRappelsCommandes(new Date(maintenant.getTime() + 30 * UNE_MINUTE));
    expect((await lireCommande(commandeId)).nombre_rappels).toBe(2);
    expect(await lireRappels(commandeId)).toHaveLength(4);
  });
});

describe("rappels qui s'arretent", () => {
  it("ne relance plus une commande Servie ou Annulee", async () => {
    const maintenant = new Date();
    const servie = await creerCommande(org, 120, maintenant, { statut: "SERVIE" });
    const annulee = await creerCommande(org, 120, maintenant, { statut: "ANNULEE" });

    await executerRappelsCommandes(maintenant);

    for (const commandeId of [servie, annulee]) {
      expect((await lireCommande(commandeId)).nombre_rappels).toBe(0);
      expect(await lireRappels(commandeId)).toHaveLength(0);
    }
  });

  it("arrete les rappels des que la commande est Servie", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(org, 31, maintenant);

    await executerRappelsCommandes(maintenant);
    expect((await lireCommande(commandeId)).nombre_rappels).toBe(1);

    await prisma.commande.update({ where: { id: commandeId }, data: { statut: "SERVIE" } });
    await executerRappelsCommandes(new Date(maintenant.getTime() + 60 * UNE_MINUTE));

    expect((await lireCommande(commandeId)).nombre_rappels).toBe(1);
    expect(await lireRappels(commandeId)).toHaveLength(2);
  });

  it("ne relance pas une organisation suspendue", async () => {
    const maintenant = new Date();
    const commandeId = await creerCommande(orgSuspendue, 120, maintenant);

    await executerRappelsCommandes(maintenant);

    expect((await lireCommande(commandeId)).nombre_rappels).toBe(0);
    expect(await lireRappels(commandeId)).toHaveLength(0);
  });
});

describe("intervalle de l'organisation et rattrapage", () => {
  it("respecte l'intervalle de 1 minute choisi par l'organisation", async () => {
    const maintenant = new Date();
    const rapide = await creerCommande(orgRapide, 2, maintenant);
    // Meme age dans une organisation a 30 minutes : pas de rappel.
    const lente = await creerCommande(org, 2, maintenant);

    await executerRappelsCommandes(maintenant);

    expect((await lireCommande(rapide)).nombre_rappels).toBe(1);
    expect((await lireCommande(lente)).nombre_rappels).toBe(0);
  });

  it("rattrape au redemarrage : un seul rappel apres une longue panne", async () => {
    const maintenant = new Date();
    // Commande vieille de 5 heures, jamais relancee : le serveur etait eteint.
    const commandeId = await creerCommande(org, 300, maintenant);

    await executerRappelsCommandes(maintenant);

    expect((await lireCommande(commandeId)).nombre_rappels).toBe(1);
    expect(await lireRappels(commandeId)).toHaveLength(2);
  });

  it("garde chaque rappel dans son organisation", async () => {
    const maintenant = new Date();
    const commandeA = await creerCommande(org, 31, maintenant);
    const commandeB = await creerCommande(autreOrg, 31, maintenant);

    await executerRappelsCommandes(maintenant);

    const rappelsA = await lireRappels(commandeA);
    const rappelsB = await lireRappels(commandeB);
    expect(rappelsA.length).toBeGreaterThan(0);
    expect(rappelsB.length).toBeGreaterThan(0);
    expect(rappelsA.every((rappel) => rappel.organisation_id === org.organisationId)).toBe(true);
    expect(rappelsB.every((rappel) => rappel.organisation_id === autreOrg.organisationId)).toBe(
      true,
    );
  });
});