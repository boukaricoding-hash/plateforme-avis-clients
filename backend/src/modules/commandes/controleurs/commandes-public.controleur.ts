import type { Request, Response } from "express";
import { creerCommande, type EtatErreurQrCommande } from "../services/creer-commande";
import { schemaCodeCommande, schemaCorpsCommande } from "../validations/commandes";

// Une erreur claire par situation : l'application du client choisit la page a afficher avec "code".
const ERREURS: Record<EtatErreurQrCommande, { statut: number; code: string; message: string }> = {
  qr_inconnu: { statut: 404, code: "QR_INCONNU", message: "Ce QR code n'existe pas." },
  qr_desactive: { statut: 410, code: "QR_DESACTIVE", message: "Ce QR code est désactivé." },
  organisation_suspendue: {
    statut: 403,
    code: "ORGANISATION_SUSPENDUE",
    message: "Ce service est momentanément indisponible.",
  },
  catalogue_inactif: {
    statut: 409,
    code: "CATALOGUE_INACTIF",
    message: "Les commandes ne sont pas disponibles pour le moment.",
  },
};

function repondreErreur(res: Response, etat: EtatErreurQrCommande): void {
  const erreur = ERREURS[etat];
  res.status(erreur.statut).json({ code: erreur.code, message: erreur.message, details: null });
}

// POST /public/q/:code/commandes
// Corps : { "cle_unique": "<uuid>", "lignes": [{ "produit_id": "<uuid>", "quantite": 2 }],
//           "client_nom": "Table 4", "client_tel": "...", "remarque": "..." }
// Le prix n'est jamais lu : le serveur le recalcule a partir du catalogue.
export async function creerUneCommandePublique(req: Request, res: Response): Promise<void> {
  // La reponse contient le jeton de suivi : on interdit toute mise en cache.
  res.set("Cache-Control", "no-store");

  // 1. Code du QR : un code mal forme recoit la meme reponse qu'un code inconnu.
  const lectureCode = schemaCodeCommande.safeParse(req.params);
  if (!lectureCode.success) return repondreErreur(res, "qr_inconnu");

  // 2. Forme du corps envoye par le telephone.
  const lectureCorps = schemaCorpsCommande.safeParse(req.body ?? {});
  if (!lectureCorps.success) {
    res.status(400).json({
      code: "COMMANDE_INVALIDE",
      message: "Les informations envoyées sont invalides.",
      details: lectureCorps.error.issues.map((probleme) => ({
        champ: probleme.path.join("."),
        message: probleme.message,
      })),
    });
    return;
  }

  // 3. QR code valide, catalogue actif, produits disponibles, prix recalcules, enregistrement.
  const resultat = await creerCommande(lectureCode.data.code, lectureCorps.data);

  if (resultat.etat === "invalide") {
    res.status(400).json({
      code: "COMMANDE_INVALIDE",
      message: "Certains produits ne peuvent pas être commandés.",
      details: resultat.erreurs,
    });
    return;
  }
  if (resultat.etat !== "ok") return repondreErreur(res, resultat.etat);

  // 4. Reponse. Le jeton de suivi n'est donne qu'a la creation (null si la commande existait deja).
  // 201 pour une nouvelle commande, 200 pour un renvoi avec la meme cle unique.
  const { jeton_suivi, ...commande } = resultat.commande;
  res.status(resultat.deja_existante ? 200 : 201).json({ commande, jeton_suivi });
}