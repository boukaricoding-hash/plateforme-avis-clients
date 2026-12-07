import type { MouseEvent } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CategorieCatalogue } from '../../types/commerce-public'

type Proprietes = {
  categories: CategorieCatalogue[]
  // null = toutes les categories.
  categorieId: string | null
  choisir: (id: string | null) => void
}

const BASE_PASTILLE =
  'flex h-11 shrink-0 snap-start items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale'
const PASTILLE_CHOISIE =
  'border-principale-fonce bg-principale-fonce text-texte-sur-principale'
const PASTILLE_LIBRE =
  'border-bordure-forte bg-surface text-texte hover:bg-surface-douce/60'

// Rend visible la pastille touchee, si elle est a moitie cachee au bord de l'ecran.
function montrer(evenement: MouseEvent<HTMLButtonElement>) {
  evenement.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
}

// Les categories du catalogue : une rangee de pastilles qui defile sur le cote, avec « Tout » en premier.
// La rangee va jusqu'au bord de l'ecran (marges negatives) : elle doit etre posee dans un bloc a marges de 16 px.
// Rien ne s'affiche quand il n'y a aucune categorie.
export function FiltresCategories({ categories, categorieId, choisir }: Proprietes) {
  const { t } = utiliserLangue()

  if (categories.length === 0) {
    return null
  }

  return (
    <div
      role="group"
      aria-label={t('commerce.categories')}
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        aria-pressed={categorieId === null}
        onClick={(evenement) => {
          choisir(null)
          montrer(evenement)
        }}
        className={`${BASE_PASTILLE} ${categorieId === null ? PASTILLE_CHOISIE : PASTILLE_LIBRE}`}
      >
        {t('commerce.toutesCategories')}
      </button>

      {categories.map((categorie) => (
        <button
          key={categorie.id}
          type="button"
          aria-pressed={categorieId === categorie.id}
          onClick={(evenement) => {
            choisir(categorie.id)
            montrer(evenement)
          }}
          className={`${BASE_PASTILLE} ${categorieId === categorie.id ? PASTILLE_CHOISIE : PASTILLE_LIBRE}`}
        >
          {categorie.nom}
        </button>
      ))}
    </div>
  )
}