import { useState } from 'react'
import { Navigate } from 'react-router'
import { CarteQrBoutique } from '../../composants-catalogue/carte-qr-boutique'
import { FormulaireCategorie } from '../../composants-catalogue/formulaire-categorie'
import { FormulaireProduit } from '../../composants-catalogue/formulaire-produit'
import { ListeCategories } from '../../composants-catalogue/liste-categories'
import { ListeProduits } from '../../composants-catalogue/liste-produits'
import { utiliserCategories } from '../../hooks/utiliser-categories'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import { utiliserProduits, type ActionsProduits } from '../../hooks/utiliser-produits'
import type { ErreurService } from '../../services/api'
import type { CategorieProduit, Produit } from '../../types/catalogue'

// Page du catalogue (jour 3 du catalogue) : le responsable construit son catalogue sans toucher a l'API.
// - colonne de gauche : les categories (choisir, creer, modifier, cacher, supprimer) ;
// - colonne de droite : les produits de la categorie choisie, ou de toutes (creer, modifier,
//   cacher, mettre en rupture, supprimer) ;
// - le formulaire d'une categorie s'ouvre au-dessus des categories, celui d'un produit au-dessus
//   des produits (avec l'apercu de la carte et les images) ;
// - le Responsable modifie tout ; le Gestionnaire lit seulement (aucun bouton, aucun formulaire) ;
// - l'administrateur DTS n'a pas d'organisation : il est renvoye a l'accueil.
// La page n'appelle pas l'API : tout vient de utiliserCategories et utiliserProduits. Elle garde
// seulement la categorie choisie et le formulaire ouvert, et elle recharge les listes quand un
// changement touche l'autre (nombre de produits d'une categorie, produits apres un enregistrement).

type PropsEchec = {
  erreur: ErreurService
  surReessayer: () => void
}

// Echec du chargement des categories : pas de reseau (statut 0) ou erreur generale, avec "Reessayer".
function BlocEchec({ erreur, surReessayer }: PropsEchec) {
  const { t } = utiliserLangue()

  return (
    <div className="rounded-lg border border-bordure bg-surface p-5 shadow-doux">
      <p role="alert" className="m-0 text-sm text-erreur">
        {erreur.statut === 0 ? t('commun.erreurReseau') : t('catalogue.page.erreur')}
      </p>
      <button
        type="button"
        onClick={surReessayer}
        className="mt-3 min-h-11 rounded-md border border-bordure-champ px-4 text-sm font-semibold text-texte transition-colors hover:bg-accent-fond"
      >
        {t('commun.reessayer')}
      </button>
    </div>
  )
}

export function PageCatalogue() {
  const { t } = utiliserLangue()

  // null = tous les produits.
  const [categorieChoisie, setCategorieChoisie] = useState<string | null>(null)
  // null = formulaire ferme ; categorie null = creation.
  const [formulaireCategorie, setFormulaireCategorie] = useState<{
    categorie: CategorieProduit | null
  } | null>(null)
  // null = formulaire ferme ; produit null = creation.
  const [formulaireProduit, setFormulaireProduit] = useState<{ produit: Produit | null } | null>(
    null,
  )

  const categories = utiliserCategories()
  const produits = utiliserProduits(categorieChoisie)

  // L'administrateur DTS n'a pas d'organisation : rien a gerer ici.
  if (categories.acces === 'aucun') {
    return <Navigate to="/" replace />
  }

  const peutModifier = categories.peutModifier
  const listeCategories = categories.categories

  // Supprimer un produit change le nombre de produits de sa categorie : on remet les compteurs a jour.
  const actionsProduits: ActionsProduits = {
    ...produits.actions,
    supprimer: async (id: string): Promise<boolean> => {
      const reussi = await produits.actions.supprimer(id)
      if (reussi) {
        categories.recharger()
      }
      return reussi
    },
  }

  // Apres un enregistrement : les produits et les compteurs des categories ont change.
  function rechargerTout(): void {
    produits.recharger()
    categories.recharger()
  }

  function fermerFormulaireProduit(): void {
    setFormulaireProduit(null)
    rechargerTout()
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header>
        <h1 className="font-titre text-2xl font-bold text-texte">{t('catalogue.page.titre')}</h1>
        <p className="mt-1 text-texte-secondaire">
          {peutModifier ? t('catalogue.page.sousTitre') : t('catalogue.page.sousTitreGestionnaire')}
        </p>
      </header>

      <CarteQrBoutique />

      {categories.chargement && listeCategories === null && (
        <p role="status" className="m-0 text-sm text-texte-secondaire">
          {t('catalogue.page.chargement')}
        </p>
      )}

      {categories.erreur !== null && listeCategories === null && (
        <BlocEchec erreur={categories.erreur} surReessayer={categories.recharger} />
      )}

      {listeCategories !== null && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            {peutModifier && formulaireCategorie !== null && (
              <FormulaireCategorie
                key={formulaireCategorie.categorie?.id ?? 'nouvelle'}
                categorie={formulaireCategorie.categorie}
                actions={categories.actions}
                surFermer={() => setFormulaireCategorie(null)}
              />
            )}
            <ListeCategories
              categories={listeCategories}
              categorieChoisie={categorieChoisie}
              surChoisir={setCategorieChoisie}
              peutModifier={peutModifier}
              actions={categories.actions}
              suppression={categories.suppression}
              surCreer={() => setFormulaireCategorie({ categorie: null })}
              surModifier={(categorie) => setFormulaireCategorie({ categorie })}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {peutModifier && formulaireProduit !== null && (
              <FormulaireProduit
                key={formulaireProduit.produit?.id ?? 'nouveau'}
                produit={formulaireProduit.produit}
                categories={listeCategories}
                categorieInitialeId={categorieChoisie}
                surEnregistre={rechargerTout}
                surFermer={fermerFormulaireProduit}
              />
            )}
            <ListeProduits
              produits={produits.produits}
              categories={listeCategories}
              categorieChoisie={categorieChoisie}
              chargement={produits.chargement}
              erreur={produits.erreur}
              surReessayer={produits.recharger}
              peutModifier={peutModifier}
              actions={actionsProduits}
              surCreer={() => setFormulaireProduit({ produit: null })}
              surModifier={(produit) => setFormulaireProduit({ produit })}
            />
          </div>
        </div>
      )}
    </div>
  )
}