import { prisma } from "../../../configuration/base-de-donnees";
import { echapperHtml, envoyerEmail } from "../../../utilitaires/envoi-email";
import {
  choisirLangue,
  surUneLigne,
  type ContenuEmail,
  type LangueEmail,
} from "../../alertes/services/email-alerte";

// ------------------------------------------------------------
// E-mail de nouvelle commande
// ------------------------------------------------------------
// Envoye tout de suite aux memes personnes que la cloche, meme a celles qui
// recoivent les alertes d'avis en resume groupe : une commande n'attend pas.
// Chaque notification garde la date d'envoi dans email_envoye_le :
// un meme e-mail ne part jamais deux fois. Les rappels restent dans la cloche.

export type DonneesEmailCommande = {
  langue: string;
  nom: string;
  numero: number;
  site: string;
  pointContact: string | null;
  client: string | null;
  telephone: string | null;
  remarque: string | null;
  lignes: { nom_produit: string; quantite: number; prix_unitaire: number }[];
  total: number;
  // Adresse de la commande dans le tableau de bord.
  lien: string;
};

// Textes de l'e-mail dans chaque langue (les textes affiches gardent leurs accents).
const TEXTES = {
  fr: {
    sujet: "Nouvelle commande n° ",
    bonjour: "Bonjour ",
    intro: "Une nouvelle commande vient d'être reçue.",
    site: "Site : ",
    pointContact: "Point de contact : ",
    client: "Client : ",
    telephone: "Téléphone : ",
    remarque: "Remarque : ",
    produits: "Produits :",
    total: "Total : ",
    pied: "Le paiement se fait sur place.",
    lien: "Voir la commande",
  },
  en: {
    sujet: "New order no. ",
    bonjour: "Hello ",
    intro: "A new order has just been received.",
    site: "Site: ",
    pointContact: "Contact point: ",
    client: "Customer: ",
    telephone: "Phone: ",
    remarque: "Note: ",
    produits: "Products:",
    total: "Total: ",
    pied: "Payment is made on site.",
    lien: "View the order",
  },
} satisfies Record<LangueEmail, Record<string, string>>;

// Adresse de la commande dans le tableau de bord (meme base que les e-mails d'alerte d'avis).
export function construireLienCommande(commandeId: string): string {
  const base = (process.env["TABLEAU_DE_BORD_URL"] ?? "http://localhost:5174").replace(/\/+$/, "");
  return base + "/commandes/" + encodeURIComponent(commandeId);
}

// 4500 devient "4 500 FCFA".
function formaterMontant(montant: number): string {
  return String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA";
}

// Construit le sujet, le texte et la version HTML. Tout texte venant du client ou
// du commercant est mis sur une ligne, puis echappe dans le HTML.
export function construireEmailCommande(donnees: DonneesEmailCommande): ContenuEmail {
  const t = TEXTES[choisirLangue(donnees.langue)];
  const site = surUneLigne(donnees.site);

  const sujet = t.sujet + donnees.numero + " (" + site + ")";

  // Les lignes d'information : on n'ecrit que ce qui existe.
  const informations = [
    { libelle: t.site, valeur: site },
    { libelle: t.pointContact, valeur: donnees.pointContact },
    { libelle: t.client, valeur: donnees.client },
    { libelle: t.telephone, valeur: donnees.telephone },
    { libelle: t.remarque, valeur: donnees.remarque },
  ].flatMap(({ libelle, valeur }) =>
    valeur === null ? [] : [{ libelle, valeur: surUneLigne(valeur) }],
  );

  const produits = donnees.lignes.map(
    (ligne) =>
      ligne.quantite +
      " x " +
      surUneLigne(ligne.nom_produit) +
      " : " +
      formaterMontant(ligne.quantite * ligne.prix_unitaire),
  );
  const total = formaterMontant(donnees.total);

  const texte = [
    t.bonjour + surUneLigne(donnees.nom) + ",",
    "",
    t.intro,
    "",
    ...informations.map((information) => information.libelle + information.valeur),
    "",
    t.produits,
    ...produits,
    "",
    t.total + total,
    "",
    t.lien + " : " + donnees.lien,
    "",
    t.pied,
  ].join("\n");

  const html = [
    "<p>" + t.bonjour + echapperHtml(surUneLigne(donnees.nom)) + ",</p>",
    "<p>" + t.intro + "</p>",
    "<ul>",
    ...informations.map(
      (information) =>
        "<li><strong>" + information.libelle + "</strong>" + echapperHtml(information.valeur) + "</li>",
    ),
    "</ul>",
    "<p><strong>" + t.produits + "</strong></p>",
    "<ul>",
    ...produits.map((produit) => "<li>" + echapperHtml(produit) + "</li>"),
    "</ul>",
    "<p><strong>" + t.total + total + "</strong></p>",
    '<p><a href="' + echapperHtml(donnees.lien) + '">' + t.lien + "</a></p>",
    "<p><small>" + t.pied + "</small></p>",
  ].join("\n");

  return { sujet, texte, html };
}

// Envoie l'e-mail d'une commande aux destinataires de la notification "Nouvelle commande".
// Renvoie le nombre d'e-mails acceptes par le serveur de messagerie.
export async function envoyerEmailsNouvelleCommande(commandeId: string): Promise<number> {
  const commande = await prisma.commande.findUnique({
    where: { id: commandeId },
    select: {
      id: true,
      numero: true,
      client_nom: true,
      client_tel: true,
      remarque: true,
      total: true,
      site: { select: { nom: true } },
      point_contact: { select: { nom: true } },
      lignes: {
        orderBy: { nom_produit: "asc" },
        select: { nom_produit: true, quantite: true, prix_unitaire: true },
      },
    },
  });
  if (!commande) {
    return 0;
  }

  const notifications = await prisma.notification.findMany({
    where: {
      commande_id: commande.id,
      type: "NOUVELLE_COMMANDE",
      email_envoye_le: null,
      utilisateur: { actif: true, supprime_le: null },
    },
    select: {
      id: true,
      utilisateur: { select: { email: true, nom: true, langue: true } },
    },
  });

  let envoyes = 0;

  for (const notification of notifications) {
    // 1. On reserve l'envoi : si un autre traitement l'a deja pris, on passe.
    const reservation = await prisma.notification.updateMany({
      where: { id: notification.id, email_envoye_le: null },
      data: { email_envoye_le: new Date() },
    });
    if (reservation.count === 0) {
      continue;
    }

    // 2. Envoi. Si le serveur refuse, on libere la reservation.
    const contenu = construireEmailCommande({
      langue: notification.utilisateur.langue,
      nom: notification.utilisateur.nom,
      numero: commande.numero,
      site: commande.site.nom,
      pointContact: commande.point_contact?.nom ?? null,
      client: commande.client_nom,
      telephone: commande.client_tel,
      remarque: commande.remarque,
      lignes: commande.lignes,
      total: commande.total,
      lien: construireLienCommande(commande.id),
    });
    const accepte = await envoyerEmail({ a: notification.utilisateur.email, ...contenu });

    if (accepte) {
      envoyes += 1;
    } else {
      await prisma.notification.update({
        where: { id: notification.id },
        data: { email_envoye_le: null },
      });
    }
  }

  return envoyes;
}