import { prisma } from "../../../configuration/base-de-donnees";
import { empreinteJeton } from "../../authentification/services/sessions";
import type { CorpsAvis } from "../validations/avis";
import type { ErreurChamp } from "./creer-avis";

// Notes par produit (etape "Que souhaitez-vous noter ?" du questionnaire).
// Un produit ne peut etre note que s'il figure dans une commande que le client prouve avoir passee :
// le telephone renvoie le jeton de suivi recu a la commande, on n'en garde que l'empreinte en base.
// Rien n'est ecrit ici : le service renvoie les lignes pretes a enregistrer, et creerAvis les ecrit
// dans la meme operation que l'avis. Si un seul produit est refuse, tout l'avis est refuse.

// Une commande de plus de 7 jours ne permet plus de noter ses produits.
export const AGE_MAX_COMMANDE_JOURS = 7;

const MS_JOUR = 24 * 60 * 60 * 1000;

// Meme message pour un jeton inconnu, d'une autre organisation, annule ou trop ancien :
// on ne dit jamais a un inconnu si un jeton existe.
const MESSAGE_COMMANDE_INTROUVABLE = "Commande introuvable ou trop ancienne.";

export type NoteProduitAEnregistrer = {
  organisation_id: string;
  commande_id: string;
  produit_id: string;
  note: number;
};

export type ResultatNotesProduits =
  | { etat: "ok"; notes: NoteProduitAEnregistrer[] }
  | { etat: "invalide"; erreurs: ErreurChamp[] };

function invalide(champ: string, message: string): ResultatNotesProduits {
  return { etat: "invalide", erreurs: [{ champ, message }] };
}

// Verifie les produits notes et renvoie les lignes a enregistrer.
// organisationId vient toujours du QR code, jamais du telephone.
// maintenant : parametre utile pour les tests (age de la commande).
export async function verifierNotesProduits(
  organisationId: string,
  corps: Pick<CorpsAvis, "produits" | "jeton_commande">,
  maintenant: Date = new Date(),
): Promise<ResultatNotesProduits> {
  const produits = corps.produits ?? [];
  if (produits.length === 0) {
    return { etat: "ok", notes: [] };
  }

  if (corps.jeton_commande === undefined) {
    return invalide("jeton_commande", "Un jeton de commande est necessaire pour noter des produits.");
  }

  const commande = await prisma.commande.findUnique({
    where: { jeton_suivi_hash: empreinteJeton(corps.jeton_commande) },
    select: {
      id: true,
      organisation_id: true,
      statut: true,
      cree_le: true,
      lignes: { select: { produit_id: true } },
      avis_produits: { select: { produit_id: true } },
    },
  });

  const limite = new Date(maintenant.getTime() - AGE_MAX_COMMANDE_JOURS * MS_JOUR);
  if (
    commande === null ||
    commande.organisation_id !== organisationId ||
    commande.statut === "ANNULEE" ||
    commande.cree_le < limite
  ) {
    return invalide("jeton_commande", MESSAGE_COMMANDE_INTROUVABLE);
  }

  const commandes = new Set(commande.lignes.map((ligne: { produit_id: string }) => ligne.produit_id));
  const dejaNotes = new Set(commande.avis_produits.map((note: { produit_id: string }) => note.produit_id));

  const erreurs: ErreurChamp[] = [];
  const notes: NoteProduitAEnregistrer[] = [];
  for (const produit of produits) {
    const champ = `produits.${produit.produit_id}`;
    if (!commandes.has(produit.produit_id)) {
      erreurs.push({ champ, message: "Ce produit ne figure pas dans la commande." });
      continue;
    }
    if (dejaNotes.has(produit.produit_id)) {
      erreurs.push({ champ, message: "Ce produit a deja ete note pour cette commande." });
      continue;
    }
    notes.push({
      organisation_id: organisationId,
      commande_id: commande.id,
      produit_id: produit.produit_id,
      note: produit.note,
    });
  }

  if (erreurs.length > 0) {
    return { etat: "invalide", erreurs };
  }
  return { etat: "ok", notes };
}