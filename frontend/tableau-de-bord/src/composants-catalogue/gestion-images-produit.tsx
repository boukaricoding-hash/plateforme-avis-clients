import { useId, useRef, type ChangeEvent } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { EtatImagesProduit, ErreurImage } from '../hooks/utiliser-formulaire-produit'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import {
  IMAGES_MAX_PAR_PRODUIT,
  TAILLE_MAX_IMAGE_PRODUIT,
  TYPES_IMAGE_PRODUIT_ACCEPTES,
} from '../types/catalogue'

// Section des images du formulaire d'un produit (ecran du catalogue, jour 3), Responsable seulement :
// - envoyer une ou plusieurs images (JPEG, PNG ou WebP, 5 Mo au plus, 10 par produit) ;
// - monter ou descendre une image : la premiere de la liste est la photo principale (celle de la
//   carte et de la page publique) ;
// - retirer une image (confirmation du navigateur).
// Chaque action part tout de suite, sans attendre le bouton "Enregistrer" du produit.
// Tant que le produit n'est pas enregistre, aucune image ne peut partir : la section le dit.
// Ce composant n'appelle pas l'API : tout vient de images, donne par utiliserFormulaireProduit.
// Les boutons "Monter" et "Descendre" remplacent le glisser-deposer : ils marchent au clavier
// et au doigt. Leur nom lu par un lecteur d'ecran contient le numero de l'image.

type Proprietes = {
  images: EtatImagesProduit
}

type Traduire = ValeurContexteLangue['t']

const CLASSE_BOUTON =
  'min-h-11 rounded-md border border-bordure-champ bg-fond px-3 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'
const CLASSE_BOUTON_DANGER =
  'min-h-11 rounded-md border border-erreur bg-fond px-3 text-sm font-medium text-erreur transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'

// Taille maximale d'une image, en Mo, pour les textes d'aide.
const TAILLE_MAX_MO = Math.round(TAILLE_MAX_IMAGE_PRODUIT / (1024 * 1024))

// Texte d'un echec sur les images.
function texteErreur(erreur: ErreurImage, t: Traduire): string {
  switch (erreur) {
    case 'format':
      return t('catalogue.images.erreurFormat')
    case 'taille':
      return t('catalogue.images.erreurTaille', { taille: TAILLE_MAX_MO })
    case 'limite':
      return t('catalogue.images.erreurLimite', { maximum: IMAGES_MAX_PAR_PRODUIT })
    case 'envoi':
      return t('catalogue.images.erreurEnvoi')
    case 'ordre':
      return t('catalogue.images.erreurOrdre')
    case 'retrait':
      return t('catalogue.images.erreurRetrait')
  }
}

export function GestionImagesProduit({ images }: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()
  const refFichiers = useRef<HTMLInputElement | null>(null)

  const occupe = images.enCours !== null
  const limiteAtteinte = images.liste.length >= IMAGES_MAX_PAR_PRODUIT

  async function surChoixFichiers(evenement: ChangeEvent<HTMLInputElement>): Promise<void> {
    const champ = evenement.target
    const fichiers = Array.from(champ.files ?? [])
    // Le champ est vide apres le choix : on peut rechoisir le meme fichier une autre fois.
    champ.value = ''
    await images.ajouter(fichiers)
  }

  async function retirer(imageId: string, numero: number): Promise<void> {
    if (!window.confirm(t('catalogue.images.confirmerRetrait', { numero }))) {
      return
    }
    await images.retirer(imageId)
  }

  // Message d'etat : action en cours, derniere action reussie ou echec (un seul a la fois).
  let messageEtat: string | null = null
  if (images.enCours === 'envoi') {
    messageEtat = t('catalogue.images.envoiEnCours')
  } else if (images.enCours === 'ordre') {
    messageEtat = t('catalogue.images.ordreEnCours')
  } else if (images.enCours === 'retrait') {
    messageEtat = t('catalogue.images.retraitEnCours')
  } else if (images.succes === 'envoi') {
    messageEtat = t('catalogue.images.envoiFait')
  } else if (images.succes === 'ordre') {
    messageEtat = t('catalogue.images.ordreFait')
  } else if (images.succes === 'retrait') {
    messageEtat = t('catalogue.images.retraitFait')
  }

  return (
    <section aria-labelledby={idTitre} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h4 id={idTitre} className="m-0 text-sm font-semibold text-texte">
          {t('catalogue.images.titre')}
        </h4>
        <p className="m-0 text-xs text-texte-secondaire">
          {t('catalogue.images.aide', { maximum: IMAGES_MAX_PAR_PRODUIT, taille: TAILLE_MAX_MO })}
        </p>
      </div>

      {!images.disponible ? (
        <p className="m-0 rounded-md border border-bordure bg-surface-douce p-3 text-sm text-texte-secondaire">
          {t('catalogue.images.enregistrerAvant')}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={refFichiers}
              type="file"
              multiple
              accept={TYPES_IMAGE_PRODUIT_ACCEPTES.join(',')}
              tabIndex={-1}
              aria-hidden="true"
              onChange={(evenement) => void surChoixFichiers(evenement)}
              className="hidden"
            />
            <button
              type="button"
              disabled={occupe || limiteAtteinte}
              aria-busy={images.enCours === 'envoi'}
              onClick={() => refFichiers.current?.click()}
              className={CLASSE_BOUTON}
            >
              {t('catalogue.images.ajouter')}
            </button>
            <span className="text-xs text-texte-secondaire">
              {t('catalogue.images.compteur', {
                nombre: images.liste.length,
                maximum: IMAGES_MAX_PAR_PRODUIT,
              })}
            </span>
          </div>

          {messageEtat !== null && (
            <p role="status" className="m-0 text-sm text-texte-secondaire">
              {messageEtat}
            </p>
          )}

          {images.erreur !== null && (
            <p role="alert" className="m-0 text-sm text-erreur">
              {texteErreur(images.erreur, t)}
            </p>
          )}

          {images.liste.length === 0 ? (
            <p className="m-0 text-sm text-texte-secondaire">{t('catalogue.images.aucune')}</p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {images.liste.map((image, index) => {
                const numero = index + 1
                return (
                  <li
                    key={image.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-bordure bg-surface p-2"
                  >
                    <img
                      src={image.url}
                      alt=""
                      loading="lazy"
                      className="size-20 shrink-0 rounded-md bg-surface-douce object-cover"
                    />
                    <div className="flex min-w-24 flex-1 flex-col gap-1">
                      <span className="text-sm font-medium text-texte">
                        {t('catalogue.images.numero', { numero })}
                      </span>
                      {index === 0 && (
                        <span className="text-xs text-texte-secondaire">
                          {t('catalogue.images.principale')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={occupe || index === 0}
                        onClick={() => void images.deplacer(image.id, 'monter')}
                        aria-label={t('catalogue.images.monterNumero', { numero })}
                        className={CLASSE_BOUTON}
                      >
                        {t('catalogue.images.monter')}
                      </button>
                      <button
                        type="button"
                        disabled={occupe || index === images.liste.length - 1}
                        onClick={() => void images.deplacer(image.id, 'descendre')}
                        aria-label={t('catalogue.images.descendreNumero', { numero })}
                        className={CLASSE_BOUTON}
                      >
                        {t('catalogue.images.descendre')}
                      </button>
                      <button
                        type="button"
                        disabled={occupe}
                        onClick={() => void retirer(image.id, numero)}
                        aria-label={t('catalogue.images.retirerNumero', { numero })}
                        className={CLASSE_BOUTON_DANGER}
                      >
                        {t('catalogue.images.retirer')}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </section>
  )
}