import { useState } from 'react'
import { BarreRecherche } from '../../composants/commerce/barre-recherche'
import { CarrouselMisesEnAvant } from '../../composants/commerce/carrousel-mises-en-avant'
import { CarteProduit } from '../../composants/commerce/carte-produit'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { FiltresCategories } from '../../composants/commerce/filtres-categories'
import { OngletsMisesEnAvant } from '../../composants/commerce/onglets-mises-en-avant'
import { PaginationCatalogue } from '../../composants/commerce/pagination-catalogue'
import { utiliserCatalogue } from '../../hooks/utiliser-catalogue'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ValeurPanier } from '../../hooks/utiliser-panier'
import type { ImageProduit, ProduitPublic, ReponseQrPublic } from '../../types/commerce-public'
import { EcranErreur } from '../5-pages-erreur/ecran-erreur'

type Proprietes = {
  // Code du QR code : sert a lire le catalogue.
  code: string
  donnees: ReponseQrPublic
  // Panier commun au catalogue, a la fiche produit et a l'ecran du panier (cree par App.tsx).
  panier: ValeurPanier
  // Ouvre la fiche d'un produit.
  ouvrirProduit: (produitId: string) => void
  // Ouvre l'ecran du panier.
  ouvrirPanier: () => void
  // Retour vers l'ecran de choix. Donne seulement quand le QR propose les deux modules.
  retour?: () => void
}

// Nombre de cartes grises affichees pendant le tout premier chargement.
const CARTES_EN_ATTENTE = 6

// Adresse de la premiere image du produit (la plus petite position), ou null s'il n'a pas de photo.
function adressePremiereImage(images: ImageProduit[]): string | null {
  const premiere = images.reduce<ImageProduit | null>(
    (meilleure, image) => (meilleure === null || image.ordre < meilleure.ordre ? image : meilleure),
    null,
  )
  return premiere === null ? null : premiere.url
}

// Cartes grises du premier chargement : la grille garde sa forme, la page ne saute pas.
function CartesEnAttente() {
  const { t } = utiliserLangue()

  return (
    <div role="status" className="grid grid-cols-2 gap-3">
      <span className="sr-only">{t('commerce.chargementCatalogue')}</span>
      {Array.from({ length: CARTES_EN_ATTENTE }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="h-56 animate-pulse rounded-[var(--rayon-lg)] bg-surface-douce motion-reduce:animate-none"
        />
      ))}
    </div>
  )
}

