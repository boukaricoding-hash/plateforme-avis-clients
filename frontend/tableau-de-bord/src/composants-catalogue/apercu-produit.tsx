import { useId } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ValeursFormulaireProduit } from '../hooks/utiliser-formulaire-produit'
import type { ImageProduit } from '../types/catalogue'
import { formaterPrix } from '../utilitaires/prix'

// Apercu d'un produit dans le formulaire (ecran du catalogue, jour 3) : une carte qui montre
// ce que le client verra dans le catalogue, a partir de ce que la personne est en train de taper
// (meme avant l'enregistrement). Elle change a chaque lettre.
// - la premiere image est la photo principale, sinon "Pas d image" ;
// - un champ encore vide montre un texte d'attente (nom, prix) : l'apercu ne plante jamais ;
// - "Cache" et "En rupture" sont ecrits en toutes lettres (la couleur seule ne suffit pas),
//   avec une phrase qui dit ce que le client verra vraiment.
// Ce composant n'appelle pas l'API et ne change rien : il lit seulement ses proprietes.

type Proprietes = {
  valeurs: ValeursFormulaireProduit
  // Prix verifie en FCFA ; null s'il est vide ou refuse.
  prixNombre: number | null
  // Images du produit, dans l'ordre choisi.
  images: ImageProduit[]
  // Nom de la categorie choisie ; null si aucune n'est choisie.
  nomCategorie: string | null
}

const CLASSE_PASTILLE =
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium'

export function ApercuProduit({ valeurs, prixNombre, images, nomCategorie }: Proprietes) {
  const { t, langue } = utiliserLangue()
  const idTitre = useId()

  const image = images[0]
  const nom = valeurs.nom.trim()
  const description = valeurs.description.trim()

  return (
    <section aria-labelledby={idTitre} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h4 id={idTitre} className="m-0 text-sm font-semibold text-texte">
          {t('catalogue.apercu.titre')}
        </h4>
        <p className="m-0 text-xs text-texte-secondaire">{t('catalogue.apercu.aide')}</p>
      </div>

      <div className="flex max-w-sm flex-col overflow-hidden rounded-lg border border-bordure bg-surface">
        {image !== undefined ? (
          <img
            src={image.url}
            alt=""
            className="aspect-[4/3] w-full bg-surface-douce object-cover"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-douce text-sm text-texte-discret">
            {t('catalogue.produits.sansImage')}
          </div>
        )}

        <div className="flex flex-col gap-2 p-3">
          {(!valeurs.actif || valeurs.enRupture) && (
            <div className="flex flex-wrap items-center gap-2">
              {!valeurs.actif && (
                <span className={`${CLASSE_PASTILLE} border-bordure text-texte-discret`}>
                  {t('catalogue.produits.cache')}
                </span>
              )}
              {valeurs.enRupture && (
                <span className={`${CLASSE_PASTILLE} border-erreur text-erreur`}>
                  {t('catalogue.produits.enRupture')}
                </span>
              )}
            </div>
          )}

          <h5
            className={`m-0 break-words text-base font-semibold ${nom === '' ? 'text-texte-discret' : 'text-texte'}`}
          >
            {nom === '' ? t('catalogue.apercu.nomVide') : nom}
          </h5>
          {nomCategorie !== null && (
            <p className="m-0 text-xs text-texte-secondaire">{nomCategorie}</p>
          )}
          {description !== '' && (
            <p className="m-0 whitespace-pre-line break-words text-sm text-texte-secondaire">
              {description}
            </p>
          )}
          <p
            className={`m-0 pt-1 text-base font-semibold ${prixNombre === null ? 'text-texte-discret' : 'text-texte'}`}
          >
            {prixNombre === null ? t('catalogue.apercu.prixVide') : formaterPrix(prixNombre, langue)}
          </p>
        </div>
      </div>

      {!valeurs.actif && (
        <p className="m-0 text-xs text-texte-secondaire">{t('catalogue.apercu.noteCache')}</p>
      )}
      {valeurs.actif && valeurs.enRupture && (
        <p className="m-0 text-xs text-texte-secondaire">{t('catalogue.apercu.noteRupture')}</p>
      )}
    </section>
  )
}