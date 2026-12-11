import { useState } from 'react'
import { NOTES_PRODUITS_MAX } from '../../brouillon-hors-connexion/brouillon'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ProduitANoter, ValeurProduitsANoter } from '../../hooks/utiliser-produits-a-noter'
import { BarreRecherche } from '../commerce/barre-recherche'
import { ResumeNote } from '../commerce/etoiles-note'

const ETOILES = [1, 2, 3, 4, 5]

type Proprietes = {
  // Produits commandes d'abord, puis les autres (voir utiliserProduitsANoter).
  produits: ProduitANoter[]
  texteRecherche: ValeurProduitsANoter['texteRecherche']
  enRecherche: boolean
  changerRecherche: ValeurProduitsANoter['changerRecherche']
  // Notes deja donnees (identifiant du produit -> note de 1 a 5).
  notes: Record<string, number>
  // null = le client retire sa note.
  changerNote: (produitId: string, note: number | null) => void
}

// Une vignette de la rangee : photo, marque "Commande", nom, note moyenne et note du client.
function Vignette({
  element,
  choisie,
  maNote,
  choisir,
}: {
  element: ProduitANoter
  choisie: boolean
  maNote: number | undefined
  choisir: () => void
}) {
  const { t } = utiliserLangue()
  const { produit, commande } = element
  const image = [...produit.images].sort((a, b) => a.ordre - b.ordre).at(0)

  return (
    <button
      type="button"
      aria-pressed={choisie}
      onClick={choisir}
      className={`flex w-32 shrink-0 snap-start flex-col overflow-hidden rounded-[var(--rayon-lg)] border-2 bg-surface text-left transition active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-principale ${choisie ? 'border-principale' : 'border-bordure'}`}
    >
      <span className="relative block aspect-[4/3] w-full bg-surface-douce">
        {image !== undefined && (
          <img src={image.url} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        {commande && (
          <span className="absolute left-1 top-1 rounded-full bg-principale-fonce px-2 py-0.5 text-xs font-semibold text-texte-sur-principale">
            {t('commerce.noter.commande')}
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-2">
        <span className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-texte">
          {produit.nom}
        </span>
        <span className="flex min-h-4 items-center">
          <ResumeNote note_moyenne={produit.note_moyenne} nb_avis={produit.nb_avis} />
        </span>
        <span className="min-h-4 text-xs font-bold text-principale-fonce">
          {maNote !== undefined && t('commerce.noter.votreNote', { note: maNote })}
        </span>
      </span>
    </button>
  )
}

// Etape "Que souhaitez-vous noter ?" : recherche, rangee a faire glisser, puis les etoiles
// du produit choisi. Seuls les produits commandes peuvent etre notes.
export function ChoixProduit({
  produits,
  texteRecherche,
  enRecherche,
  changerRecherche,
  notes,
  changerNote,
}: Proprietes) {
  const { t } = utiliserLangue()
  const [choisiId, setChoisiId] = useState<string | null>(null)

  // Par defaut : le premier produit commande.
  const choisi =
    produits.find((element) => element.produit.id === choisiId) ??
    produits.find((element) => element.commande)
  const maNote = choisi === undefined ? undefined : notes[choisi.produit.id]
  const limiteAtteinte = maNote === undefined && Object.keys(notes).length >= NOTES_PRODUITS_MAX

  return (
    <div className="flex flex-col gap-4">
      <BarreRecherche
        valeur={texteRecherche}
        changer={changerRecherche}
        effacer={() => changerRecherche('')}
      />

      <div className="flex snap-x gap-3 overflow-x-auto pb-2">
        {produits.map((element) => (
          <Vignette
            key={element.produit.id}
            element={element}
            choisie={element.produit.id === choisi?.produit.id}
            maNote={notes[element.produit.id]}
            choisir={() => setChoisiId(element.produit.id)}
          />
        ))}
      </div>

      <p role="status" className="text-center text-sm text-texte-secondaire">
        {produits.length === 0 && !enRecherche && t('commerce.noter.aucun')}
      </p>

      {choisi !== undefined && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-base font-bold text-texte">{choisi.produit.nom}</p>

          {!choisi.commande ? (
            <p className="text-sm text-texte-secondaire">{t('commerce.noter.nonCommande')}</p>
          ) : limiteAtteinte ? (
            <p className="text-sm text-texte-secondaire">
              {t('commerce.noter.maximum', { nombre: NOTES_PRODUITS_MAX })}
            </p>
          ) : (
            <div className="flex items-center justify-center gap-1">
              {ETOILES.map((rang) => (
                <button
                  key={rang}
                  type="button"
                  aria-pressed={rang === maNote}
                  aria-label={t('question.etoiles', { note: rang })}
                  // Toucher a nouveau la note choisie la retire.
                  onClick={() => changerNote(choisi.produit.id, rang === maNote ? null : rang)}
                  className="flex h-12 w-12 items-center justify-center rounded-full transition active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    className={`h-10 w-10 transition-colors ${rang <= (maNote ?? 0) ? 'fill-decor stroke-principale-fonce' : 'fill-surface stroke-bordure-forte'}`}
                  >
                    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z" />
                  </svg>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}