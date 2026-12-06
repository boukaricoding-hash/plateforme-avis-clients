import { Link } from 'react-router'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import type { LigneAvis, ReponseListeAvis } from '../types/avis'
import { formaterDateHeure, formaterNombre } from '../utilitaires/periodes'

// Liste des avis publies (page des avis publies, jour 3 du catalogue) : les commentaires que le
// responsable a choisi d'afficher sur la page publique du QR code, les plus recents d'abord
// (l'ordre vient du serveur), et la pagination en dessous.
// - chaque carte montre : le prenom donne par le client (ou "Client anonyme"), la note, un
//   extrait du commentaire, la date de l'avis, le lieu, et la date d'affichage public ;
// - chaque carte est un lien vers la fiche de l'avis (/avis/<id>) : c'est la que se retire un
//   commentaire de la page publique (bouton de publication) ;
// - jamais de coordonnees du client dans cette liste ;
// - si le chargement echoue, un message d'erreur et un bouton "Reessayer" remplacent la liste ;
// - trois cas pour une liste vide : aucun avis publie, ou une page trop grande (adresse tapee a
//   la main : total superieur a zero mais aucun avis), avec un bouton pour revenir a la derniere page.
// Ce composant n'appelle pas l'API : tout vient de utiliserAvisPublies, via la page.

type Proprietes = {
  // La derniere reponse de l'API ; null tant qu'elle n'est pas arrivee.
  reponse: ReponseListeAvis | null
  chargementInitial: boolean
  // Erreur du dernier chargement (null = tout va bien).
  erreur: ErreurService | null
  surReessayer: () => void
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
    return t('avisPublies.liste.erreurDroits')
  }
  return t('avisPublies.liste.erreur')
}

type PropsCarte = {
  avis: LigneAvis
}

function CarteAvisPublie({ avis }: PropsCarte) {
  const { t, langue } = utiliserLangue()

  return (
    <li>
      <Link
        to={`/avis/${avis.id}`}
        className="flex h-full flex-col gap-2 rounded-lg border border-bordure bg-surface p-3 transition-colors hover:bg-surface-douce"
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-base font-semibold text-texte">
            {avis.prenom_affiche !== null ? avis.prenom_affiche : t('avisPublies.liste.anonyme')}
          </span>
          <span className="text-sm font-semibold text-texte">
            {avis.note_globale === null
              ? t('avis.sansNote')
              : t('avis.noteSur5', { note: formaterNombre(avis.note_globale, langue) })}
          </span>
        </span>

        <span className="break-words text-sm text-texte">
          {avis.commentaire_extrait !== null ? avis.commentaire_extrait : t('avisPublies.liste.sansCommentaire')}
        </span>

        <span className="text-xs text-texte-secondaire">
          {`${formaterDateHeure(avis.soumis_le, langue)}${SEPARATEUR}${t('avis.lieu', { point: avis.point_contact.nom, site: avis.site.nom })}`}
        </span>

        {avis.publie_le !== null && (
          <span className="text-xs text-texte-secondaire">
            {t('avisPublies.liste.publieLe', { date: formaterDateHeure(avis.publie_le, langue) })}
          </span>
        )}

        <span className="text-xs font-medium text-principale underline">
          {t('avisPublies.liste.voirFiche')}
        </span>
      </Link>
    </li>
  )
}

export function ListeAvisPublies({
  reponse,
  chargementInitial,
  erreur,
  surReessayer,
  surChangerPage,
}: Proprietes) {
  const { t } = utiliserLangue()

  const message = erreur === null ? null : texteErreur(erreur, t)
  const avis = reponse === null ? null : reponse.avis
  const pagination = reponse === null ? null : reponse.pagination

  // Page trop grande : des avis existent, mais pas sur cette page.
  const pageTropGrande =
    avis !== null && pagination !== null && avis.length === 0 && pagination.total > 0

  return (
    <section className="flex flex-col gap-3">
      {pagination !== null && (
        <p aria-live="polite" className="m-0 text-sm text-texte-secondaire">
          {t('avisPublies.liste.resultats', { total: pagination.total })}
        </p>
      )}

      {message !== null && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="m-0 text-sm text-erreur">
            {message}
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

      {avis !== null && avis.length === 0 && !pageTropGrande && (
        <p className="m-0 rounded-lg border border-bordure bg-surface p-4 text-sm text-texte-secondaire">
          {t('avisPublies.liste.vide')}
        </p>
      )}

      {pageTropGrande && pagination !== null && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-bordure bg-surface p-4">
          <p className="m-0 text-sm text-texte-secondaire">{t('avisPublies.liste.pageTropGrande')}</p>
          <button
            type="button"
            onClick={() => surChangerPage(pagination.pages)}
            className={CLASSE_BOUTON}
          >
            {t('avisPublies.liste.derniere')}
          </button>
        </div>
      )}

      {avis !== null && avis.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
          {avis.map((ligne) => (
            <CarteAvisPublie key={ligne.id} avis={ligne} />
          ))}
        </ul>
      )}

      {pagination !== null && pagination.pages > 1 && !pageTropGrande && (
        <nav
          aria-label={t('avisPublies.liste.pagination')}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => surChangerPage(pagination.page - 1)}
            className={CLASSE_BOUTON}
          >
            {t('avisPublies.liste.pagePrecedente')}
          </button>
          <span className="text-sm text-texte-secondaire">
            {t('avisPublies.liste.pageSur', { page: pagination.page, pages: pagination.pages })}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.pages}
            onClick={() => surChangerPage(pagination.page + 1)}
            className={CLASSE_BOUTON}
          >
            {t('avisPublies.liste.pageSuivante')}
          </button>
        </nav>
      )}
    </section>
  )
}