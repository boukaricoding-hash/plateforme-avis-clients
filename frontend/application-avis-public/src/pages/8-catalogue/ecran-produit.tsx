import { useState } from 'react'
import { BlocAvisProduit } from '../../composants/commerce/bloc-avis-produit'
import { BoutonRetourFlottant } from '../../composants/commerce/bouton-retour-flottant'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { SelecteurQuantite } from '../../composants/commerce/selecteur-quantite'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ValeurPanier } from '../../hooks/utiliser-panier'
import { utiliserProduit } from '../../hooks/utiliser-produit'
import type { ImageProduit, ProduitPublic, ReponseQrPublic } from '../../types/commerce-public'
import { formaterPrix } from '../../utilitaires/prix'
import { EcranErreur } from '../5-pages-erreur/ecran-erreur'

type Proprietes = {
  // Code du QR code et identifiant du produit (lus dans l'adresse par App.tsx).
  code: string
  produitId: string
  donnees: ReponseQrPublic
  // Panier commun au catalogue, a la fiche produit et a l'ecran du panier.
  panier: ValeurPanier
  // Retour vers le catalogue (bouton flottant, et apres un ajout au panier).
  retour: () => void
  // Ouvre l'ecran du panier.
  ouvrirPanier: () => void
}

// Assiette et couverts : affichee quand le produit n'a pas de photo ou que la photo ne charge pas.
function IconeSansPhoto() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-16 w-16"
    >
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M3 4v6" />
      <path d="M5 4v6" />
      <path d="M3 7h2" />
      <path d="M4 10v10" />
      <path d="M21 4c-1.5 1-2 3-2 5v1h2v10" />
    </svg>
  )
}

