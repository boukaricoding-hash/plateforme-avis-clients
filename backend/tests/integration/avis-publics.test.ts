import "dotenv/config";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { hash } from "bcryptjs";
import { app } from "../../src/app";
import { prisma } from "../../src/configuration/base-de-donnees";

// Test des avis publics (jour 24) : publication refusee sans consentement,
// note moyenne calculee sur tous les avis, aucune coordonnee visible.
// Il cree sa propre organisation et la supprime a la fin.

const suffixe = randomBytes(4).toString("hex");
const MOT_DE_PASSE = "Test-Avis-Publics-2026";
const TELEPHONE = "+228 90 00 00 00";

let organisationId: string;
let siteId: string;
let questionnaireId: string;
let versionId: string;
let questionId: string;
let pointId: string;
let code: string;
let codeAccord: string;
let codeSansAccord: string;
const utilisateurIds: string[] = [];

let responsable: ReturnType<typeof request.agent>;
let gestionnaire: ReturnType<typeof request.agent>;

let avecAccord: string;
let sansAccord: string;
let sansCommentaire: string;

async function connecter(role: "RESPONSABLE" | "GESTIONNAIRE") {
  const utilisateur = await prisma.utilisateur.create({
    data: {
      organisation_id: organisationId,
      email: "publics-" + role.toLowerCase() + "-" + suffixe + "@test.local",
      mot_de_passe_hash: await hash(MOT_DE_PASSE, 4),
      nom: role + " publics",
      role,
    },
    select: { id: true, email: true },
  });
  utilisateurIds.push(utilisateur.id);

  const agent = request.agent(app);
  await agent
    .post("/api/v1/auth/login")
    .send({ email: utilisateur.email, mot_de_passe: MOT_DE_PASSE, se_souvenir: false })
    .expect(200);
  return agent;
}

async function creerPoint(nom: string) {
  return prisma.pointContact.create({
    data: {
      organisation_id: organisationId,
      site_id: siteId,
      questionnaire_id: questionnaireId,
      nom,
      code_public: randomBytes(9).toString("base64url"),
    },
    select: { id: true, code_public: true },
  });
}

async function creerAvis(note: number | null, commentaire: string | null, accord: boolean) {
  const avis = await prisma.avis.create({
    data: {
      organisation_id: organisationId,
      site_id: siteId,
      point_contact_id: pointId,
      version_id: versionId,
      note_globale: note,
      commentaire,
      consentement: true,
      contact_tel: TELEPHONE,
      consentement_publication: accord,
      prenom_affiche: accord ? "Afi" : null,
    },
    select: { id: true },
  });
  return avis.id;
}

function publier(agent: ReturnType<typeof request.agent>, avisId: string, publie: boolean) {
  return agent.patch("/api/v1/avis/" + avisId + "/publication").send({ publie });
}

function lirePublics() {
  return request(app).get("/api/v1/public/q/" + code + "/avis-publics");
}

beforeAll(async () => {
  const secteur = await prisma.secteur.findUniqueOrThrow({ where: { code: "restauration" } });
  const organisation = await prisma.organisation.create({
    data: { nom: "TEST-AVIS-PUBLICS-" + suffixe, secteur_id: secteur.id, statut: "ACTIF" },
    select: { id: true },
  });
  organisationId = organisation.id;

  const site = await prisma.site.create({
    data: { organisation_id: organisationId, nom: "Site avis publics" },
    select: { id: true },
  });
  siteId = site.id;

  const questionnaire = await prisma.questionnaire.create({
    data: {
      organisation_id: organisationId,
      titre: { fr: "Questionnaire avis publics" },
      statut: "ACTIF",
      versions: {
        create: {
          numero: 1,
          publie_le: new Date(),
          questions: {
            create: [{ ordre: 1, type: "ETOILES", libelle: { fr: "Note ?" }, echelle_min: 1, echelle_max: 5 }],
          },
        },
      },
    },
    select: {
      id: true,
      versions: { select: { id: true, questions: { select: { id: true } } } },
    },
  });
  const version = questionnaire.versions[0];
  const question = version?.questions[0];
  if (!version || !question) {
    throw new Error("Questionnaire de test incomplet.");
  }
  questionnaireId = questionnaire.id;
  versionId = version.id;
  questionId = question.id;

  const point = await creerPoint("Table lecture");
  pointId = point.id;
  code = point.code_public;
  codeAccord = (await creerPoint("Table accord")).code_public;
  codeSansAccord = (await creerPoint("Table sans accord")).code_public;

  // Notes 5, 4, 1 et un avis sans note : moyenne 10 / 3 = 3,33 sur 4 avis.
  avecAccord = await creerAvis(5, "Tres bon accueil", true);
  sansAccord = await creerAvis(1, "Service trop lent", false);
  sansCommentaire = await creerAvis(4, null, true);
  await creerAvis(null, null, false);

  responsable = await connecter("RESPONSABLE");
  gestionnaire = await connecter("GESTIONNAIRE");
}, 30000);

