import type { StatutCommande } from '../types/commandes'
import { CLASSE_BASE_PASTILLE } from './statuts-avis'

// Statuts et pastilles des ecrans des commandes (jour 3 du catalogue).
// Meme forme de pastille que les avis (CLASSE_BASE_PASTILLE) : une pastille garde le meme aspect partout.
// La couleur ne suffit jamais seule : chaque statut a aussi son texte (commandes.statuts.*).
// La liste des 4 statuts (STATUTS_COMMANDE) est dans types/commandes.ts, dans l'ordre du traitement.

// Les classes Tailwind sont ecrites en entier : Tailwind ne trouve pas celles qu'on assemble.
// - NOUVELLE : pastille pleine, c'est la commande qui attend une reponse ;
// - EN_PREPARATION : bleu (info) ;
// - SERVIE : vert (succes) ;
// - ANNULEE : gris discret, comme un avis ignore.
const CLASSES_STATUT_COMMANDE: Record<StatutCommande, string> = {
  NOUVELLE: 'border-principale bg-principale text-texte-sur-principale',
  EN_PREPARATION: 'border-info bg-surface text-info',
  SERVIE: 'border-succes bg-surface text-succes',
  ANNULEE: 'border-bordure bg-surface text-texte-discret',
}

// Meme liste que TRANSITIONS_PERMISES du backend (le serveur refuse les autres avec un 409
// CHANGEMENT_STATUT_INTERDIT). Une commande Servie ou Annulee ne change plus.
const TRANSITIONS_COMMANDE: Record<StatutCommande, readonly StatutCommande[]> = {
  NOUVELLE: ['EN_PREPARATION', 'SERVIE', 'ANNULEE'],
  EN_PREPARATION: ['SERVIE', 'ANNULEE'],
  SERVIE: [],
  ANNULEE: [],
}

// Classes completes de la pastille d'un statut de commande.
export function classePastilleStatutCommande(statut: StatutCommande): string {
  return `${CLASSE_BASE_PASTILLE} ${CLASSES_STATUT_COMMANDE[statut]}`
}

// Cle du texte du statut, a donner a t() : "Nouvelle", "En preparation", "Servie" ou "Annulee".
export function cleTexteStatutCommande(statut: StatutCommande): string {
  return `commandes.statuts.${statut}`
}

// Cle du texte du bouton qui fait passer la commande a ce statut, a donner a t() :
// "Passer en preparation", "Marquer comme servie" ou "Annuler la commande".
// Nouvelle n'a pas de bouton : on ne revient jamais a ce statut.
export function cleTexteActionStatutCommande(statut: StatutCommande): string {
  return `commandes.actions.${statut}`
}

// Statuts que l'on peut choisir depuis le statut actuel (dans l'ordre du traitement).
// Liste vide : la commande est terminee, aucun bouton.
export function statutsSuivantsCommande(statut: StatutCommande): readonly StatutCommande[] {
  return TRANSITIONS_COMMANDE[statut]
}

// Vrai pour Servie et Annulee : la commande est terminee et les rappels sont arretes.
export function estStatutFinalCommande(statut: StatutCommande): boolean {
  return TRANSITIONS_COMMANDE[statut].length === 0
}