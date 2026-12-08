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

// Bords dechires, en haut et en bas du morceau de papier.
const PAPIER_DECHIRE =
  'polygon(0 7%, 8% 2%, 17% 8%, 27% 1%, 38% 6%, 49% 0, 59% 7%, 70% 2%, 81% 8%, 91% 1%, 100% 6%, 98% 50%, 100% 93%, 92% 99%, 83% 92%, 72% 98%, 62% 93%, 51% 100%, 40% 93%, 30% 99%, 19% 92%, 9% 98%, 0 93%, 2% 50%)'

// Couleurs et legere inclinaison de chaque rubrique : fond clair libre, couleur foncee choisie.
const STYLES: Record<MiseEnAvant, { clair: string; fonce: string; penche: string }> = {
  NOUVEAUTE: { clair: '#fcedc4', fonce: '#8f6420', penche: '-rotate-3' },
  COUP_DE_COEUR: { clair: '#fadde4', fonce: '#a24560', penche: 'rotate-2' },
  A_DECOUVRIR: { clair: '#dff0dc', fonce: '#3f7a45', penche: '-rotate-2' },
}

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
// - chaque rubrique est un petit morceau de papier dechire, sans bordure ;
// - la rubrique choisie se redresse et prend sa couleur foncee, et son etat est aussi donne aux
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
    <div role="group" aria-label={t('commerce.rubriques.titre')} className="flex justify-center gap-3">
      {disponibles.map((disponible) => {
        const choisie = rubrique === disponible
        const style = STYLES[disponible]
        return (
          <button
            key={disponible}
            type="button"
            aria-pressed={choisie}
            onClick={() => choisir(disponible)}
            className={`w-24 drop-shadow-sm transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale ${choisie ? 'scale-105' : style.penche}`}
          >
            <span
              style={{
                clipPath: PAPIER_DECHIRE,
                backgroundColor: choisie ? style.fonce : style.clair,
                color: choisie ? '#ffffff' : style.fonce,
              }}
              className="flex h-18 flex-col items-center justify-center gap-1 px-1 text-center text-xs font-bold leading-3.5"
            >
              <IconeRubrique rubrique={disponible} />
              {t(`commerce.rubriques.${disponible}`)}
            </span>
          </button>
        )
      })}
    </div>
  )
}