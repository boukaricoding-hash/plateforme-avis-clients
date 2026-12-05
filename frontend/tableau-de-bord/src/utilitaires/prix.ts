import type { Langue } from '../types/langue'

// Affichage des prix du catalogue et des totaux des commandes (jour 3 du catalogue).
// Les prix sont des nombres entiers en FCFA, calcules et gardes par le serveur : ce fichier
// sert seulement a les afficher, jamais a les calculer. Un seul endroit a regler pour le format.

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