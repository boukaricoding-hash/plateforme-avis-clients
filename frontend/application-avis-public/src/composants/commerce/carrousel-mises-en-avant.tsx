import { useCallback, useEffect, useRef, useState } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import { formaterPrix } from '../../utilitaires/prix'
import type { ImageProduit, ProduitPublic } from '../../types/commerce-public'

type Proprietes = {
  // Produits mis en avant par le commercant (reponse du catalogue : mises_en_avant).
  produits: ProduitPublic[]
  // Ouvre la fiche du produit (toucher une carte).
  ouvrir: (produitId: string) => void
}

// Temps entre deux cartes quand le carrousel defile tout seul.
const DELAI_DEFILEMENT_MS = 4500

// Au-dela, les points de position seraient trop serres : on affiche « 3 sur 12 » a la place.
const POINTS_MAX = 8

function animationsReduites(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Premiere image du produit (la plus petite position). null si le produit n'a pas de photo.
function premiereImage(images: ImageProduit[]): ImageProduit | null {
  return images.reduce<ImageProduit | null>(
    (meilleure, image) => (meilleure === null || image.ordre < meilleure.ordre ? image : meilleure),
    null,
  )
}

// Assiette et couverts : affichee quand le produit n'a pas de photo ou que la photo ne charge pas.
function IconeSansPhoto() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-14 w-14"
    >
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M3 4v6" />
      <path d="M5 4v6" />
      <path d="M3 7h2" />
      <path d="M4 10v10" />
      <path d="M21 4c-1.5 1-2 3-2 5v1h2v10" />
    </svg>
  )
}

