import { utiliserLangue } from '../../hooks/utiliser-langue'
import { formaterPrix } from '../../utilitaires/prix'

type Proprietes = {
  // Nombre total d'articles du panier.
  nombreArticles: number
  // Total affiche en FCFA : le serveur recalcule le vrai total.
  total: number
  // Ouvre l'ecran du panier.
  ouvrir: () => void
}

// Barre du bas du catalogue et de la fiche produit : nombre d'articles, « Voir le panier » et total.
// Elle reste collee en bas pendant le defilement. Rien ne s'affiche quand le panier est vide.
// A poser en dernier enfant d'une page en colonne haute d'au moins un ecran (flex flex-col min-h-svh).
export function BarrePanier({ nombreArticles, total, ouvrir }: Proprietes) {
  const { t, langue } = utiliserLangue()

  if (nombreArticles === 0) {
    return null
  }

  return (
    <div className="sticky bottom-0 z-20 mt-auto border-t border-bordure bg-fond/95 backdrop-blur">
      <div className="mx-auto w-full max-w-md px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          onClick={ouvrir}
          className="flex min-h-14 w-full items-center gap-3 rounded-full bg-principale-fonce px-4 text-texte-sur-principale shadow-moyen transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
        >
          <span
            aria-hidden="true"
            className="flex h-8 min-w-8 items-center justify-center rounded-full bg-surface px-2 text-sm font-bold text-principale-fonce"
          >
            {nombreArticles}
          </span>
          <span className="flex-1 text-left text-base font-semibold">
            {t('commerce.voirPanier')}
            <span className="sr-only">{t('commerce.nombreArticles', { nombre: nombreArticles })}</span>
          </span>
          <span className="text-base font-bold">{formaterPrix(total, langue)}</span>
        </button>
      </div>
    </div>
  )
}