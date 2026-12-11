import { useEffect, useRef } from 'react'
import { ChoixProduit } from '../../composants/avis-produits/choix-produit'
import { Mascotte } from '../../composants/mascotte'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ValeurProduitsANoter } from '../../hooks/utiliser-produits-a-noter'

type Proprietes = {
  // Resultat de utiliserProduitsANoter, appele par le parent (il decide si l'etape apparait).
  etape: ValeurProduitsANoter
  // Notes deja donnees, gardees dans le brouillon.
  notes: Record<string, number>
  changerNote: (produitId: string, note: number | null) => void
  retour: () => void
  // L'etape est facultative : on continue avec ou sans note.
  continuer: () => void
}

// Ecran de l'etape "Que souhaitez-vous noter ?".
export function EcranProduits({ etape, notes, changerNote, retour, continuer }: Proprietes) {
  const { t } = utiliserLangue()
  const titreRef = useRef<HTMLHeadingElement>(null)
  const aNote = Object.keys(notes).length > 0

  // A l'ouverture : retour en haut et focus sur le titre (lecteurs d'ecran).
  useEffect(() => {
    window.scrollTo(0, 0)
    titreRef.current?.focus()
  }, [])

  return (
    <div className="min-h-svh w-full" style={{ background: 'var(--fond)' }}>
      <main className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={retour}
          aria-label={t('question.retour')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-texte-secondaire transition hover:text-texte active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>

        <div className="flex flex-col items-center gap-2 text-center">
          <Mascotte humeur={aNote ? 'content' : 'attentif'} taille={96} />
          <h1
            ref={titreRef}
            tabIndex={-1}
            className="font-titre text-2xl font-semibold leading-snug text-texte outline-none"
          >
            {t('commerce.noter.titre')}
          </h1>
          <p className="text-base text-texte-secondaire">{t('commerce.noter.aide')}</p>
        </div>

        {etape.statut === 'chargement' ? (
          <p role="status" className="py-8 text-center text-base text-texte-secondaire">
            {t('commerce.noter.chargement')}
          </p>
        ) : (
          <ChoixProduit
            produits={etape.produits}
            texteRecherche={etape.texteRecherche}
            enRecherche={etape.enRecherche}
            changerRecherche={etape.changerRecherche}
            notes={notes}
            changerNote={changerNote}
          />
        )}

        <button
          type="button"
          onClick={continuer}
          className="mt-auto inline-flex h-12 w-full shrink-0 items-center justify-center rounded-[var(--rayon-sm)] bg-principale-fonce px-8 text-base font-semibold text-texte-sur-principale shadow-doux transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
        >
          {aNote ? t('commerce.noter.continuer') : t('commerce.noter.passer')}
        </button>
      </main>
    </div>
  )
}