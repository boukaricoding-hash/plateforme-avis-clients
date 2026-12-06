import { utiliserLangue } from '../hooks/utiliser-langue'
import type { StatutCommande } from '../types/commandes'
import {
  classePastilleStatutCommande,
  cleTexteStatutCommande,
} from '../utilitaires/statuts-commandes'

type Proprietes = {
  statut: StatutCommande
}

// Pastille du statut d'une commande (Nouvelle, En preparation, Servie, Annulee).
// Meme aspect que la pastille du statut d'un avis. Le statut est toujours ecrit en toutes
// lettres : la couleur seule ne suffit pas a le comprendre.
// Utilisee dans la liste des commandes, la fiche d'une commande et son historique.
export function PastilleStatutCommande({ statut }: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <span className={classePastilleStatutCommande(statut)}>
      {t(cleTexteStatutCommande(statut))}
    </span>
  )
}