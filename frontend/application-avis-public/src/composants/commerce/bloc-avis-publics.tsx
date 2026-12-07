import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CommentairePublic, ReponseAvisPublics } from '../../types/commerce-public'

type Proprietes = {
  avis: ReponseAvisPublics
}

// "4,3" en francais, "4.3" en anglais : une decimale au plus. Les notes sont sur 5.
function formaterNote(note: number, langue: string): string {
  return new Intl.NumberFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(note)
}

// Etoile de la note.
function Etoile() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-decor">
      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  )
}

// Un commentaire publie : le texte, puis le prenom choisi et la note.
function Commentaire({ commentaire }: { commentaire: CommentairePublic }) {
  const { t, langue } = utiliserLangue()

  return (
    <li className="rounded-[var(--rayon-lg)] border border-bordure bg-surface p-3 shadow-doux">
      <p className="whitespace-pre-line break-words text-sm leading-5 text-texte">
        {commentaire.commentaire}
      </p>
      <p className="mt-2 flex items-center justify-between gap-3 text-sm text-texte-secondaire">
        <span className="min-w-0 truncate font-semibold">
          {commentaire.prenom ?? t('commerce.clientAnonyme')}
        </span>
        {commentaire.note !== null && (
          <span className="shrink-0">
            {t('commerce.noteSurCinq', { note: formaterNote(commentaire.note, langue) })}
          </span>
        )}
      </p>
    </li>
  )
}

// Note moyenne, nombre d'avis et commentaires publies, affiches sur l'ecran de choix.
// La note et le nombre portent sur tous les avis ; seuls les commentaires sont choisis par le responsable.
// Rien ne s'affiche tant qu'il n'y a aucun avis.
export function BlocAvisPublics({ avis }: Proprietes) {
  const { t, langue } = utiliserLangue()

  if (avis.nb_avis === 0) {
    return null
  }

  return (
    <section aria-label={t('commerce.avisClients')} className="flex w-full flex-col gap-3">
      <p className="flex flex-wrap items-center justify-center gap-2 text-texte">
        {avis.note_moyenne !== null && (
          <>
            <Etoile />
            <span className="text-lg font-bold">
              {t('commerce.noteSurCinq', { note: formaterNote(avis.note_moyenne, langue) })}
            </span>
          </>
        )}
        <span className="text-sm text-texte-secondaire">
          {t('commerce.nombreAvis', { nombre: avis.nb_avis })}
        </span>
      </p>

      {avis.commentaires.length > 0 && (
        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto text-left">
          {avis.commentaires.map((commentaire) => (
            <Commentaire key={commentaire.id} commentaire={commentaire} />
          ))}
        </ul>
      )}
    </section>
  )
}