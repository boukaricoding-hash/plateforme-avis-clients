import type {
  Commande,
  CorpsChangementStatutCommande,
  FiltresCommandes,
  ReponseChangementStatutCommande,
  ReponseCommande,
  ReponseListeCommandes,
} from '../types/commandes'
import { appeler } from './api'

// Tous les appels des ecrans des commandes (jour 3 du catalogue). Responsable et Gestionnaire :
// le Gestionnaire ne voit que les commandes de ses sites (le serveur applique ce perimetre).
// Les composants n'appellent jamais fetch directement.

// Transforme les filtres en "?a=1&b=2". Les valeurs absentes ou vides sont ignorees.
// Les noms (statut, site, point, from, to, page, limite) sont ceux de l'adresse de l'API.
function construireAdresseListe(filtres: FiltresCommandes): string {
  const adresse = new URLSearchParams()
  for (const [nom, valeur] of Object.entries(filtres)) {
    if (valeur === undefined || valeur === '') {
      continue
    }
    adresse.set(nom, String(valeur))
  }
  const texte = adresse.toString()
  return texte === '' ? '' : `?${texte}`
}

// GET /commandes : une page de commandes (les plus recentes d'abord) et la pagination.
// Le serveur ne garde rien en cache : l'ecran relit la liste toutes les 10 secondes.
export function listerCommandes(filtres: FiltresCommandes): Promise<ReponseListeCommandes> {
  return appeler<ReponseListeCommandes>(`/commandes${construireAdresseListe(filtres)}`)
}

// GET /commandes/:id : la fiche complete (lignes, historique).
// 404 si la commande n'existe pas, vient d'une autre organisation ou est hors du perimetre.
export async function lireCommande(id: string): Promise<Commande> {
  const reponse = await appeler<ReponseCommande>(`/commandes/${encodeURIComponent(id)}`)
  return reponse.commande
}

// PATCH /commandes/:id/statut : change le statut. Le commentaire est facultatif.
// L'auteur est celui de la session. Une commande Servie ou Annulee ne change plus.
// Erreurs 409 : STATUT_INCHANGE, CHANGEMENT_STATUT_INTERDIT, CONFLIT_STATUT
// (quelqu'un vient de changer le statut : recharger la commande puis recommencer).
export function changerStatutCommande(
  id: string,
  corps: CorpsChangementStatutCommande,
): Promise<ReponseChangementStatutCommande> {
  return appeler<ReponseChangementStatutCommande>(`/commandes/${encodeURIComponent(id)}/statut`, {
    method: 'PATCH',
    body: JSON.stringify(corps),
  })
}