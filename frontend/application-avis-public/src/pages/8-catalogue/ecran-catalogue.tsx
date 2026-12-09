import { useState } from 'react'
import { AccueilCatalogue } from '../../composants/commerce/accueil-catalogue'
import { Apparition } from '../../composants/commerce/apparition'
import { BarreRecherche } from '../../composants/commerce/barre-recherche'
import { BoutonRetourFlottant } from '../../composants/commerce/bouton-retour-flottant'
import { CarrouselMisesEnAvant } from '../../composants/commerce/carrousel-mises-en-avant'
import { CarteProduit } from '../../composants/commerce/carte-produit'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { EtatVide } from '../../composants/commerce/etat-vide'
import { FiltresCategories } from '../../composants/commerce/filtres-categories'
import { FondAmbiance } from '../../composants/commerce/fond-ambiance'
import { OngletsMisesEnAvant } from '../../composants/commerce/onglets-mises-en-avant'
import { PaginationCatalogue } from '../../composants/commerce/pagination-catalogue'
import { RayonCategorie } from '../../composants/commerce/rayon-categorie'
import { utiliserCatalogue } from '../../hooks/utiliser-catalogue'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ValeurPanier } from '../../hooks/utiliser-panier'
import { utiliserRayons } from '../../hooks/utiliser-rayons'
import type {
  CategorieCatalogue,
  ImageProduit,
  ProduitPublic,
  ReponseQrPublic,
} from '../../types/commerce-public'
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

// Les rayons arrivent l'un apres l'autre : attente entre deux rayons, et plafond pour que la suite ne tarde pas.
const DELAI_ENTRE_RAYONS_MS = 100
const RAYONS_ECHELONNES = 3

// Liste vide toujours identique : evite de relancer la lecture des rayons a chaque affichage.
const AUCUNE_CATEGORIE: CategorieCatalogue[] = []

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

