import type { MouseEvent, ReactNode } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CategorieCatalogue } from '../../types/commerce-public'

type Proprietes = {
  categories: CategorieCatalogue[]
  // null = toutes les categories.
  categorieId: string | null
  choisir: (id: string | null) => void
}

// Couleurs douces des tuiles : fond clair quand elle est libre, couleur foncee quand elle est choisie.
const TEINTES = [
  { clair: '#fbe0d3', fonce: '#9a5038' },
  { clair: '#d9ecf7', fonce: '#2f6a9b' },
  { clair: '#dff0dc', fonce: '#3f7a45' },
  { clair: '#fcedc4', fonce: '#8f6420' },
  { clair: '#ece1f6', fonce: '#7b5d96' },
  { clair: '#fadde4', fonce: '#a24560' },
]

// Dessins des icones (grille de 24 sur 24, traits seulement).
const DESSINS = {
  tout: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" />
    </>
  ),
  boisson: (
    <>
      <path d="M6 8h12l-1.5 12h-9z" />
      <path d="M12 8l2-5h3" />
      <path d="M7 13h10" />
    </>
  ),
  chaud: (
    <>
      <path d="M5 10h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" />
      <path d="M17 11h1a2.5 2.5 0 0 1 0 5h-1" />
      <path d="M9 3v3M13 3v3" />
    </>
  ),
  plat: (
    <>
      <path d="M4 17a8 8 0 0 1 16 0z" />
      <path d="M3 20h18" />
      <path d="M12 9V6" />
    </>
  ),
  rapide: (
    <>
      <path d="M4 10a8 6 0 0 1 16 0z" />
      <path d="M4 14h16" />
      <path d="M5 18h14a1 1 0 0 1-1 2H6a1 1 0 0 1-1-2z" />
    </>
  ),
  dessert: (
    <>
      <path d="M7 11a5 5 0 0 1 10 0z" />
      <path d="M7.5 11L12 21l4.5-10" />
      <path d="M12 6V3" />
    </>
  ),
  frais: (
    <>
      <path d="M5 19C4 10 10 4 20 4c0 10-6 16-15 15z" />
      <path d="M5 19l9-9" />
    </>
  ),
  autre: (
    <>
      <path d="M4 12V5a1 1 0 0 1 1-1h7l8 8-8 8z" />
      <circle cx="8.5" cy="8.5" r="1.2" />
    </>
  ),
} satisfies Record<string, ReactNode>

// Mots du nom de la categorie qui donnent son icone (sans accents, en minuscules).
const MOTS: [keyof typeof DESSINS, RegExp][] = [
  ['chaud', /\b(cafes?|thes?|chauds?|chaudes?|petit|coffee|tea|hot)\b/],
  ['boisson', /\b(boissons?|jus|sodas?|cocktails?|vins?|bieres?|eaux?|drinks?|juices?)\b/],
  ['dessert', /\b(desserts?|glaces?|patisseries?|gateaux?|sucreries?|sweets?|cakes?)\b/],
  ['rapide', /\b(burgers?|sandwichs?|sandwiches|snacks?|pizzas?|tacos|fast)\b/],
  ['frais', /\b(entrees?|salades?|legumes?|fruits?|starters?|salads?)\b/],
  ['plat', /\b(plats?|repas|menus?|grillades?|poissons?|viandes?|riz|cuisine|meals?|dishes)\b/],
]

// Choisit l'icone d'apres le nom ; une etiquette si aucun mot n'est reconnu.
function dessinPour(nom: string): ReactNode {
  const simple = nom.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const trouve = MOTS.find(([, mots]) => mots.test(simple))
  return DESSINS[trouve === undefined ? 'autre' : trouve[0]]
}

// Rend visible la tuile touchee, si elle est a moitie cachee au bord de l'ecran.
function montrer(evenement: MouseEvent<HTMLButtonElement>) {
  evenement.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
}

type ProprietesTuile = {
  nom: string
  dessin: ReactNode
  teinte: (typeof TEINTES)[number]
  choisie: boolean
  choisir: () => void
}

// Une tuile : l'icone centree dans une forme arrondie coloree, le nom en dessous.
function Tuile({ nom, dessin, teinte, choisie, choisir }: ProprietesTuile) {
  return (
    <button
      type="button"
      aria-pressed={choisie}
      onClick={(evenement) => {
        choisir()
        montrer(evenement)
      }}
      className="group flex w-19 shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl py-1 focus-visible:outline-2 focus-visible:outline-principale"
    >
      <span
        style={{
          backgroundColor: choisie ? teinte.fonce : teinte.clair,
          color: choisie ? '#ffffff' : teinte.fonce,
        }}
        className={`flex h-16 w-16 items-center justify-center rounded-[1.4rem] transition group-active:scale-90 ${choisie ? 'shadow-moyen' : ''}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-7 w-7"
        >
          {dessin}
        </svg>
      </span>
      <span
        className={`line-clamp-2 w-full break-words text-center text-xs leading-4 ${choisie ? 'font-bold text-texte' : 'font-medium text-texte-secondaire'}`}
      >
        {nom}
      </span>
    </button>
  )
}

// Les categories du catalogue : une rangee de tuiles qui defile sur le cote, avec « Tout » en premier.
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
      className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <Tuile
        nom={t('commerce.toutesCategories')}
        dessin={DESSINS.tout}
        teinte={TEINTES[0]}
        choisie={categorieId === null}
        choisir={() => choisir(null)}
      />

      {categories.map((categorie, index) => (
        <Tuile
          key={categorie.id}
          nom={categorie.nom}
          dessin={dessinPour(categorie.nom)}
          teinte={TEINTES[(index + 1) % TEINTES.length]}
          choisie={categorieId === categorie.id}
          choisir={() => choisir(categorie.id)}
        />
      ))}
    </div>
  )
}