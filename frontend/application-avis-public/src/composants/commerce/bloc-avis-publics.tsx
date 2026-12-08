import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CommentairePublic, ReponseAvisPublics } from '../../types/commerce-public'

type Proprietes = {
  avis: ReponseAvisPublics
}

// Couleurs de la pastille d'initiale (assez sombres pour une lettre blanche).
const COULEURS_PASTILLE = ['#5f7787', '#9a5038', '#4f7a5b', '#7b5d96', '#8f6420']

// "4,3" en francais, "4.3" en anglais : une decimale au plus. Les notes sont sur 5.
function formaterNote(note: number, langue: string): string {
  return new Intl.NumberFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(note)
}

// Date de publication dans la langue choisie ("8 déc. 2026"), vide si la date est invalide.
function formaterDate(dateIso: string, langue: string): string {
  const date = new Date(dateIso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Intl.DateTimeFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
  }).format(date)
}

// Une couleur stable par commentaire : la meme pastille a chaque affichage.
function couleurPastille(id: string): string {
  let somme = 0
  for (const caractere of id) {
    somme += caractere.charCodeAt(0)
  }
  return COULEURS_PASTILLE[somme % COULEURS_PASTILLE.length] ?? COULEURS_PASTILLE[0]!
}

// Etoile de la note. "plein" : etoile coloree, sinon etoile pale.
function Etoile({ taille, plein = true }: { taille: string; plein?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`${taille} ${plein ? 'text-decor' : 'text-surface-douce'}`}
    >
      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  )
}

// Cinq petites etoiles : la note arrondie est coloree, le reste est pale.
function EtoilesCommentaire({ note }: { note: number }) {
  const { t, langue } = utiliserLangue()
  const arrondie = Math.round(note)

  return (
    <span
      role="img"
      aria-label={t('commerce.noteSurCinq', { note: formaterNote(note, langue) })}
      className="flex shrink-0 items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((rang) => (
        <Etoile key={rang} taille="h-3.5 w-3.5" plein={rang <= arrondie} />
      ))}
    </span>
  )
}

// Un commentaire publie : pastille d'initiale, prenom, etoiles, texte et date.
// Le bas de la carte est en papier dechire (classes dans index.css).
function Commentaire({ commentaire }: { commentaire: CommentairePublic }) {
  const { t, langue } = utiliserLangue()
  const nom = commentaire.prenom ?? t('commerce.clientAnonyme')
  const initiale = Array.from(nom.trim())[0]?.toUpperCase() ?? '?'
  const date = formaterDate(commentaire.publie_le, langue)

  return (
    <li className="carte-dechiree-ombre relative w-64 shrink-0 snap-center first:ml-auto last:mr-auto">
      <span
        aria-hidden="true"
        style={{ backgroundColor: couleurPastille(commentaire.id) }}
        className="absolute -top-5 left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-surface text-lg font-bold text-white shadow-doux"
      >
        {initiale}
      </span>

      <div className="carte-dechiree flex min-h-36 flex-col gap-2 bg-surface px-4 pb-7 pt-8">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-bold text-texte">{nom}</span>
          {commentaire.note !== null && <EtoilesCommentaire note={commentaire.note} />}
        </div>

        <p className="whitespace-pre-line break-words text-sm leading-5 text-texte">
          {commentaire.commentaire}
        </p>

        {date !== '' && <p className="mt-auto text-xs text-texte-secondaire">{date}</p>}
      </div>
    </li>
  )
}

// Note moyenne, nombre d'avis et commentaires publies, affiches sur l'ecran de choix.
// La note et le nombre portent sur tous les avis ; seuls les commentaires sont choisis par le responsable.
// Les commentaires defilent de gauche a droite quand ils sont nombreux.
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
            <Etoile taille="h-5 w-5" />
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
        <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-4 pt-6 text-left [scrollbar-width:thin]">
          {avis.commentaires.map((commentaire) => (
            <Commentaire key={commentaire.id} commentaire={commentaire} />
          ))}
        </ul>
      )}
    </section>
  )
}