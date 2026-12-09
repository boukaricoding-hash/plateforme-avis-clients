import { utiliserLangue } from '../../hooks/utiliser-langue'

// "4,6" en francais, "4.6" en anglais : une decimale au plus. Les notes sont sur 5.
function formaterNote(note: number, langue: string): string {
  return new Intl.NumberFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(note)
}

// Etoile de la note. "plein" : etoile coloree, sinon etoile pale.
function Etoile({ taille, plein }: { taille: string; plein: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`${taille} shrink-0 ${plein ? 'text-decor' : 'text-surface-douce'}`}
    >
      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  )
}

type ProprietesEtoiles = {
  // Note sur 5 : arrondie a l'entier le plus proche pour colorer les etoiles.
  note: number
  // Classes de taille de chaque etoile (par defaut h-4 w-4).
  taille?: string
}

// Cinq etoiles en lecture seule : la note arrondie est coloree, le reste est pale.
export function EtoilesNote({ note, taille = 'h-4 w-4' }: ProprietesEtoiles) {
  const { t, langue } = utiliserLangue()
  const arrondie = Math.min(5, Math.max(0, Math.round(note)))

  return (
    <span
      role="img"
      aria-label={t('commerce.noteSurCinq', { note: formaterNote(note, langue) })}
      className="flex shrink-0 items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((rang) => (
        <Etoile key={rang} taille={taille} plein={rang <= arrondie} />
      ))}
    </span>
  )
}

type ProprietesResume = {
  // null quand le produit n'a aucune note : rien ne s'affiche (jamais un faux 0).
  note_moyenne: number | null
  nb_avis: number
  // compacte : "★ 4,6 (23)" sous le nom d'un produit. complete : grande note, etoiles et nombre d'avis.
  variante?: 'compacte' | 'complete'
}

// Resume de la note d'un produit. Rien ne s'affiche tant qu'il n'y a aucun avis note.
export function ResumeNote({ note_moyenne, nb_avis, variante = 'compacte' }: ProprietesResume) {
  const { t, langue } = utiliserLangue()

  if (note_moyenne === null || nb_avis <= 0) {
    return null
  }

  const note = formaterNote(note_moyenne, langue)
  const libelle = `${t('commerce.noteSurCinq', { note })}, ${t('commerce.nombreAvis', { nombre: nb_avis })}`

  if (variante === 'complete') {
    return (
      <div role="img" aria-label={libelle} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-hidden="true" className="text-3xl font-bold text-texte">
          {note}
        </span>
        <EtoilesNote note={note_moyenne} taille="h-5 w-5" />
        <span aria-hidden="true" className="text-sm text-texte-secondaire">
          {t('commerce.nombreAvis', { nombre: nb_avis })}
        </span>
      </div>
    )
  }

  return (
    <span role="img" aria-label={libelle} className="inline-flex items-center gap-1 text-xs">
      <Etoile taille="h-3.5 w-3.5" plein />
      <span aria-hidden="true" className="font-bold text-texte">
        {note}
      </span>
      <span aria-hidden="true" className="text-texte-secondaire">
        ({nb_avis})
      </span>
    </span>
  )
}