// Ecran du catalogue : recherche, carrousel des mises en avant, rubriques, categories,
// grille de produits sur deux colonnes, pages.
// La recherche est repliee au depart : la loupe de l'entete la deplie (le contenu est pousse vers le bas)
// et la referme. En la fermant, la recherche est videe, donc le carrousel reprend sa place.
// Le carrousel se cache pendant une recherche (les resultats restent en haut de l'ecran) ;
// les rubriques restent visibles : on voit toujours celle qui est choisie.
// Le panier se remplit ici avec le bouton « + » ; l'icone du haut ouvre le panier.
// Au premier chargement sans reseau (ou catalogue inactif), on affiche la page d'erreur avec « Reessayer ».
// Si une erreur arrive apres, les produits deja affiches restent et un message avec « Reessayer » s'ajoute.
export function EcranCatalogue({
  code,
  donnees,
  panier,
  ouvrirProduit,
  ouvrirPanier,
  retour,
}: Proprietes) {
  const { t } = utiliserLangue()
  const catalogue = utiliserCatalogue(code)
  // true = la ligne de recherche est depliee.
  const [rechercheOuverte, setRechercheOuverte] = useState(false)

  if (catalogue.erreur !== null && catalogue.donnees === null) {
    return <EcranErreur erreur={catalogue.erreur} reessayer={catalogue.recharger} />
  }

  const lu = catalogue.donnees
  const produits: ProduitPublic[] = lu === null ? [] : lu.produits
  // Aucun produit a montrer, et la reponse correspond bien aux choix du client.
  const aucunProduit = lu !== null && !catalogue.enChargement && produits.length === 0

  // Premier clic sur la loupe : on deplie la recherche. Deuxieme clic : on la referme et on la vide.
  function basculerRecherche() {
    if (rechercheOuverte) {
      catalogue.effacerRecherche()
    }
    setRechercheOuverte(!rechercheOuverte)
  }

  function effacerFiltres() {
    catalogue.effacerRecherche()
    catalogue.choisirCategorie(null)
    catalogue.choisirRubrique(null)
  }

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce
        organisation={donnees.organisation}
        pointContact={donnees.point_contact}
        retour={retour}
        nombreArticles={panier.nombreArticles}
        ouvrirPanier={ouvrirPanier}
        basculerRecherche={basculerRecherche}
        rechercheOuverte={rechercheOuverte}
      />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-6 pt-4">
        <h1 className="sr-only">{t('commerce.catalogueTitre')}</h1>

        <BarreRecherche
          valeur={catalogue.texteRecherche}
          changer={catalogue.changerRecherche}
          effacer={catalogue.effacerRecherche}
          ouverte={rechercheOuverte}
        />

        {lu !== null && lu.mises_en_avant.length > 0 && catalogue.texteRecherche.trim() === '' && (
          <CarrouselMisesEnAvant produits={lu.mises_en_avant} ouvrir={ouvrirProduit} />
        )}

        {lu !== null && (
          <OngletsMisesEnAvant
            produits={lu.mises_en_avant}
            rubrique={catalogue.rubrique}
            choisir={catalogue.choisirRubrique}
          />
        )}

        {lu !== null && (
          <FiltresCategories
            categories={lu.categories}
            categorieId={catalogue.categorieId}
            choisir={catalogue.choisirCategorie}
          />
        )}

        {catalogue.erreur !== null && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-[var(--rayon-md)] border border-bordure bg-surface p-3 text-sm text-texte"
          >
            <p className="min-w-0 flex-1">{t('commerce.erreurPage')}</p>
            <button
              type="button"
              onClick={catalogue.recharger}
              className="flex min-h-11 shrink-0 items-center rounded-full border border-principale-fonce px-4 font-semibold text-principale-fonce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              {t('commerce.reessayer')}
            </button>
          </div>
        )}

        {lu === null && <CartesEnAttente />}

        {lu !== null && produits.length > 0 && (
          <ul
            aria-busy={catalogue.enChargement}
            className={
              'grid grid-cols-2 gap-3 transition-opacity ' +
              (catalogue.enChargement ? 'opacity-60' : 'opacity-100')
            }
          >
            {produits.map((produit) => (
              <li key={produit.id} className="flex">
                <div className="w-full">
                  <CarteProduit
                    produit={produit}
                    ouvrir={ouvrirProduit}
                    quantiteDansPanier={panier.quantiteDe(produit.id)}
                    ajouter={() =>
                      panier.ajouter({
                        produit_id: produit.id,
                        nom: produit.nom,
                        prix: produit.prix,
                        image_url: adressePremiereImage(produit.images),
                      })
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {aucunProduit && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="text-base text-texte-secondaire">
              {catalogue.filtreActif ? t('commerce.aucunResultat') : t('commerce.catalogueVide')}
            </p>
            {catalogue.filtreActif && (
              <button
                type="button"
                onClick={effacerFiltres}
                className="flex min-h-11 items-center rounded-full border-2 border-principale-fonce px-5 text-sm font-semibold text-principale-fonce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
              >
                {t('commerce.effacerFiltres')}
              </button>
            )}
          </div>
        )}

        {lu !== null && (
          <PaginationCatalogue
            page={lu.pagination.page}
            pages={lu.pagination.pages}
            allerA={catalogue.allerA}
            desactive={catalogue.enChargement}
          />
        )}
      </main>
    </div>
  )
}