// Grande photo du produit. Le parent donne une "key" egale a l'adresse : une autre photo repart de zero.
// La taille est reservee d'avance et la photo apparait en fondu.
function GrandePhoto({ url, enRupture }: { url: string; enRupture: boolean }) {
  const [chargee, setChargee] = useState(false)
  const [enErreur, setEnErreur] = useState(false)

  if (enErreur) {
    return (
      <div className="flex h-full w-full items-center justify-center text-texte-discret">
        <IconeSansPhoto />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt=""
      width={800}
      height={600}
      decoding="async"
      onLoad={() => setChargee(true)}
      onError={() => setEnErreur(true)}
      className={`h-full w-full object-cover transition-opacity duration-300 ${chargee ? 'opacity-100' : 'opacity-0'} ${enRupture ? 'grayscale' : ''}`}
    />
  )
}

// Rangee de petites photos sous la grande : toucher une photo l'affiche en grand.
function MiniaturesPhotos({
  images,
  choisie,
  choisir,
}: {
  images: ImageProduit[]
  choisie: number
  choisir: (index: number) => void
}) {
  const { t } = utiliserLangue()

  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {images.map((image, index) => (
        <button
          key={image.id}
          type="button"
          aria-label={t('commerce.voirPhoto', { numero: index + 1, total: images.length })}
          aria-pressed={index === choisie}
          onClick={() => choisir(index)}
          className={
            'h-16 w-16 shrink-0 overflow-hidden rounded-[var(--rayon-sm)] border-2 bg-surface-douce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale ' +
            (index === choisie ? 'border-principale-fonce' : 'border-transparent opacity-70')
          }
        >
          <img src={image.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  )
}

type ProprietesFiche = {
  produit: ProduitPublic
  panier: ValeurPanier
  retour: () => void
}

// Contenu de la fiche : photos, nom, prix, description, puis quantite et bouton d'ajout.
// Le parent donne une "key" egale a l'identifiant du produit : la photo et la quantite repartent de zero.
function FicheProduit({ produit, panier, retour }: ProprietesFiche) {
  const { t, langue } = utiliserLangue()
  const [quantite, setQuantite] = useState(1)
  const [indexPhoto, setIndexPhoto] = useState(0)

  const images = [...produit.images].sort((a, b) => a.ordre - b.ordre)
  const photo = images[indexPhoto] ?? null
  const dejaDansLePanier = panier.quantiteDe(produit.id)
  // Pendant un envoi en attente, le panier est fige : on ne peut plus rien y ajouter.
  const panierFige = panier.panier.envoi_en_attente
  const description = produit.description === null ? '' : produit.description.trim()

  function ajouter() {
    panier.ajouter(
      {
        produit_id: produit.id,
        nom: produit.nom,
        prix: produit.prix,
        image_url: images.length > 0 ? images[0].url : null,
      },
      quantite,
    )
    retour()
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--rayon-lg)] bg-surface-douce shadow-doux">
          {photo !== null ? (
            <GrandePhoto key={photo.url} url={photo.url} enRupture={produit.en_rupture} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-texte-discret">
              <IconeSansPhoto />
            </div>
          )}

          {produit.en_rupture && (
            <span className="absolute left-3 top-3 rounded-full bg-texte px-3 py-1 text-sm font-semibold text-texte-sur-principale">
              {t('commerce.enRupture')}
            </span>
          )}
        </div>

        {images.length > 1 && (
          <MiniaturesPhotos images={images} choisie={indexPhoto} choisir={setIndexPhoto} />
        )}
      </div>

      <section className="flex flex-col gap-2">
        <h1 className="break-words font-titre text-2xl font-semibold leading-tight text-texte">
          {produit.nom}
        </h1>
        <p
          className={`text-xl font-bold ${produit.en_rupture ? 'text-texte-secondaire' : 'text-principale-fonce'}`}
        >
          {formaterPrix(produit.prix, langue)}
        </p>
        {description !== '' && (
          <p className="whitespace-pre-line break-words text-base leading-6 text-texte-secondaire">
            {description}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        {produit.en_rupture ? (
          <p
            role="status"
            className="rounded-[var(--rayon-md)] border border-bordure bg-surface p-3 text-center text-sm text-texte-secondaire"
          >
            {t('commerce.produitEnRupture')}
          </p>
        ) : (
          <>
            {dejaDansLePanier > 0 && (
              <p className="text-sm text-texte-secondaire">
                {t('commerce.dejaDansLePanier', { quantite: dejaDansLePanier })}
              </p>
            )}

            {panierFige && (
              <p role="status" className="text-sm text-texte-secondaire">
                {t('commerce.envoiEnCours')}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <SelecteurQuantite
                quantite={quantite}
                changer={setQuantite}
                nom={produit.nom}
                desactive={panierFige}
              />
            </div>

            <button
              type="button"
              disabled={panierFige}
              onClick={ajouter}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-full bg-principale-fonce px-6 text-base font-semibold text-texte-sur-principale shadow-moyen transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              <span>{t('commerce.ajouterAuPanierFiche')}</span>
              <span className="font-bold">{formaterPrix(produit.prix * quantite, langue)}</span>
            </button>
          </>
        )}
      </section>
    </>
  )
}

// Ecran de la fiche d'un produit : charge le produit, puis affiche la fiche.
// Produit introuvable (retire depuis) : message simple avec retour au catalogue.
// Autre erreur (reseau, serveur) : page d'erreur avec « Reessayer ».
// Apres un ajout, on revient au catalogue : l'icone du panier y montre le nouveau nombre d'articles.
// Le retour est un bouton flottant en bas a gauche (plus de fleche dans l'entete).
export function EcranProduit({ code, produitId, donnees, panier, retour, ouvrirPanier }: Proprietes) {
  const { t } = utiliserLangue()
  const { etat, recharger } = utiliserProduit(code, produitId)

  if (etat.statut === 'erreur' && etat.erreur.statut !== 404) {
    return <EcranErreur erreur={etat.erreur} reessayer={recharger} />
  }

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce
        organisation={donnees.organisation}
        pointContact={donnees.point_contact}
        nombreArticles={panier.nombreArticles}
        ouvrirPanier={ouvrirPanier}
      />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-8 pt-4">
        {etat.statut === 'chargement' && (
          <div role="status" className="flex flex-col gap-4">
            <span className="sr-only">{t('commerce.chargementProduit')}</span>
            <div
              aria-hidden="true"
              className="aspect-[4/3] w-full animate-pulse rounded-[var(--rayon-lg)] bg-surface-douce motion-reduce:animate-none"
            />
            <div
              aria-hidden="true"
              className="h-8 w-2/3 animate-pulse rounded-[var(--rayon-sm)] bg-surface-douce motion-reduce:animate-none"
            />
            <div
              aria-hidden="true"
              className="h-6 w-1/3 animate-pulse rounded-[var(--rayon-sm)] bg-surface-douce motion-reduce:animate-none"
            />
          </div>
        )}

        {etat.statut === 'erreur' && (
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <p className="text-base text-texte-secondaire">{t('commerce.produitIntrouvable')}</p>
            <button
              type="button"
              onClick={retour}
              className="flex min-h-11 items-center rounded-full border-2 border-principale-fonce px-5 text-sm font-semibold text-principale-fonce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              {t('commerce.retourCatalogue')}
            </button>
          </div>
        )}

        {etat.statut === 'pret' && (
          <FicheProduit key={etat.produit.id} produit={etat.produit} panier={panier} retour={retour} />
        )}

        {etat.statut === 'pret' && (
          <BlocAvisProduit key={etat.produit.id} code={code} produitId={etat.produit.id} />
        )}
      </main>

      <BoutonRetourFlottant retour={retour} />
    </div>
  )
}