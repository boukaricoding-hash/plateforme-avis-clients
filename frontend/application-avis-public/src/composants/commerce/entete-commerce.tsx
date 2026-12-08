import { useState } from 'react'
import { SelecteurLangue } from '../selecteur-langue'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { QuestionnairePublic } from '../../types/avis-public'

type Proprietes = {
  organisation: QuestionnairePublic['organisation']
  pointContact: QuestionnairePublic['point_contact']
  // Si elle est donnee, une fleche de retour s'affiche a gauche (fiche produit, panier).
  retour?: () => void
  // Nombre total d'articles du panier, affiche sur l'icone.
  nombreArticles?: number
  // Si elle est donnee, l'icone du panier s'affiche a cote du bouton de langue.
  ouvrirPanier?: () => void
  // Si elle est donnee, la loupe s'affiche a cote de l'icone du panier ; elle ouvre ou ferme la recherche.
  basculerRecherche?: () => void
  // true = la ligne de recherche est depliee (la loupe est alors mise en couleur).
  rechercheOuverte?: boolean
}

// Fleche de retour.
function IconeRetour() {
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
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </svg>
  )
}

// Icone de la loupe.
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
      className="h-6 w-6"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

// Icone du panier.
function IconePanier() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
    >
      <circle cx="9" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
      <path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6" />
    </svg>
  )
}

// Petit logo de l'organisation, ou son initiale si elle n'a pas de logo.
function LogoOrganisation({ organisation }: { organisation: Proprietes['organisation'] }) {
  // Si l'image du logo ne charge pas, on affiche l'initiale.
  const [logoEnErreur, setLogoEnErreur] = useState(false)

  const afficherLogo = organisation.logo_url !== null && !logoEnErreur
  const initiale = organisation.nom.trim().charAt(0).toUpperCase()

  return afficherLogo ? (
    <img
      src={organisation.logo_url ?? undefined}
      alt=""
      onError={() => setLogoEnErreur(true)}
      className="h-10 w-10 shrink-0 rounded-xl bg-surface object-contain p-1 shadow-doux"
    />
  ) : (
    <div
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-principale font-titre text-lg font-bold text-texte-sur-principale shadow-doux"
    >
      {initiale}
    </div>
  )
}

// Bandeau du haut des ecrans catalogue, produit et panier : fixe en haut pendant le defilement.
// A gauche : la fleche de retour (si besoin), le logo, le nom de l'organisation et le point de contact (« Table 12 »).
// A droite : la loupe et l'icone du panier (si besoin), puis le bouton de langue. Respecte la zone sure du telephone (encoche).
export function EnteteCommerce({
  organisation,
  pointContact,
  retour,
  nombreArticles = 0,
  ouvrirPanier,
  basculerRecherche,
  rechercheOuverte = false,
}: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <header className="sticky top-0 z-20 border-b border-bordure bg-fond/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-2">
          {retour !== undefined && (
            <button
              type="button"
              aria-label={t('commerce.retour')}
              onClick={retour}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--rayon-sm)] text-texte transition hover:bg-surface/60 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              <IconeRetour />
            </button>
          )}

          <LogoOrganisation organisation={organisation} />

          <div className="min-w-0">
            <p className="truncate font-titre text-base font-semibold leading-tight text-texte">
              {organisation.nom}
            </p>
            <p className="truncate text-sm leading-tight text-texte-secondaire">
              {pointContact.nom}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {basculerRecherche !== undefined && (
            <button
              type="button"
              aria-label={t('commerce.rechercher')}
              aria-expanded={rechercheOuverte}
              onClick={basculerRecherche}
              className={`flex h-11 w-11 items-center justify-center rounded-[var(--rayon-sm)] transition duration-300 hover:bg-surface/60 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale ${rechercheOuverte ? 'bg-surface/60 text-principale-fonce' : 'text-texte'}`}
            >
              <IconeLoupe />
            </button>
          )}

          {ouvrirPanier !== undefined && (
            <button
              type="button"
              onClick={ouvrirPanier}
              className="relative flex h-11 w-11 items-center justify-center rounded-[var(--rayon-sm)] text-texte transition hover:bg-surface/60 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              <IconePanier />
              <span className="sr-only">
                {t('commerce.voirPanier')}
                {nombreArticles > 0 && t('commerce.nombreArticles', { nombre: nombreArticles })}
              </span>
              {nombreArticles > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-principale-fonce px-1 text-xs font-bold text-texte-sur-principale"
                >
                  {nombreArticles}
                </span>
              )}
            </button>
          )}

          <SelecteurLangue />
        </div>
      </div>
    </header>
  )
}