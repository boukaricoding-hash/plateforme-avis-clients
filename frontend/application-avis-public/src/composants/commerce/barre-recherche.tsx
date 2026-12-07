import { utiliserLangue } from '../../hooks/utiliser-langue'

type Proprietes = {
  // Texte tel que tape par le client.
  valeur: string
  changer: (texte: string) => void
  // Vide la recherche tout de suite.
  effacer: () => void
  // Meme limite que le serveur : au-dela, la recherche serait refusee.
  longueurMax?: number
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

// Barre de recherche du catalogue : un champ avec une loupe a gauche et une croix a droite (quand il y a du texte).
// Le clavier du telephone affiche la touche de recherche, et la touche Entree le referme.
// La recherche elle-meme (delai, accents, majuscules) est geree par le hook du catalogue et par le serveur.
export function BarreRecherche({ valeur, changer, effacer, longueurMax = 100 }: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <div role="search" className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-texte-secondaire"
      >
        <IconeLoupe />
      </span>

      <input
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
        className="h-12 w-full appearance-none rounded-[var(--rayon-md)] border border-bordure-champ bg-surface pl-11 pr-12 text-base text-texte placeholder:text-texte-secondaire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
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
  )
}