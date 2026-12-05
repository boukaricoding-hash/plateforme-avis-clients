import { z } from "zod";
import { schemaCodePublic } from "../../avis-public/validations/code-public";

// Validations des commandes : envoi par le client (sans connexion) et traitement par le responsable.
// Le prix n'est JAMAIS lu ici : le telephone envoie seulement des produits et des quantites,
// le serveur recalcule tout a partir du catalogue.

export const STATUTS_COMMANDE = ["NOUVELLE", "EN_PREPARATION", "SERVIE", "ANNULEE"] as const;

export const QUANTITE_MAX = 99;
export const LIGNES_MAX = 50;

// ------------------------------------------------------------
// Client : POST /public/q/:code/commandes
// ------------------------------------------------------------

// Le code du QR code identifie l'organisation et le point de contact (table, comptoir, stand...).
export const schemaCodeCommande = schemaCodePublic;

const ligneEnvoyee = z.object({
  produit_id: z.uuid("Identifiant de produit invalide."),
  quantite: z
    .number({ error: "La quantité doit être un nombre." })
    .int("La quantité doit être un nombre entier.")
    .min(1, "La quantité doit être au moins 1.")
    .max(QUANTITE_MAX, `La quantité ne doit pas dépasser ${QUANTITE_MAX}.`),
});

// Champ facultatif : un champ laisse vide ("") est accepte et devient "non renseigne".
const texteFacultatif = (nomChamp: string, longueurMax: number) =>
  z
    .string({ error: `${nomChamp} doit être un texte.` })
    .trim()
    .max(longueurMax, `${nomChamp} est trop long (${longueurMax} caractères maximum).`)
    .transform((valeur) => (valeur === "" ? undefined : valeur))
    .optional();

const telephoneFacultatif = z
  .string({ error: "Le numéro de téléphone doit être un texte." })
  .trim()
  .transform((valeur) => (valeur === "" ? undefined : valeur))
  .pipe(
    z
      .string()
      .regex(/^[+0-9 ()-]{6,30}$/, "Le numéro de téléphone est invalide.")
      .optional(),
  )
  .optional();

// Objet normal (pas strict) : un champ en trop, par exemple un "prix" ajoute par un tricheur,
// est simplement ignore. Le prix paye est toujours celui du catalogue.
export const schemaCorpsCommande = z.object({
  // Cle unique generee par le telephone : un renvoi avec la meme cle ne cree pas de doublon.
  // Elle est obligatoire : sans elle, une coupure de reseau pourrait creer deux commandes.
  cle_unique: z.uuid("La clé unique est invalide."),

  lignes: z
    .array(ligneEnvoyee, { error: "La liste des produits est invalide." })
    .min(1, "La commande est vide.")
    .max(LIGNES_MAX, `Trop de produits dans la commande (${LIGNES_MAX} maximum).`)
    .refine((lignes) => new Set(lignes.map((ligne) => ligne.produit_id)).size === lignes.length, {
      message: "Un produit apparaît plusieurs fois dans la commande.",
    }),

  // Nom ou numero de table : sert au commercant a retrouver la commande.
  client_nom: texteFacultatif("Le nom", 100),
  client_tel: telephoneFacultatif,
  remarque: texteFacultatif("La remarque", 500),
});

export type CorpsCommande = z.infer<typeof schemaCorpsCommande>;

// ------------------------------------------------------------
// Responsable : GET /commandes, GET /commandes/:id, PATCH /commandes/:id/statut
// ------------------------------------------------------------

export const schemaIdCommande = z.object({
  id: z.uuid("Identifiant de commande invalide."),
});

const date = z.iso.date({ error: "La date doit être au format AAAA-MM-JJ." });

// Filtres de la liste : ?statut=...&point=...&from=...&to=...&page=1&limite=20
// Les noms (from, to, site, point, statut) sont les memes que ceux de la liste des avis.
// Le perimetre du Gestionnaire (ses sites) est applique par le service, jamais par ces filtres.
export const schemaFiltresCommandes = z
  .object({
    statut: z.enum(STATUTS_COMMANDE, { error: "Statut inconnu." }).optional(),
    site: z.uuid("Identifiant de site invalide.").optional(),
    point: z.uuid("Identifiant de point de contact invalide.").optional(),

    // Periode : jours complets, bornes comprises.
    from: date.optional(),
    to: date.optional(),

    page: z.coerce
      .number({ error: "La page doit être un nombre." })
      .int("La page doit être un nombre entier.")
      .min(1, "La page doit être au moins 1.")
      .max(10_000, "La page est trop grande.")
      .default(1),
    limite: z.coerce
      .number({ error: "La limite doit être un nombre." })
      .int("La limite doit être un nombre entier.")
      .min(1, "La limite minimale est 1.")
      .max(100, "La limite maximale est 100.")
      .default(20),
  })
  .refine(
    (filtres) => filtres.from === undefined || filtres.to === undefined || filtres.from <= filtres.to,
    { message: "La date de début doit être avant la date de fin.", path: ["from"] },
  );

export type FiltresCommandes = z.infer<typeof schemaFiltresCommandes>;

// Changement de statut : l'auteur vient de la session, jamais du corps de la requete.
// Les changements permis (par exemple Servie vers Nouvelle) sont controles par le service.
export const schemaChangementStatut = z.strictObject({
  statut: z.enum(STATUTS_COMMANDE, { error: "Statut inconnu." }),
  commentaire: z
    .string({ error: "Le commentaire doit être un texte." })
    .trim()
    .max(500, "Le commentaire ne doit pas dépasser 500 caractères.")
    .transform((valeur) => (valeur === "" ? undefined : valeur))
    .optional(),
});

export type CorpsChangementStatut = z.infer<typeof schemaChangementStatut>;