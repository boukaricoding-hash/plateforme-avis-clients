import { useState } from 'react'
import { SelecteurQuantite } from './selecteur-quantite'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import { formaterPrix } from '../../utilitaires/prix'
import type { LignePanier as Ligne } from '../../types/commerce-public'

type Proprietes = {
  ligne: Ligne
  // Une quantite de 0 retire la ligne (c'est le panier qui s'en charge).
  modifierQuantite: (produitId: string, quantite: number) => void
  retirer: (produitId: string) => void
  // Vrai pendant l'envoi de la commande : le panier ne doit plus changer.
  desactive?: boolean
}

// Petite photo du produit, ou un fond uni s'il n'y en a pas ou si elle ne charge pas (hors connexion).
function Vignette({ url }: { url: string | null }) {
  const [enErreur, setEnErreur] = useState(false)

  return (
    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[var(--rayon-md)] bg-surface-douce">
      {url !== null && !enErreur && (
        <img
          src={url}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          onError={() => setEnErreur(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  )
}

// Une ligne du panier : photo, nom, prix de la ligne, quantite et bouton « Retirer ».
// A poser dans une liste <ul>.
export function LignePanier({ ligne, modifierQuantite, retirer, desactive = false }: Proprietes) {
  const { t, langue } = utiliserLangue()

  return (
    <li className="flex gap-3 rounded-[var(--rayon-lg)] border border-bordure bg-surface p-3 shadow-doux">
      <Vignette key={ligne.image_url} url={ligne.image_url} />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="line-clamp-2 text-sm font-semibold leading-5 text-texte">{ligne.nom}</p>
          <p className="text-base font-bold text-principale-fonce">
            {formaterPrix(ligne.prix * ligne.quantite, langue)}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SelecteurQuantite
            quantite={ligne.quantite}
            changer={(quantite) => modifierQuantite(ligne.produit_id, quantite)}
            nom={ligne.nom}
            minimum={0}
            desactive={desactive}
          />
          <button
            type="button"
            aria-label={t('commerce.retirerProduit', { nom: ligne.nom })}
            disabled={desactive}
            onClick={() => retirer(ligne.produit_id)}
            className="min-h-11 px-2 text-sm font-semibold text-texte-secondaire underline transition active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
          >
            {t('commerce.retirer')}
          </button>
        </div>
      </div>
    </li>
  )
}