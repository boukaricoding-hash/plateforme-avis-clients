import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ActionsProduits } from '../hooks/utiliser-produits'
import type { Produit } from '../types/catalogue'
import { formaterPrix } from '../utilitaires/prix'

// Carte d'un produit dans la liste du catalogue (ecran du catalogue, jour 3) :
// - la premiere image du produit (ou "Pas d'image"), chargee seulement quand la carte approche
//   de l'ecran ;
// - le nom, la categorie, la description (3 lignes au plus) et le prix en FCFA ;
// - "Cache" si le produit est cache du catalogue, "En rupture" s'il est visible mais impossible
//   a commander (le texte est toujours ecrit : la couleur seule ne suffit pas) ;
// - la rubrique de mise en avant (Nouveautes, Coups de coeur, A decouvrir), si le produit en a une ;
// - le Responsable a quatre boutons : modifier (ouvre le formulaire de la page), cacher ou afficher,
//   marquer en rupture ou remettre en vente, supprimer (confirmation du navigateur) ;
// - le Gestionnaire lit seulement (aucun bouton, le serveur refuse ses ecritures de toute facon).
// Ce composant n'appelle pas l'API et n'affiche aucune erreur : les actions viennent de
// utiliserProduits, et la liste affiche le message d'echec une seule fois, au-dessus des cartes.

type Proprietes = {
  produit: Produit
  // Nom de la categorie du produit ; null si elle n'est pas dans la liste chargee.
  nomCategorie: string | null
  peutModifier: boolean
  actions: ActionsProduits
  // Ouvre le formulaire de modification pour ce produit (Responsable seulement).
  surModifier: (produit: Produit) => void
}

const CLASSE_BOUTON =
  'min-h-11 rounded-md border border-bordure-champ bg-fond px-3 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'
const CLASSE_BOUTON_DANGER =
  'min-h-11 rounded-md border border-erreur bg-fond px-3 text-sm font-medium text-erreur transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'
const CLASSE_PASTILLE =
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium'

export function CarteProduit({
  produit,
  nomCategorie,
  peutModifier,
  actions,
  surModifier,
}: Proprietes) {
  const { t, langue } = utiliserLangue()

  // Les images arrivent deja rangees dans l'ordre choisi : la premiere est la photo de la carte.
  const image = produit.images[0]

  async function supprimer(): Promise<void> {
    if (!window.confirm(t('catalogue.produits.confirmerSuppression', { nom: produit.nom }))) {
      return
    }
    await actions.supprimer(produit.id)
  }

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-bordure bg-surface">
      {image !== undefined ? (
        <img
          src={image.url}
          alt=""
          loading="lazy"
          className="aspect-[4/3] w-full bg-surface-douce object-cover"
        />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-douce text-sm text-texte-discret">
          {t('catalogue.produits.sansImage')}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {!produit.actif && (
            <span className={`${CLASSE_PASTILLE} border-bordure text-texte-discret`}>
              {t('catalogue.produits.cache')}
            </span>
          )}
          {produit.en_rupture && (
            <span className={`${CLASSE_PASTILLE} border-erreur text-erreur`}>
              {t('catalogue.produits.enRupture')}
            </span>
          )}
          {produit.mise_en_avant !== null && (
            <span className={`${CLASSE_PASTILLE} border-principale text-principale`}>
              {t(`catalogue.rubriques.${produit.mise_en_avant}`)}
            </span>
          )}
        </div>

        <h3
          className={`m-0 text-base font-semibold ${produit.actif ? 'text-texte' : 'text-texte-discret'}`}
        >
          {produit.nom}
        </h3>
        {nomCategorie !== null && (
          <p className="m-0 text-xs text-texte-secondaire">{nomCategorie}</p>
        )}
        {produit.description !== null && (
          <p className="m-0 line-clamp-3 text-sm text-texte-secondaire">{produit.description}</p>
        )}
        <p className="m-0 mt-auto pt-1 text-base font-semibold text-texte">
          {formaterPrix(produit.prix, langue)}
        </p>
      </div>

      {peutModifier && (
        <div className="flex flex-wrap gap-2 px-3 pb-3">
          <button
            type="button"
            disabled={actions.enCours}
            onClick={() => surModifier(produit)}
            aria-label={t('catalogue.produits.modifierNom', { nom: produit.nom })}
            className={CLASSE_BOUTON}
          >
            {t('catalogue.produits.modifier')}
          </button>
          <button
            type="button"
            disabled={actions.enCours}
            onClick={() => void actions.changerActif(produit.id, !produit.actif)}
            aria-label={
              produit.actif
                ? t('catalogue.produits.cacherNom', { nom: produit.nom })
                : t('catalogue.produits.afficherNom', { nom: produit.nom })
            }
            className={CLASSE_BOUTON}
          >
            {produit.actif ? t('catalogue.produits.cacher') : t('catalogue.produits.afficher')}
          </button>
          <button
            type="button"
            disabled={actions.enCours}
            onClick={() => void actions.changerRupture(produit.id, !produit.en_rupture)}
            aria-label={
              produit.en_rupture
                ? t('catalogue.produits.remettreEnVenteNom', { nom: produit.nom })
                : t('catalogue.produits.marquerRuptureNom', { nom: produit.nom })
            }
            className={CLASSE_BOUTON}
          >
            {produit.en_rupture
              ? t('catalogue.produits.remettreEnVente')
              : t('catalogue.produits.marquerRupture')}
          </button>
          <button
            type="button"
            disabled={actions.enCours}
            onClick={() => void supprimer()}
            aria-label={t('catalogue.produits.supprimerNom', { nom: produit.nom })}
            className={CLASSE_BOUTON_DANGER}
          >
            {t('catalogue.produits.supprimer')}
          </button>
        </div>
      )}
    </li>
  )
}