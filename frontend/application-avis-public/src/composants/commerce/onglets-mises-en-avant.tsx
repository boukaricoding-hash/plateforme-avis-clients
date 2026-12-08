import type { ReactElement } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import {
  MISES_EN_AVANT,
  type MiseEnAvant,
  type ProduitPublic,
} from '../../types/commerce-public'

type Proprietes = {
  // Produits mis en avant (reponse du catalogue : mises_en_avant) : sert a savoir quelles rubriques ont des produits.
  produits: ProduitPublic[]
  // Rubrique choisie ; null = aucune (toute la liste).
  rubrique: MiseEnAvant | null
  // Choisit une rubrique. Choisir la rubrique deja active la retire (le hook s'en occupe).
  choisir: (rubrique: MiseEnAvant | null) => void
}

const BASE_ONGLET =
  'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-[var(--rayon-lg)] border px-2 py-2 text-center text-sm font-semibold leading-4 transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale'
const ONGLET_CHOISI = 'border-principale-fonce bg-principale-fonce text-texte-sur-principale'
const ONGLET_LIBRE = 'border-bordure-forte bg-surface text-texte hover:bg-surface-douce/60'

// Petites icones des trois rubriques (decoratives : le texte est toujours ecrit a cote).
function IconeRubrique({ rubrique }: { rubrique: MiseEnAvant }) {
  const proprietes = {
    'aria-hidden': true,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-5 w-5',
  }
  const icones: Record<MiseEnAvant, ReactElement> = {
    // Etincelle : les nouveautes.
    NOUVEAUTE: (
      <svg {...proprietes}>
        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
        <path d="M19 16v4" />
        <path d="M17 18h4" />
      </svg>
    ),
    // Coeur : les coups de coeur.
    COUP_DE_COEUR: (
      <svg {...proprietes}>
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      </svg>
    ),
    // Boussole : a decouvrir.
    A_DECOUVRIR: (
      <svg {...proprietes}>
        <circle cx="12" cy="12" r="9" />
        <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
      </svg>
    ),
  }
  return icones[rubrique]
}

// Les rubriques de mise en avant, sous le carrousel : Nouveautes, Coups de coeur, A decouvrir.
// - seules les rubriques qui ont au moins un produit mis en avant s'affichent ;
// - un clic choisit la rubrique : la liste des produits en dessous n'affiche plus que ses produits ;
//   un second clic sur la meme rubrique la retire et la liste complete revient ;
// - la rubrique choisie est remplie de la couleur principale, et son etat est aussi donne aux
//   lecteurs d'ecran (aria-pressed) : la couleur seule ne suffit pas.
// Rien ne s'affiche quand aucune rubrique n'a de produit.
export function OngletsMisesEnAvant({ produits, rubrique, choisir }: Proprietes) {
  const { t } = utiliserLangue()

  const disponibles = MISES_EN_AVANT.filter((candidate) =>
    produits.some((produit) => produit.mise_en_avant === candidate),
  )
  if (disponibles.length === 0) {
    return null
  }

  return (
    <div role="group" aria-label={t('commerce.rubriques.titre')} className="flex gap-2">
      {disponibles.map((disponible) => (
        <button
          key={disponible}
          type="button"
          aria-pressed={rubrique === disponible}
          onClick={() => choisir(disponible)}
          className={`${BASE_ONGLET} ${rubrique === disponible ? ONGLET_CHOISI : ONGLET_LIBRE}`}
        >
          <IconeRubrique rubrique={disponible} />
          {t(`commerce.rubriques.${disponible}`)}
        </button>
      ))}
    </div>
  )
}