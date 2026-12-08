import { utiliserLangue } from '../../hooks/utiliser-langue'

type Proprietes = {
  // Page affichee (1 = la premiere).
  page: number
  // Nombre total de pages.
  pages: number
  allerA: (page: number) => void
  // Vrai pendant le chargement d'une page : evite les doubles touchers.
  desactive?: boolean
}

const BOUTON =
  'flex min-h-11 items-center rounded-full border border-bordure-forte bg-surface px-4 text-sm font-semibold text-texte transition active:scale-95 disabled:opacity-40 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale'

// Pages du catalogue : « Precedent », « Page 2 sur 5 », « Suivant ». La page remonte en haut a chaque changement.
// Rien ne s'affiche quand tous les produits tiennent sur une seule page.
export function PaginationCatalogue({ page, pages, allerA, desactive = false }: Proprietes) {
  const { t } = utiliserLangue()

  if (pages <= 1) {
    return null
  }

  function changer(nouvelle: number) {
    allerA(nouvelle)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <nav aria-label={t('commerce.pagination')} className="flex items-center justify-between gap-3">
      <button
        type="button"
        disabled={desactive || page <= 1}
        onClick={() => changer(page - 1)}
        className={BOUTON}
      >
        {t('commerce.pagePrecedente')}
      </button>

      <p aria-live="polite" className="text-center text-sm text-texte-secondaire">
        {t('commerce.pageSur', { page, pages })}
      </p>

      <button
        type="button"
        disabled={desactive || page >= pages}
        onClick={() => changer(page + 1)}
        className={BOUTON}
      >
        {t('commerce.pageSuivante')}
      </button>
    </nav>
  )
}