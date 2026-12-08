import { utiliserLangue } from '../../hooks/utiliser-langue'
import { QUANTITE_MAX } from '../../brouillon-hors-connexion/panier'

type Proprietes = {
  quantite: number
  changer: (quantite: number) => void
  // Nom du produit, lu par les lecteurs d'ecran.
  nom: string
  // Plus petite valeur possible : 1 sur la fiche produit, 0 dans le panier (0 retire la ligne).
  minimum?: number
  // Vrai pendant l'envoi de la commande : le panier ne doit plus changer.
  desactive?: boolean
}

const BOUTON =
  'flex h-11 w-11 items-center justify-center rounded-full border border-bordure-forte bg-surface text-texte transition active:scale-90 disabled:opacity-40 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale'

// Signe moins, ou signe plus quand "plus" est vrai.
function Signe({ plus = false }: { plus?: boolean }) {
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
      <path d="M5 12h14" />
      {plus && <path d="M12 5v14" />}
    </svg>
  )
}

// Choix d'une quantite : bouton moins, nombre, bouton plus. Grands boutons pour le doigt.
export function SelecteurQuantite({ quantite, changer, nom, minimum = 1, desactive = false }: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <div role="group" aria-label={t('commerce.quantiteDe', { nom })} className="flex items-center gap-1">
      <button
        type="button"
        aria-label={t('commerce.diminuerQuantite', { nom })}
        disabled={desactive || quantite <= minimum}
        onClick={() => changer(quantite - 1)}
        className={BOUTON}
      >
        <Signe />
      </button>

      <span aria-live="polite" className="min-w-10 text-center text-lg font-bold tabular-nums text-texte">
        {quantite}
      </span>

      <button
        type="button"
        aria-label={t('commerce.augmenterQuantite', { nom })}
        disabled={desactive || quantite >= QUANTITE_MAX}
        onClick={() => changer(quantite + 1)}
        className={BOUTON}
      >
        <Signe plus />
      </button>
    </div>
  )
}