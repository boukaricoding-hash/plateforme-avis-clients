import { useEffect, useState } from 'react'
import { utiliserLangue } from '../../hooks/utiliser-langue'

type Proprietes = {
  // Action du retour (catalogue, fiche produit, panier).
  retour: () => void
  // Hauteur, en rem, au-dessus du bas de l'ecran. 1 par defaut ; plus si une barre est collee en bas (panier).
  decalageBas?: number
}

// Distance de defilement (en pixels) en dessous de laquelle le bouton reste toujours visible.
const HAUT_DE_PAGE = 80

// Mouvement minimal (en pixels) avant de cacher ou de montrer le bouton : evite qu'il clignote.
const MOUVEMENT_MIN = 8

// Fleche de retour.
function IconeRetour() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </svg>
  )
}

// Bouton de retour flottant : un petit rond en bas a gauche de l'ecran, au-dessus du contenu.
// Il se cache quand on descend dans la page et revient des qu'on remonte (ou en haut de page),
// pour ne jamais gener la lecture. Il respecte la zone sure du telephone (barre du bas).
// Quand il est cache, il ne prend plus les touches et n'est plus atteignable au clavier.
export function BoutonRetourFlottant({ retour, decalageBas = 1 }: Proprietes) {
  const { t } = utiliserLangue()
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let derniere = window.scrollY

    function surDefilement() {
      const actuelle = window.scrollY
      const ecart = actuelle - derniere
      if (Math.abs(ecart) < MOUVEMENT_MIN) {
        return
      }
      derniere = actuelle
      setVisible(actuelle < HAUT_DE_PAGE || ecart < 0)
    }

    window.addEventListener('scroll', surDefilement, { passive: true })
    return () => {
      window.removeEventListener('scroll', surDefilement)
    }
  }, [])

  return (
    <button
      type="button"
      aria-label={t('commerce.retour')}
      onClick={retour}
      inert={!visible}
      style={{ bottom: `calc(env(safe-area-inset-bottom, 0px) + ${decalageBas}rem)` }}
      className={`fixed left-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-bordure bg-fond/80 text-texte shadow-moyen backdrop-blur-md transition-all duration-300 ease-out active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale motion-reduce:transition-none ${visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
    >
      <IconeRetour />
    </button>
  )
}