import { utiliserLangue } from '../hooks/utiliser-langue'
import type { SuiviCommande } from '../types/commandes'
import { formaterDateHeure } from '../utilitaires/periodes'
import { PastilleStatutCommande } from './pastille-statut-commande'

// Historique d'une commande (jour 3) : qui a fait quoi, et quand, du plus recent au plus ancien
// (l'ordre vient de l'API et du hook, ce composant ne trie pas). Toutes les lignes sont montrees.
// Une ligne = un evenement, ecrit en toutes lettres (la couleur ne suffit jamais seule) :
// - creation de la commande (pas d'ancien statut) : "Commande passee" et son statut de depart ;
// - changement de statut : ancien statut, fleche, nouveau statut, avec les pastilles ;
// - note : le texte de la note.
// Le commentaire joint a un changement de statut est affiche sous la ligne.
// L'auteur vient de la session : s'il est null, la ligne ne vient pas d'un utilisateur de
// l'organisation (c'est le client qui a passe la commande) et on ecrit "le client", sans inventer un nom.
// Ce composant n'appelle pas l'API : il affiche les lignes deja chargees.

type Proprietes = {
  suivis: SuiviCommande[]
}

type PropsLigne = {
  suivi: SuiviCommande
}

function LigneHistorique({ suivi }: PropsLigne) {
  const { t, langue } = utiliserLangue()

  const commentaire = suivi.commentaire?.trim() ?? ''
  const auteur = suivi.utilisateur === null ? t('commandes.historique.client') : suivi.utilisateur.nom

  let titre: string
  if (suivi.type === 'NOTE') {
    titre = t('commandes.historique.note')
  } else if (suivi.ancien_statut === null) {
    titre = t('commandes.historique.creation')
  } else {
    titre = t('commandes.historique.changementStatut')
  }

  return (
    <li className="flex flex-col gap-1 rounded-md border border-bordure bg-fond p-3">
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-texte">{titre}</span>
        <time dateTime={suivi.cree_le} className="text-xs text-texte-secondaire">
          {`${formaterDateHeure(suivi.cree_le, langue)} \u00b7 ${t('commandes.historique.par', { auteur })}`}
        </time>
      </p>

      {suivi.type === 'CHANGEMENT_STATUT' && suivi.nouveau_statut !== null && (
        <p className="m-0 flex flex-wrap items-center gap-2">
          {suivi.ancien_statut !== null && (
            <>
              <PastilleStatutCommande statut={suivi.ancien_statut} />
              <span aria-hidden="true" className="text-sm text-texte-secondaire">
                {'\u2192'}
              </span>
            </>
          )}
          <PastilleStatutCommande statut={suivi.nouveau_statut} />
        </p>
      )}

      {commentaire !== '' && (
        <p className="m-0 whitespace-pre-line break-words text-sm text-texte-secondaire">
          {commentaire}
        </p>
      )}
    </li>
  )
}

export function HistoriqueCommande({ suivis }: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <section
      aria-labelledby="titre-historique-commande"
      className="flex flex-col gap-3 rounded-lg border border-bordure bg-surface p-4"
    >
      <h3 id="titre-historique-commande" className="m-0 text-base font-semibold text-texte">
        {t('commandes.historique.titre')}
      </h3>
      {suivis.length === 0 ? (
        <p className="m-0 text-sm text-texte-discret">{t('commandes.historique.aucun')}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {suivis.map((suivi) => (
            <LigneHistorique key={suivi.id} suivi={suivi} />
          ))}
        </ol>
      )}
    </section>
  )
}