// Photo de fond d'une carte : elle apparait en fondu, et la taille est reservee d'avance.
// La premiere carte se charge tout de suite (elle est dans l'ecran), les autres quand elles approchent.
// Le parent donne une "key" egale a l'adresse : une autre adresse repart de zero.
function PhotoFond({
  url,
  enRupture,
  prioritaire,
}: {
  url: string
  enRupture: boolean
  prioritaire: boolean
}) {
  const [chargee, setChargee] = useState(false)
  const [enErreur, setEnErreur] = useState(false)

  if (enErreur) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-white/70">
        <IconeSansPhoto />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt=""
      width={800}
      height={600}
      loading={prioritaire ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setChargee(true)}
      onError={() => setEnErreur(true)}
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${chargee ? 'opacity-100' : 'opacity-0'} ${enRupture ? 'grayscale' : ''}`}
    />
  )
}

// Grand carrousel des produits mis en avant, sous la barre de recherche :
// - une carte a la fois, qui prend toute la largeur, avec la photo en fond, le nom et le prix par-dessus ;
// - on la fait glisser avec le doigt, elle s'arrete bien en place (accroche) ;
// - des points de position en dessous (ou « 3 sur 12 » s'il y a beaucoup de produits), qui sont aussi des boutons ;
// - il defile tout seul, et s'arrete des que le client le touche, ou pendant que la souris le survole
//   ou qu'un element a le focus ; il ne defile jamais si le telephone demande moins d'animations ;
// - la rubrique (Nouveautes...) et « En rupture » sont ecrites en toutes lettres sur la carte.
// Rien ne s'affiche quand il n'y a aucun produit mis en avant.
export function CarrouselMisesEnAvant({ produits, ouvrir }: Proprietes) {
  const { t, langue } = utiliserLangue()
  const refPiste = useRef<HTMLDivElement | null>(null)
  // Carte la plus visible (0 = la premiere).
  const [actif, setActif] = useState(0)
  // Le client a touche le carrousel : le defilement automatique s'arrete pour de bon.
  const [arrete, setArrete] = useState(false)
  // Souris au-dessus ou focus dedans : le defilement automatique attend.
  const [enPause, setEnPause] = useState(false)

  // Carte dont le bord gauche est le plus proche du bord gauche de la piste.
  const lireIndexActif = useCallback((): number => {
    const piste = refPiste.current
    if (piste === null) {
      return 0
    }
    let meilleur = 0
    let ecartMin = Number.POSITIVE_INFINITY
    Array.from(piste.children).forEach((enfant, index) => {
      if (enfant instanceof HTMLElement) {
        const ecart = Math.abs(enfant.offsetLeft - piste.scrollLeft)
        if (ecart < ecartMin) {
          ecartMin = ecart
          meilleur = index
        }
      }
    })
    return meilleur
  }, [])

  const allerA = useCallback((index: number) => {
    const piste = refPiste.current
    const carte = piste?.children[index]
    if (piste !== null && carte instanceof HTMLElement) {
      piste.scrollTo({
        left: carte.offsetLeft,
        behavior: animationsReduites() ? 'auto' : 'smooth',
      })
    }
  }, [])

  // Defilement automatique : une carte toute les 4,5 s, puis retour a la premiere.
  const nombre = produits.length
  useEffect(() => {
    if (nombre < 2 || arrete || enPause || animationsReduites()) {
      return
    }
    const minuteur = window.setInterval(() => {
      if (!document.hidden) {
        allerA((lireIndexActif() + 1) % nombre)
      }
    }, DELAI_DEFILEMENT_MS)
    return () => {
      window.clearInterval(minuteur)
    }
  }, [nombre, arrete, enPause, allerA, lireIndexActif])

  if (nombre === 0) {
    return null
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('commerce.carrousel.titre')}
      onMouseEnter={() => setEnPause(true)}
      onMouseLeave={() => setEnPause(false)}
      onFocus={() => setEnPause(true)}
      onBlur={() => setEnPause(false)}
      className="flex flex-col"
    >
      <div
        ref={refPiste}
        onScroll={() => setActif(lireIndexActif())}
        onPointerDown={() => setArrete(true)}
        aria-live={arrete || enPause ? 'polite' : 'off'}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {produits.map((produit, index) => {
          const image = premiereImage(produit.images)
          return (
            <div
              key={produit.id}
              role="group"
              aria-roledescription="slide"
              aria-label={t('commerce.carrousel.diapositive', { numero: index + 1, total: nombre })}
              className="relative aspect-[16/9] w-full shrink-0 snap-center overflow-hidden rounded-[var(--rayon-xl)] bg-principale-fonce"
            >
              <button
                type="button"
                onClick={() => ouvrir(produit.id)}
                className="absolute inset-0 block h-full w-full text-left transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white"
              >
                {image !== null ? (
                  <PhotoFond
                    key={image.url}
                    url={image.url}
                    enRupture={produit.en_rupture}
                    prioritaire={index === 0}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-white/70">
                    <IconeSansPhoto />
                  </div>
                )}

                {/* Voile sombre en bas : le texte blanc reste lisible sur n'importe quelle photo. */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/80 via-black/15 to-transparent"
                />

                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  {produit.mise_en_avant !== null && (
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-principale-fonce">
                      {t(`commerce.rubriques.${produit.mise_en_avant}`)}
                    </span>
                  )}
                  {produit.en_rupture && (
                    <span className="rounded-full bg-texte px-3 py-1 text-xs font-semibold text-texte-sur-principale">
                      {t('commerce.enRupture')}
                    </span>
                  )}
                </div>

                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-4 text-white">
                  <p className="m-0 line-clamp-2 text-xl font-bold leading-6">{produit.nom}</p>
                  <p className="m-0 text-lg font-bold">{formaterPrix(produit.prix, langue)}</p>
                </div>
              </button>
            </div>
          )
        })}
      </div>

      {nombre > 1 && nombre <= POINTS_MAX && (
        <div className="flex justify-center">
          {produits.map((produit, index) => (
            <button
              key={produit.id}
              type="button"
              aria-label={t('commerce.carrousel.allerA', { numero: index + 1, total: nombre })}
              aria-current={index === actif ? 'true' : undefined}
              onClick={() => {
                setArrete(true)
                allerA(index)
              }}
              className="flex h-11 w-8 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-principale"
            >
              <span
                aria-hidden="true"
                className={`h-2 rounded-full transition-all ${index === actif ? 'w-6 bg-principale-fonce' : 'w-2 bg-bordure-forte'}`}
              />
            </button>
          ))}
        </div>
      )}

      {nombre > POINTS_MAX && (
        <p className="m-0 flex h-11 items-center justify-center text-sm font-semibold text-texte-secondaire">
          {t('commerce.carrousel.position', { numero: actif + 1, total: nombre })}
        </p>
      )}
    </section>
  )
}