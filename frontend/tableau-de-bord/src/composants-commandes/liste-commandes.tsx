import { Link } from 'react-router'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import type { LigneCommande, ReponseListeCommandes } from '../types/commandes'
import { formaterDateHeure } from '../utilitaires/periodes'
import { formaterPrix } from '../utilitaires/prix'
import { estStatutFinalCommande } from '../utilitaires/statuts-commandes'
import { PastilleStatutCommande } from './pastille-statut-commande'

// Liste des commandes de l'ecran des commandes (jour 3) : une carte par commande, les plus
// recentes d'abord (l'ordre vient du serveur), et la pagination en dessous.
// - chaque carte est un lien vers la fiche (/commandes/<id>) et montre : le numero, la pastille
//   du statut, le nom ou la table donne par le client, le point de contact et le site, le nombre
//   d'articles, la date et l'heure, le total en FCFA, et le nombre de rappels envoyes tant que
//   la commande n'est ni Servie ni Annulee ;
// - la liste est actualisee toute seule toutes les 10 secondes (hook utiliserCommandes) : les
//   anciennes cartes restent affichees pendant le rechargement ;
// - si une actualisation echoue alors que des commandes sont deja affichees, elles restent a
//   l'ecran avec un avertissement et un bouton "Reessayer" ; sans aucune commande a afficher,
//   un message d'erreur remplace la liste ;
// - deux textes pour une liste vide : aucune commande du tout, ou aucune avec ces filtres.
// Ce composant n'appelle pas l'API : tout vient de utiliserCommandes, via la page.

type Proprietes = {
  // La derniere reponse de l'API ; null tant qu'elle n'est pas arrivee.
  reponse: ReponseListeCommandes | null
  chargementInitial: boolean
  // Erreur du dernier chargement (null = tout va bien).
  erreur: ErreurService | null
  surReessayer: () => void
  // Vrai si au moins un filtre est en place (change le texte de la liste vide).
  filtresActifs: boolean
  surChangerPage: (page: number) => void
}

type Traduire = ValeurContexteLangue['t']

// Separateur entre deux informations d'une meme ligne (point median entoure d'espaces).
const SEPARATEUR = ' \u00b7 '

const CLASSE_BOUTON =
  'min-h-11 rounded-md border border-bordure-champ bg-fond px-3 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'

// Message d'echec du chargement : reseau, droits ou erreur generale.
function texteErreur(erreur: ErreurService, t: Traduire): string {
  if (erreur.statut === 0) {
    return t('commun.erreurReseau')
  }
  if (erreur.statut === 403) {
    return t('commandes.liste.erreurDroits')
  }
  return t('commandes.liste.erreur')
}

// "1 article" ou "3 articles".
function texteArticles(nombre: number, t: Traduire): string {
  return nombre === 1
    ? t('commandes.liste.articleUn')
    : t('commandes.liste.articlesPlusieurs', { nombre })
}

// "1 rappel envoye" ou "2 rappels envoyes".
function texteRappels(nombre: number, t: Traduire): string {
  return nombre === 1
    ? t('commandes.liste.rappelUn')
    : t('commandes.liste.rappelsPlusieurs', { nombre })
}

type PropsCarte = {
  commande: LigneCommande
}

function CarteCommande({ commande }: PropsCarte) {
  const { t, langue } = utiliserLangue()

  const afficherRappels = !estStatutFinalCommande(commande.statut) && commande.nombre_rappels > 0
  const lieu =
    commande.point_contact === null
      ? commande.site.nom
      : `${commande.point_contact.nom}${SEPARATEUR}${commande.site.nom}`

  return (
    <li>
      <Link
        to={`/commandes/${commande.id}`}
        className="flex flex-col gap-2 rounded-lg border border-bordure bg-surface p-3 transition-colors hover:bg-surface-douce"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-base font-semibold text-texte">
            {t('commandes.liste.numero', { numero: commande.numero })}
          </span>
          <PastilleStatutCommande statut={commande.statut} />
        </span>

        <span className="text-sm text-texte">
          {commande.client_nom !== null ? commande.client_nom : t('commandes.liste.clientAnonyme')}
        </span>
        <span className="text-xs text-texte-secondaire">
          {commande.point_contact === null ? `${t('commandes.liste.sansPoint')}${SEPARATEUR}${lieu}` : lieu}
        </span>

        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-texte-secondaire">
            {`${texteArticles(commande.nombre_articles, t)}${SEPARATEUR}${formaterDateHeure(commande.cree_le, langue)}`}
          </span>
          <span className="text-base font-semibold text-texte">
            {formaterPrix(commande.total, langue)}
          </span>
        </span>

        {afficherRappels && (
          <span className="text-xs text-texte-secondaire">
            {texteRappels(commande.nombre_rappels, t)}
          </span>
        )}
      </Link>
    </li>
  )
}

export function ListeCommandes({
  reponse,
  chargementInitial,
  erreur,
  surReessayer,
  filtresActifs,
  surChangerPage,
}: Proprietes) {
  const { t } = utiliserLangue()

  const message = erreur === null ? null : texteErreur(erreur, t)
  const commandes = reponse === null ? null : reponse.commandes
  const pagination = reponse === null ? null : reponse.pagination

  return (
    <section className="flex flex-col gap-3">
      {pagination !== null && (
        <p aria-live="polite" className="m-0 text-sm text-texte-secondaire">
          {t('commandes.liste.resultats', { total: pagination.total })}
        </p>
      )}

      {message !== null && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="m-0 text-sm text-erreur">
            {commandes === null ? message : `${t('commandes.liste.avertissement')} ${message}`}
          </p>
          <button type="button" onClick={surReessayer} className={CLASSE_BOUTON}>
            {t('commun.reessayer')}
          </button>
        </div>
      )}

      {chargementInitial && (
        <p role="status" className="m-0 text-sm text-texte-secondaire">
          {t('commun.chargement')}
        </p>
      )}

      {commandes !== null && commandes.length === 0 && (
        <p className="m-0 rounded-lg border border-bordure bg-surface p-4 text-sm text-texte-secondaire">
          {filtresActifs ? t('commandes.liste.videFiltres') : t('commandes.liste.vide')}
        </p>
      )}

      {commandes !== null && commandes.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
          {commandes.map((commande) => (
            <CarteCommande key={commande.id} commande={commande} />
          ))}
        </ul>
      )}

      {pagination !== null && pagination.pages > 1 && (
        <nav
          aria-label={t('commandes.liste.pagination')}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => surChangerPage(pagination.page - 1)}
            className={CLASSE_BOUTON}
          >
            {t('commandes.liste.pagePrecedente')}
          </button>
          <span className="text-sm text-texte-secondaire">
            {t('commandes.liste.pageSur', { page: pagination.page, pages: pagination.pages })}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.pages}
            onClick={() => surChangerPage(pagination.page + 1)}
            className={CLASSE_BOUTON}
          >
            {t('commandes.liste.pageSuivante')}
          </button>
        </nav>
      )}
    </section>
  )
}