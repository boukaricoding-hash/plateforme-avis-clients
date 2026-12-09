import { utiliserLangue } from '../../hooks/utiliser-langue'
import { Mascotte } from '../mascotte'

type Proprietes = {
  // Nom de l'organisation, affiche dans « Bienvenue chez ... ».
  nom: string
}

// Taille de la mascotte (en pixels) : assez grande pour se voir, assez petite pour laisser la place au texte.
const TAILLE_MASCOTTE = 96

// Bloc d'accueil du catalogue : un message de bienvenue a gauche, la mascotte a droite.
// Le texte monte en douceur a l'ouverture, et la mascotte fait un petit saut avec deux rebonds.
// La mascotte est purement decorative (aucun texte pour les lecteurs d'ecran) : le message suffit.
// Les mouvements sont coupes pour les personnes qui reduisent les animations.
export function AccueilCatalogue({ nom }: Proprietes) {
  const { t } = utiliserLangue()

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1 animate-monte motion-reduce:animate-none">
        <p className="break-words font-titre text-2xl font-semibold leading-tight text-texte">
          {t('commerce.accueilTitre', { nom })}
        </p>
        <p className="text-base text-texte-secondaire">{t('commerce.accueilSousTitre')}</p>
      </div>

      <div aria-hidden="true" className="shrink-0 animate-saut motion-reduce:animate-none">
        <Mascotte humeur="accueil" taille={TAILLE_MASCOTTE} />
      </div>
    </div>
  )
}