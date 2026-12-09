import { Mascotte } from '../mascotte'
import type { HumeurMascotte } from '../mascotte'

type Proprietes = {
  // Humeur de la mascotte : « triste » pour un panier vide, « attentif » pour une recherche sans resultat.
  humeur: HumeurMascotte
  // Message affiche sous la mascotte.
  message: string
  // Texte et action du bouton. Sans les deux, pas de bouton.
  texteBouton?: string
  surBouton?: () => void
}

// Taille de la mascotte (en pixels) dans un ecran vide.
const TAILLE_MASCOTTE = 112

// Ecran « il n'y a rien ici » : la mascotte, une phrase, et si besoin un bouton pour s'en sortir.
// Remplace le simple texte gris du panier vide, du catalogue vide et de la recherche sans resultat.
// La mascotte apparait en grossissant avec un petit rebond, le message monte en douceur.
// La mascotte est decorative : c'est le message qui est lu par les lecteurs d'ecran.
// Les mouvements sont coupes pour les personnes qui reduisent les animations.
export function EtatVide({ humeur, message, texteBouton, surBouton }: Proprietes) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <div aria-hidden="true" className="animate-logo motion-reduce:animate-none">
        <Mascotte humeur={humeur} taille={TAILLE_MASCOTTE} />
      </div>

      <p
        role="status"
        className="max-w-xs text-base text-texte-secondaire animate-monte motion-reduce:animate-none"
      >
        {message}
      </p>

      {texteBouton !== undefined && surBouton !== undefined && (
        <button
          type="button"
          onClick={surBouton}
          className="flex min-h-11 items-center rounded-full border-2 border-principale-fonce px-5 text-sm font-semibold text-principale-fonce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
        >
          {texteBouton}
        </button>
      )}
    </div>
  )
}