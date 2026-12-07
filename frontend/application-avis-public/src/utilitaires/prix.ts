import type { Langue } from '../types/avis-public'

// Affichage des prix du catalogue, du panier et du total d'une commande.
// Les prix sont des nombres entiers en FCFA. Ce fichier sert seulement a les afficher,
// jamais a les calculer pour la commande : le serveur recalcule toujours le prix.
// Meme format que le tableau de bord, pour que le client et le responsable voient la meme chose.

const DEVISE = 'FCFA'

// Espace insecable : le montant et la devise ne sont jamais separes par un retour a la ligne.
const ESPACE_INSECABLE = '\u00a0'

// "1 500 FCFA" en francais, "1,500 FCFA" en anglais. Pas de decimales : le FCFA n'en a pas.
export function formaterPrix(montant: number, langue: Langue): string {
  const nombre = new Intl.NumberFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: 0,
  }).format(montant)
  return `${nombre}${ESPACE_INSECABLE}${DEVISE}`
}