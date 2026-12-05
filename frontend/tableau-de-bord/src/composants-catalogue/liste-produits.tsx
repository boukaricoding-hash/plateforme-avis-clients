import { useId } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ActionsProduits } from '../hooks/utiliser-produits'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import type { CategorieProduit, Produit } from '../types/catalogue'
import { CarteProduit } from './carte-produit'

// Liste des produits de l'ecran du catalogue (jour 3) : grille de cartes a droite des categories.
// - le titre est "Produits", ou "Produits : <categorie>" quand une categorie est choisie ;
// - le Responsable a le bouton "Ajouter un produit" (ouvre le formulaire de la page). Un produit
//   a toujours une categorie : sans categorie, le bouton est remplace par une phrase qui dit
//   d'en creer une d'abord ;
// - la liste affiche une seule fois, au-dessus des cartes, le message d'echec d'une action
//   (cacher, rupture, suppression) ; les cartes, elles, n'affichent aucune erreur ;
// - si le chargement echoue, un message et un bouton "Reessayer" remplacent la grille ;
// - le Gestionnaire lit seulement (aucun bouton de modification).
// Ce composant n'appelle pas l'API : les produits et les actions viennent de utiliserProduits.

type Proprietes = {
  // null tant que les produits ne sont pas charges.
  produits: Produit[] | null
  categories: CategorieProduit[]
  // Identifiant de la categorie choisie ; null = tous les produits.
  categorieChoisie: string | null
  chargement: boolean
  // Erreur du chargement de la liste (null = tout va bien).
  erreur: ErreurService | null
  surReessayer: () => void
  peutModifier: boolean
  actions: ActionsProduits
  // Ouvre le formulaire pour creer un produit (Responsable seulement).
  surCreer: () => void
  // Ouvre le formulaire pour modifier ce produit (Responsable seulement).
  surModifier: (produit: Produit) => void
}

type Traduire = ValeurContexteLangue['t']

const CLASSE_BOUTON_SECONDAIRE =
  'min-h-11 rounded-md border border-bordure-champ bg-fond px-3 text-sm font-medium text-texte transition-colors hover:bg-surface-douce'

// Message d'echec : reseau, droits, produit introuvable (action) ou erreur generale.
// chargementListe : vrai pour l'echec du chargement, faux pour celui d'un bouton d'une carte.
function texteErreur(erreur: ErreurService, chargementListe: boolean, t: Traduire): string {
  if (erreur.statut === 0) {
    return t('commun.erreurReseau')
  }
  if (erreur.statut === 403) {
    return t('catalogue.produits.erreurDroits')
  }
  if (erreur.statut === 404 && !chargementListe) {
    return t('catalogue.produits.erreurIntrouvable')
  }
  return chargementListe ? t('catalogue.produits.erreurChargement') : t('catalogue.produits.erreur')
}

export function ListeProduits({
  produits,
  categories,
  categorieChoisie,
  chargement,
  erreur,
  surReessayer,
  peutModifier,
  actions,
  surCreer,
  surModifier,
}: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()

  // Nom de la categorie de chaque produit, et de la categorie choisie (pour le titre).
  const nomsCategories = new Map(categories.map((categorie) => [categorie.id, categorie.nom]))
  const nomChoisi = categorieChoisie === null ? null : (nomsCategories.get(categorieChoisie) ?? null)

  const messageChargement = erreur === null ? null : texteErreur(erreur, true, t)
  const messageAction = actions.erreur === null ? null : texteErreur(actions.erreur, false, t)

  return (
    <section aria-labelledby={idTitre} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={idTitre} className="m-0 text-lg font-semibold text-texte">
          {nomChoisi === null
            ? t('catalogue.produits.titre')
            : t('catalogue.produits.titreCategorie', { nom: nomChoisi })}
        </h2>
        {peutModifier && categories.length > 0 && (
          <button
            type="button"
            disabled={actions.enCours}
            onClick={surCreer}
            className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t('catalogue.produits.ajouter')}
          </button>
        )}
      </div>

      {peutModifier && categories.length === 0 && (
        <p className="m-0 text-sm text-texte-secondaire">
          {t('catalogue.produits.creerCategorieAvant')}
        </p>
      )}

      {messageAction !== null && (
        <p
          role="alert"
          className="m-0 rounded-md border border-erreur bg-surface p-3 text-sm text-erreur"
        >
          {messageAction}
        </p>
      )}

      {messageChargement !== null && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="m-0 text-sm text-erreur">
            {messageChargement}
          </p>
          <button type="button" onClick={surReessayer} className={CLASSE_BOUTON_SECONDAIRE}>
            {t('commun.reessayer')}
          </button>
        </div>
      )}

      {messageChargement === null && chargement && produits === null && (
        <p role="status" className="m-0 text-sm text-texte-secondaire">
          {t('commun.chargement')}
        </p>
      )}

      {messageChargement === null && produits !== null && produits.length === 0 && (
        <p className="m-0 rounded-lg border border-bordure bg-surface p-4 text-sm text-texte-secondaire">
          {categorieChoisie !== null
            ? t('catalogue.produits.videCategorie')
            : peutModifier
              ? t('catalogue.produits.videResponsable')
              : t('catalogue.produits.vide')}
        </p>
      )}

      {messageChargement === null && produits !== null && produits.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {produits.map((produit) => (
            <CarteProduit
              key={produit.id}
              produit={produit}
              nomCategorie={nomsCategories.get(produit.categorie_id) ?? null}
              peutModifier={peutModifier}
              actions={actions}
              surModifier={surModifier}
            />
          ))}
        </ul>
      )}
    </section>
  )
}