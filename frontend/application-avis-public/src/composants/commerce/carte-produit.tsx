import { useEffect, useRef, useState } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import { formaterPrix } from '../../utilitaires/prix'
import type { ImageProduit, ProduitPublic } from '../../types/commerce-public'
import { ResumeNote } from './etoiles-note'

type Proprietes = {
  produit: ProduitPublic
  // Ouvre la fiche du produit (toucher la photo, le nom ou le prix).
  ouvrir: (produitId: string) => void
  // Ajoute une unite au panier. Si elle n'est pas donnee, le bouton « + » n'apparait pas.
  ajouter?: () => void
  // Quantite deja dans le panier (0 = rien a afficher).
  quantiteDansPanier?: number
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
      className="h-10 w-10"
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

// Duree (en millisecondes) pendant laquelle le bouton montre une coche apres un ajout.
const DUREE_COCHE_MS = 1200

// Coche du bouton d'ajout, montree un instant apres un ajout.
function IconeCoche() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

// Signe plus du bouton d'ajout.
function IconePlus() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className="h-5 w-5"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  )
}

// Photo du produit. Le navigateur ne la telecharge que lorsqu'elle approche de l'ecran (chargement differe),
// et la taille est reservee d'avance : la page ne saute pas quand la photo arrive.
// Elle apparait en fondu. Le parent donne une "key" egale a l'adresse : une autre adresse repart de zero.
function PhotoProduit({ url, enRupture }: { url: string; enRupture: boolean }) {
  const [chargee, setChargee] = useState(false)
  const [enErreur, setEnErreur] = useState(false)

  if (enErreur) {
    return (
      <div className="flex h-full w-full items-center justify-center text-texte-discret">
        <IconeSansPhoto />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt=""
      width={400}
      height={300}
      loading="lazy"
      decoding="async"
      onLoad={() => setChargee(true)}
      onError={() => setEnErreur(true)}
      className={`h-full w-full object-cover transition-opacity duration-300 ${chargee ? 'opacity-100' : 'opacity-0'} ${enRupture ? 'grayscale' : ''}`}
    />
  )
}

// Carte d'un produit dans la liste du catalogue : photo, nom (2 lignes au plus), prix.
// Toute la carte ouvre la fiche. Le bouton « + » (si donne) ajoute une unite sans quitter la liste.
// Un produit en rupture reste visible et ouvrable, mais ne peut pas etre ajoute.
// Apres un ajout, le « + » devient une coche verte pendant une seconde environ, puis redevient « + ».
// Un message cache (lu par les lecteurs d'ecran) annonce alors la quantite dans le panier.
// A poser dans une grille de deux colonnes : la carte prend toute la largeur de sa case.
export function CarteProduit({ produit, ouvrir, ajouter, quantiteDansPanier = 0 }: Proprietes) {
  const { t, langue } = utiliserLangue()
  // true pendant la seconde qui suit un ajout : le bouton montre la coche.
  const [ajoute, setAjoute] = useState(false)
  const minuterie = useRef<number | null>(null)

  // Si la carte disparait avant la fin de la seconde, on arrete la minuterie.
  useEffect(() => {
    return () => {
      if (minuterie.current !== null) {
        window.clearTimeout(minuterie.current)
      }
    }
  }, [])

  const image = premiereImage(produit.images)
  const peutAjouter = ajouter !== undefined && !produit.en_rupture

  function surAjout() {
    ajouter?.()
    setAjoute(true)
    if (minuterie.current !== null) {
      window.clearTimeout(minuterie.current)
    }
    minuterie.current = window.setTimeout(() => setAjoute(false), DUREE_COCHE_MS)
  }

  return (
    <article className="relative flex flex-col overflow-hidden rounded-[var(--rayon-lg)] border border-bordure bg-surface shadow-doux">
      <button
        type="button"
        onClick={() => ouvrir(produit.id)}
        className="flex flex-1 flex-col text-left transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-principale"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-douce">
          {image !== null ? (
            <PhotoProduit key={image.url} url={image.url} enRupture={produit.en_rupture} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-texte-discret">
              <IconeSansPhoto />
            </div>
          )}

          {produit.en_rupture && (
            <span className="absolute left-2 top-2 rounded-full bg-texte px-2.5 py-1 text-xs font-semibold text-texte-sur-principale">
              {t('commerce.enRupture')}
            </span>
          )}

          {quantiteDansPanier > 0 && (
            <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-principale-fonce px-2 text-sm font-bold text-texte-sur-principale shadow-doux">
              <span aria-hidden="true">{quantiteDansPanier}</span>
              <span className="sr-only">{t('commerce.dansLePanier', { quantite: quantiteDansPanier })}</span>
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-3 pb-1 pt-3">
          <p className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-texte">
            {produit.nom}
          </p>
          <div className="flex min-h-5 items-center">
            <ResumeNote note_moyenne={produit.note_moyenne} nb_avis={produit.nb_avis} />
          </div>
          <p
            className={`flex min-h-11 items-center text-base font-bold ${peutAjouter ? 'pr-12' : ''} ${produit.en_rupture ? 'text-texte-secondaire' : 'text-principale-fonce'}`}
          >
            {formaterPrix(produit.prix, langue)}
          </p>
        </div>
      </button>

      {peutAjouter && (
        <>
          <button
            type="button"
            aria-label={t('commerce.ajouterAuPanier', { nom: produit.nom })}
            onClick={surAjout}
            className={`absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full text-texte-sur-principale shadow-moyen transition duration-300 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale ${ajoute ? 'bg-succes' : 'bg-principale-fonce'}`}
          >
            {ajoute ? (
              <span className="animate-logo motion-reduce:animate-none">
                <IconeCoche />
              </span>
            ) : (
              <IconePlus />
            )}
          </button>
          <span role="status" className="sr-only">
            {ajoute ? t('commerce.dansLePanier', { quantite: quantiteDansPanier }) : ''}
          </span>
        </>
      )}
    </article>
  )
}