afterAll(async () => {
  if (organisationId !== undefined) {
    const filtre = { organisation_id: organisationId };
    await prisma.notification.deleteMany({ where: filtre });
    await prisma.alerte.deleteMany({ where: filtre });
    await prisma.reponse.deleteMany({ where: filtre });
    await prisma.avis.deleteMany({ where: filtre });
    await prisma.auditLog.deleteMany({
      where: { OR: [filtre, { utilisateur_id: { in: utilisateurIds } }] },
    });
    await prisma.session.deleteMany({ where: { utilisateur_id: { in: utilisateurIds } } });
    await prisma.utilisateur.deleteMany({ where: filtre });
    await prisma.scan.deleteMany({ where: filtre });
    await prisma.agregatQuotidien.deleteMany({ where: filtre });
    await prisma.pointContact.deleteMany({ where: filtre });
    await prisma.question.deleteMany({ where: { version: { questionnaire: filtre } } });
    await prisma.questionnaireVersion.deleteMany({ where: { questionnaire: filtre } });
    await prisma.questionnaire.deleteMany({ where: filtre });
    await prisma.site.deleteMany({ where: filtre });
    await prisma.organisation.deleteMany({ where: { id: organisationId } });
  }
  await prisma.$disconnect();
}, 30000);

describe("publication d'un commentaire", () => {
  it("refuse sans le consentement du client (409), meme si le corps pretend le contraire", async () => {
    const reponse = await responsable
      .patch("/api/v1/avis/" + sansAccord + "/publication")
      .send({ publie: true, consentement_publication: true })
      .expect(409);
    expect(reponse.body.code).toBe("CONSENTEMENT_MANQUANT");

    const enBase = await prisma.avis.findUniqueOrThrow({ where: { id: sansAccord } });
    expect(enBase.publie_le).toBeNull();
    expect(enBase.consentement_publication).toBe(false);
  });

  it("refuse un avis sans commentaire (409)", async () => {
    const reponse = await publier(responsable, sansCommentaire, true).expect(409);
    expect(reponse.body.code).toBe("COMMENTAIRE_MANQUANT");
  });

  it("est reservee au responsable (401 sans connexion, 403 pour le gestionnaire)", async () => {
    await request(app)
      .patch("/api/v1/avis/" + avecAccord + "/publication")
      .send({ publie: true })
      .expect(401);
    await publier(gestionnaire, avecAccord, true).expect(403);
  });

  it("affiche puis retire un commentaire autorise, sans jamais montrer les coordonnees", async () => {
    expect((await lirePublics().expect(200)).body.commentaires).toEqual([]);

    const publication = await publier(responsable, avecAccord, true).expect(200);
    expect(publication.body.publie).toBe(true);

    const visible = await lirePublics().expect(200);
    expect(visible.body.commentaires).toEqual([
      {
        id: avecAccord,
        note: 5,
        commentaire: "Tres bon accueil",
        prenom: "Afi",
        publie_le: publication.body.publie_le,
      },
    ]);
    expect(JSON.stringify(visible.body)).not.toContain(TELEPHONE);

    await publier(responsable, avecAccord, false).expect(200);
    expect((await lirePublics().expect(200)).body.commentaires).toEqual([]);
  });
});

describe("note moyenne honnete", () => {
  it("compte tous les avis, quels que soient les commentaires publies", async () => {
    const avant = await lirePublics().expect(200);
    expect(avant.body.note_moyenne).toBe(3.33);
    expect(avant.body.nb_avis).toBe(4);

    await publier(responsable, avecAccord, true).expect(200);
    const apres = await lirePublics().expect(200);
    expect(apres.body.note_moyenne).toBe(3.33);
    expect(apres.body.nb_avis).toBe(4);
  });

  it("donne la meme note que le tableau de bord", async () => {
    // Avec le filtre questionnaire, le tableau de bord calcule directement depuis les avis.
    const tableau = await responsable
      .get("/api/v1/dashboard/kpis?questionnaire=" + questionnaireId)
      .expect(200);
    const publics = await lirePublics().expect(200);

    expect(publics.body.note_moyenne).toBe(tableau.body.indicateurs.note_moyenne);
    expect(publics.body.nb_avis).toBe(tableau.body.indicateurs.nb_avis);
  });
});

describe("consentement a l'envoi d'un avis", () => {
  async function envoyer(codeQr: string, autres: object) {
    const reponse = await request(app)
      .post("/api/v1/public/q/" + codeQr + "/avis")
      .send({
        version_id: versionId,
        langue: "fr",
        reponses: [{ question_id: questionId, valeur: 5 }],
        commentaire: "Merci",
        prenom_affiche: "Kodjo",
        ...autres,
      })
      .expect(201);
    return prisma.avis.findUniqueOrThrow({ where: { id: reponse.body.id } });
  }

  it("enregistre l'accord et le prenom quand la case est cochee", async () => {
    const avis = await envoyer(codeAccord, { consentement_publication: true });
    expect(avis.consentement_publication).toBe(true);
    expect(avis.prenom_affiche).toBe("Kodjo");
    expect(avis.publie_le).toBeNull();
  });

  it("n'enregistre ni accord ni prenom quand la case n'est pas cochee", async () => {
    const avis = await envoyer(codeSansAccord, {});
    expect(avis.consentement_publication).toBe(false);
    expect(avis.prenom_affiche).toBeNull();
  });
});