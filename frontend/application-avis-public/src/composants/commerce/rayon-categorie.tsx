import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { Rayon } from '../../hooks/utiliser-rayons'
import type { ProduitPublic } from '../../types/commerce-public'
import { Apparition } from './apparition'
import { CarteProduit } from './carte-produit'

type Proprietes = {
  rayon: Rayon
  // Ouvre la fiche d'un produit.
  ouvrirProduit: (produitId: string) => void
  // Quantite deja dans le panier pour un produit.
  quantiteDe: (produitId: string) => number
  // Ajoute une unite du produit au panier.
  ajouterAuPanier: (produit: ProduitPublic) => void
  // Affiche seulement cette categorie, en grille.
  voirTout: (categorieId: string) => void
}

// Les cartes arrivent l'une apres l'autre : attente entre deux cartes, et plafond pour que la suite ne tarde pas.
const DELAI_ENTRE_CARTES_MS = 80
const CARTES_ECHELONNEES = 4

// Petite fleche vers la droite.
function IconeFleche() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  )
}

// Un rayon de la page catalogue : le nom de la categorie, le nombre de produits, « Voir tout »,
// puis une ligne de cartes qui defile avec le doigt (de gauche a droite).
// Les cartes s'arretent bien l'une apres l'autre, et la ligne va jusqu'au bord de l'ecran.
// Chaque carte apparait en fondu, l'une apres l'autre ; celles de droite apparaissent quand on les fait glisser a l'ecran.
// S'il reste des produits au-dela de ceux montres, une derniere case invite a « Voir tout ».
export function RayonCategorie({
  rayon,
  ouvrirProduit,
  quantiteDe,
  ajouterAuPanier,
  voirTout,
}: Proprietes) {
  const { t } = utiliserLangue()
  const { categorie, produits, total } = rayon
  const reste = total - produits.length

  return (
    <section aria-label={categorie.nom} className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-titre text-lg font-semibold leading-tight text-texte">
            {categorie.nom}
          </h2>
          <p className="text-sm text-texte-secondaire">
            {t('commerce.produitsDansRayon', { nombre: total })}
          </p>
        </div>

        <button
          type="button"
          aria-label={t('commerce.voirToutRayon', { nom: categorie.nom })}
          onClick={() => voirTout(categorie.id)}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-principale-fonce transition hover:bg-surface/60 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
        >
          {t('commerce.voirTout')}
          <IconeFleche />
        </button>
      </div>

      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {produits.map((produit, index) => (
          <li key={produit.id} className="flex w-40 shrink-0 snap-start">
            <Apparition
              className="w-full"
              delaiMs={Math.min(index, CARTES_ECHELONNEES) * DELAI_ENTRE_CARTES_MS}
            >
              <CarteProduit
                produit={produit}
                ouvrir={ouvrirProduit}
                quantiteDansPanier={quantiteDe(produit.id)}
                ajouter={() => ajouterAuPanier(produit)}
              />
            </Apparition>
          </li>
        ))}

        {reste > 0 && (
          <li className="flex w-40 shrink-0 snap-start">
            <Apparition className="flex w-full">
              <button
                type="button"
                aria-label={t('commerce.voirToutRayon', { nom: categorie.nom })}
                onClick={() => voirTout(categorie.id)}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-[var(--rayon-lg)] border-2 border-dashed border-bordure-forte p-3 text-center text-principale-fonce transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-douce">
                  <IconeFleche />
                </span>
                <span className="text-sm font-semibold">{t('commerce.voirTout')}</span>
                <span className="text-xs text-texte-secondaire">
                  {t('commerce.resteADecouvrir', { nombre: reste })}
                </span>
              </button>
            </Apparition>
          </li>
        )}
      </ul>
    </section>
  )
}