// Rayons gris du premier chargement : un titre et une ligne de trois cartes, comme les vrais rayons.
function RayonsEnAttente() {
  const { t } = utiliserLangue()

  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">{t('commerce.chargementCatalogue')}</span>
      {[0, 1].map((rang) => (
        <div key={rang} aria-hidden="true" className="flex flex-col gap-3">
          <div className="h-6 w-40 animate-pulse rounded-full bg-surface-douce motion-reduce:animate-none" />
          <div className="-mx-4 flex gap-3 overflow-hidden px-4">
            {[0, 1, 2].map((carte) => (
              <div
                key={carte}
                className="h-56 w-40 shrink-0 animate-pulse rounded-[var(--rayon-lg)] bg-surface-douce motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// Ecran du catalogue.
// Page normale (ni recherche, ni categorie, ni rubrique choisie) : un accueil avec la mascotte sur un fond anime,
// le carrousel des mises en avant, les rubriques, les categories, puis un rayon par categorie
// (une ligne de cartes qui defile de gauche a droite). Les rayons apparaissent en fondu, l'un apres l'autre.
// « Voir tout » d'un rayon, ou une categorie choisie en haut : seulement cette categorie, en grille de deux colonnes.
// Une recherche ou une rubrique : les resultats en grille, avec les pages.
// La recherche est repliee au depart : la loupe de l'entete la deplie (le contenu est pousse vers le bas)
// et la referme. En la fermant, la recherche est videe, donc la page normale revient.
// Le carrousel se cache pendant une recherche (les resultats restent en haut de l'ecran) ;
// les rubriques restent visibles : on voit toujours celle qui est choisie.
// Le panier se remplit ici avec le bouton « + » ; l'icone du haut ouvre le panier.
// Le retour vers l'ecran de choix est un bouton flottant en bas a gauche (seulement si le QR propose les deux modules).
// Sans produit (catalogue vide, recherche sans resultat), la mascotte accompagne le message.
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

  const categories =
    catalogue.donnees === null ? AUCUNE_CATEGORIE : catalogue.donnees.categories
  const texteTrouve = catalogue.texteRecherche.trim() !== ''
  // Page normale : ni recherche, ni categorie, ni rubrique choisie. Seul cas ou les rayons sont lus.
  const pageNormale = !catalogue.filtreActif && !texteTrouve
  const rayons = utiliserRayons(code, categories, pageNormale)

  if (catalogue.erreur !== null && catalogue.donnees === null) {
    return <EcranErreur erreur={catalogue.erreur} reessayer={catalogue.recharger} />
  }

  const lu = catalogue.donnees
  const produits: ProduitPublic[] = lu === null ? [] : lu.produits
  // Les rayons sont montres sur la page normale. Si aucun rayon ne peut etre lu, on garde la grille.
  const modeRayons =
    pageNormale && lu !== null && (rayons.enChargement || rayons.rayons.length > 0)
  const rayonsEnAttente = modeRayons && rayons.rayons.length === 0
  // Aucun produit a montrer, et la reponse correspond bien aux choix du client.
  const aucunProduit =
    lu !== null && !modeRayons && !catalogue.enChargement && produits.length === 0

  // Titre de la grille quand une recherche ou une categorie est choisie.
  const categorieChoisie =
    catalogue.categorieId === null
      ? null
      : (categories.find((categorie) => categorie.id === catalogue.categorieId) ?? null)
  const afficherTitreGrille =
    lu !== null && !modeRayons && produits.length > 0 && (texteTrouve || categorieChoisie !== null)
  const titreGrille =
    categorieChoisie !== null && !texteTrouve ? categorieChoisie.nom : t('commerce.resultatsTitre')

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

  // « Voir tout » d'un rayon : seulement cette categorie, en haut de la page.
  function voirToutRayon(categorieId: string) {
    catalogue.choisirCategorie(categorieId)
    window.scrollTo({ top: 0 })
  }

  function ajouterAuPanier(produit: ProduitPublic) {
    panier.ajouter({
      produit_id: produit.id,
      nom: produit.nom,
      prix: produit.prix,
      image_url: adressePremiereImage(produit.images),
    })
  }

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce
        organisation={donnees.organisation}
        pointContact={donnees.point_contact}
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

        {pageNormale && lu !== null && (
          <div className="relative isolate">
            <FondAmbiance />
            <AccueilCatalogue nom={donnees.organisation.nom} />
          </div>
        )}

        {lu !== null && lu.mises_en_avant.length > 0 && !texteTrouve && (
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

        {rayonsEnAttente && <RayonsEnAttente />}

        {modeRayons && rayons.rayons.length > 0 && (
          <div className="flex flex-col gap-6">
            {rayons.rayons.map((rayon, index) => (
              <Apparition
                key={rayon.categorie.id}
                delaiMs={Math.min(index, RAYONS_ECHELONNES) * DELAI_ENTRE_RAYONS_MS}
              >
                <RayonCategorie
                  rayon={rayon}
                  ouvrirProduit={ouvrirProduit}
                  quantiteDe={panier.quantiteDe}
                  ajouterAuPanier={ajouterAuPanier}
                  voirTout={voirToutRayon}
                />
              </Apparition>
            ))}
          </div>
        )}

        {afficherTitreGrille && lu !== null && (
          <div>
            <h2 className="font-titre text-lg font-semibold leading-tight text-texte">
              {titreGrille}
            </h2>
            <p className="text-sm text-texte-secondaire">
              {t('commerce.produitsDansRayon', { nombre: lu.pagination.total })}
            </p>
          </div>
        )}

        {lu !== null && !modeRayons && produits.length > 0 && (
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
                    ajouter={() => ajouterAuPanier(produit)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {aucunProduit && (
          <EtatVide
            humeur={catalogue.filtreActif || texteTrouve ? 'attentif' : 'triste'}
            message={
              catalogue.filtreActif || texteTrouve
                ? t('commerce.aucunResultat')
                : t('commerce.catalogueVide')
            }
            texteBouton={catalogue.filtreActif || texteTrouve ? t('commerce.effacerFiltres') : undefined}
            surBouton={catalogue.filtreActif || texteTrouve ? effacerFiltres : undefined}
          />
        )}

        {lu !== null && !modeRayons && (
          <PaginationCatalogue
            page={lu.pagination.page}
            pages={lu.pagination.pages}
            allerA={catalogue.allerA}
            desactive={catalogue.enChargement}
          />
        )}
      </main>

      {retour !== undefined && <BoutonRetourFlottant retour={retour} />}
    </div>
  )
}