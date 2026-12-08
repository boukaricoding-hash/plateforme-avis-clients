import { useState } from 'react'
import { SelecteurLangue } from '../selecteur-langue'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { QuestionnairePublic } from '../../types/avis-public'

type Proprietes = {
  organisation: QuestionnairePublic['organisation']
  pointContact: QuestionnairePublic['point_contact']
  // Si elle est donnee, une fleche de retour s'affiche a gauche (fiche produit, panier).
  retour?: () => void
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
// A droite : le bouton de langue. Respecte la zone sure du telephone (encoche).
export function EnteteCommerce({ organisation, pointContact, retour }: Proprietes) {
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

        <SelecteurLangue />
      </div>
    </header>
  )
}