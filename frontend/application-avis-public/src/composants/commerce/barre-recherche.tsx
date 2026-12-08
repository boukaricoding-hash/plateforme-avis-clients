import { useEffect, useRef } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'

type Proprietes = {
  // Texte tel que tape par le client.
  valeur: string
  changer: (texte: string) => void
  // Vide la recherche tout de suite.
  effacer: () => void
  // Meme limite que le serveur : au-dela, la recherche serait refusee.
  longueurMax?: number
  // false = ligne repliee ; true = ligne depliee et clavier ouvert.
  ouverte?: boolean
}

// Loupe.
function IconeLoupe() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

// Croix pour vider la recherche.
function IconeCroix() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  )
}

// Recherche du catalogue : une ligne legere, sans cadre, avec une loupe a gauche et une croix a droite (quand il y a du texte).
// Elle se deplie en douceur et pousse le contenu vers le bas ; repliee, elle ne prend aucune place.
// Le clavier du telephone affiche la touche de recherche, et la touche Entree le referme.
// La recherche elle-meme (delai, accents, majuscules) est geree par le hook du catalogue et par le serveur.
export function BarreRecherche({
  valeur,
  changer,
  effacer,
  longueurMax = 100,
  ouverte,
}: Proprietes) {
  const { t } = utiliserLangue()
  const refChamp = useRef<HTMLInputElement | null>(null)
  const depliee = ouverte !== false

  // Le client vient d'ouvrir la recherche : le curseur va dans le champ.
  useEffect(() => {
    if (ouverte === true) {
      refChamp.current?.focus({ preventScroll: true })
    }
  }, [ouverte])

  return (
    <div
      role="search"
      inert={!depliee}
      className={`grid transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${depliee ? 'grid-rows-[1fr] opacity-100' : '-mb-4 grid-rows-[0fr] opacity-0'}`}
    >
      <div className="overflow-hidden">
        <div
          className={`relative transition-transform duration-500 motion-reduce:transition-none ${depliee ? 'translate-y-0' : '-translate-y-3'}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1 flex items-center text-texte-secondaire"
          >
            <IconeLoupe />
          </span>

          <input
            ref={refChamp}
            type="search"
            value={valeur}
            maxLength={longueurMax}
            placeholder={t('commerce.rechercherPlaceholder')}
            aria-label={t('commerce.rechercher')}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(evenement) => changer(evenement.target.value)}
            onKeyDown={(evenement) => {
              if (evenement.key === 'Enter') {
                evenement.currentTarget.blur()
              }
            }}
            className="peer h-12 w-full appearance-none bg-transparent pl-9 pr-12 text-base text-texte outline-none placeholder:text-texte-secondaire [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
          />

          {/* La ligne du dessous : fine et claire, elle se colore depuis le centre quand on ecrit. */}
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-bordure-forte" />
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-0.5 scale-x-0 rounded-full bg-principale transition-transform duration-500 peer-focus:scale-x-100 motion-reduce:transition-none"
          />

          {valeur !== '' && (
            <button
              type="button"
              aria-label={t('commerce.effacerRecherche')}
              onClick={effacer}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-texte-secondaire transition hover:text-texte active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-principale"
            >
              <IconeCroix />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}