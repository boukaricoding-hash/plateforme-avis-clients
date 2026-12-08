import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import {
  utiliserFormulaireProduit,
  type ErreursFormulaireProduit,
} from '../hooks/utiliser-formulaire-produit'
import type { Langue } from '../types/langue'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import {
  DESCRIPTION_PRODUIT_MAX,
  MISES_EN_AVANT,
  NOM_PRODUIT_MAX,
  PRIX_MAX,
  PRIX_MIN,
  type CategorieProduit,
  type Produit,
} from '../types/catalogue'
import { formaterPrix } from '../utilitaires/prix'
import { ApercuProduit } from './apercu-produit'
import { GestionImagesProduit } from './gestion-images-produit'

// Formulaire de creation ou de modification d'un produit (ecran du catalogue, jour 3),
// Responsable seulement. Il s'affiche dans une carte au-dessus de la liste des produits.
// - produit = null : creation ; produit = un produit : modification (seuls les champs changes
//   sont envoyes) ;
// - champs : nom, categorie, prix en FCFA (nombre entier), description, rubrique de mise en
//   avant (facultative : une seule par produit), "visible dans le catalogue" et "en rupture" ;
// - a droite (sous le formulaire sur un petit ecran) : l'apercu de la carte vue par le client,
//   puis les images du produit ;
// - apres la creation, le formulaire reste ouvert sur le produit cree : on peut tout de suite
//   ajouter ses photos (une image ne peut partir que pour un produit qui existe deja).
// Ce composant n'appelle pas l'API : toute la logique vient de utiliserFormulaireProduit.
// Ici on affiche les champs, les messages d'erreur (le hook donne des raisons, ce fichier choisit
// le texte) et les boutons.
// surEnregistre : appele apres chaque enregistrement reussi ; la page recharge la liste.
// surFermer : appele au clic sur "Annuler" ou "Fermer" ; la page ferme le formulaire et
// recharge la liste (les images ont pu changer).
// La page met key={produit?.id ?? 'nouveau'} pour repartir de zero quand on change de produit.

type Proprietes = {
  produit: Produit | null
  categories: CategorieProduit[]
  // Categorie proposee a la creation (celle que la page affiche), ou null.
  categorieInitialeId: string | null
  surEnregistre: () => void
  surFermer: () => void
}

type Traduire = ValeurContexteLangue['t']

const CLASSE_CHAMP =
  'min-h-11 w-full rounded-md border border-bordure-champ bg-fond px-3 text-sm text-texte'

// Texte de la raison pour laquelle le prix est refuse (null = le prix est bon).
function texteErreurPrix(
  raison: ErreursFormulaireProduit['prix'],
  t: Traduire,
  langue: Langue,
): string | null {
  switch (raison) {
    case null:
      return null
    case 'obligatoire':
      return t('catalogue.formulaireProduit.erreurPrixObligatoire')
    case 'invalide':
      return t('catalogue.formulaireProduit.erreurPrixInvalide')
    case 'minimum':
      return t('catalogue.formulaireProduit.erreurPrixMinimum', {
        minimum: formaterPrix(PRIX_MIN, langue),
      })
    case 'maximum':
      return t('catalogue.formulaireProduit.erreurPrixMaximum', {
        maximum: formaterPrix(PRIX_MAX, langue),
      })
  }
}

export function FormulaireProduit({
  produit,
  categories,
  categorieInitialeId,
  surEnregistre,
  surFermer,
}: Proprietes) {
  const { t, langue } = utiliserLangue()
  const formulaire = utiliserFormulaireProduit(produit, categorieInitialeId)
  const { valeurs, changer, erreurs, enregistrement } = formulaire

  const idTitre = useId()
  const idNom = useId()
  const idCategorie = useId()
  const idPrix = useId()
  const idAidePrix = useId()
  const idDescription = useId()
  const idMiseEnAvant = useId()
  const idAideMiseEnAvant = useId()
  const refNom = useRef<HTMLInputElement | null>(null)
  // Vrai si le dernier enregistrement a cree le produit (le message dit alors d'ajouter les photos).
  const [creeIci, setCreeIci] = useState(false)

  // Une image envoyee, deplacee ou retiree : on recharge la liste tout de suite, pour que la carte
  // du produit montre sa photo sans attendre la fermeture du formulaire.
  const refSurEnregistre = useRef(surEnregistre)
  useEffect(() => {
    refSurEnregistre.current = surEnregistre
  })
  const succesImages = formulaire.images.succes
  useEffect(() => {
    if (succesImages !== null) {
      refSurEnregistre.current()
    }
  }, [succesImages])

  // Le formulaire s'ouvre avec le curseur dans le nom.
  useEffect(() => {
    refNom.current?.focus()
  }, [])

  const nomCategorie = categories.find((categorie) => categorie.id === valeurs.categorieId)?.nom ?? null

  const erreurNom =
    erreurs.nom === null
      ? null
      : erreurs.nom === 'obligatoire'
        ? t('catalogue.formulaireProduit.erreurNomObligatoire')
        : t('catalogue.formulaireProduit.erreurNomTropLong', { maximum: NOM_PRODUIT_MAX })
  const erreurCategorie =
    erreurs.categorie === null ? null : t('catalogue.formulaireProduit.erreurCategorieObligatoire')
  const erreurPrix = texteErreurPrix(erreurs.prix, t, langue)
  const erreurDescription =
    erreurs.description === null
      ? null
      : t('catalogue.formulaireProduit.erreurDescriptionTropLongue', {
          maximum: DESCRIPTION_PRODUIT_MAX,
        })

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    const etaitCreation = formulaire.creation
    const enregistre = await enregistrement.enregistrer()
    if (enregistre !== null) {
      setCreeIci(etaitCreation)
      surEnregistre()
    }
  }

  // Message d'echec du serveur : reseau, droits, produit ou categorie introuvable, ou erreur generale.
  let messageErreur: string | null = null
  if (enregistrement.erreur !== null) {
    if (enregistrement.erreur.statut === 0) {
      messageErreur = t('commun.erreurReseau')
    } else if (enregistrement.erreur.statut === 403) {
      messageErreur = t('catalogue.formulaireProduit.erreurDroits')
    } else if (enregistrement.erreur.statut === 404) {
      messageErreur = t('catalogue.formulaireProduit.erreurIntrouvable')
    } else {
      messageErreur = t('catalogue.formulaireProduit.erreur')
    }
  }

  return (
    <section
      aria-labelledby={idTitre}
      className="flex flex-col gap-4 rounded-lg border border-bordure bg-surface p-4"
    >
      <h3 id={idTitre} className="m-0 text-base font-semibold text-texte">
        {formulaire.creation
          ? t('catalogue.formulaireProduit.titreCreation')
          : t('catalogue.formulaireProduit.titreModification')}
      </h3>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(evenement) => void enregistrer(evenement)}
          noValidate
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={idNom} className="text-sm font-medium text-texte">
              {t('catalogue.formulaireProduit.nom')}
            </label>
            <input
              ref={refNom}
              id={idNom}
              type="text"
              autoComplete="off"
              maxLength={NOM_PRODUIT_MAX}
              required
              value={valeurs.nom}
              aria-invalid={erreurNom !== null}
              aria-describedby={erreurNom !== null ? `${idNom}-erreur` : undefined}
              onChange={(evenement) => changer.nom(evenement.target.value)}
              className={CLASSE_CHAMP}
            />
            {erreurNom !== null && (
              <p id={`${idNom}-erreur`} role="alert" className="m-0 text-xs text-erreur">
                {erreurNom}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={idCategorie} className="text-sm font-medium text-texte">
              {t('catalogue.formulaireProduit.categorie')}
            </label>
            <select
              id={idCategorie}
              required
              value={valeurs.categorieId}
              aria-invalid={erreurCategorie !== null}
              aria-describedby={erreurCategorie !== null ? `${idCategorie}-erreur` : undefined}
              onChange={(evenement) => changer.categorieId(evenement.target.value)}
              className={CLASSE_CHAMP}
            >
              <option value="">{t('catalogue.formulaireProduit.categorieChoisir')}</option>
              {categories.map((categorie) => (
                <option key={categorie.id} value={categorie.id}>
                  {categorie.nom}
                </option>
              ))}
            </select>
            {erreurCategorie !== null && (
              <p id={`${idCategorie}-erreur`} role="alert" className="m-0 text-xs text-erreur">
                {erreurCategorie}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={idPrix} className="text-sm font-medium text-texte">
              {t('catalogue.formulaireProduit.prix')}
            </label>
            <input
              id={idPrix}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              value={valeurs.prix}
              aria-invalid={erreurPrix !== null}
              aria-describedby={
                erreurPrix !== null ? `${idPrix}-erreur ${idAidePrix}` : idAidePrix
              }
              onChange={(evenement) => changer.prix(evenement.target.value)}
              className={CLASSE_CHAMP}
            />
            <p id={idAidePrix} className="m-0 text-xs text-texte-secondaire">
              {t('catalogue.formulaireProduit.prixAide')}
            </p>
            {erreurPrix !== null && (
              <p id={`${idPrix}-erreur`} role="alert" className="m-0 text-xs text-erreur">
                {erreurPrix}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={idDescription} className="text-sm font-medium text-texte">
              {`${t('catalogue.formulaireProduit.description')} ${t('catalogue.formulaireProduit.facultatif')}`}
            </label>
            <textarea
              id={idDescription}
              rows={4}
              maxLength={DESCRIPTION_PRODUIT_MAX}
              value={valeurs.description}
              aria-invalid={erreurDescription !== null}
              aria-describedby={
                erreurDescription !== null ? `${idDescription}-erreur` : undefined
              }
              onChange={(evenement) => changer.description(evenement.target.value)}
              className="w-full rounded-md border border-bordure-champ bg-fond px-3 py-2 text-sm text-texte"
            />
            <p className="m-0 text-xs text-texte-secondaire">
              {t('catalogue.formulaireProduit.compteurDescription', {
                nombre: valeurs.description.length,
                maximum: DESCRIPTION_PRODUIT_MAX,
              })}
            </p>
            {erreurDescription !== null && (
              <p id={`${idDescription}-erreur`} role="alert" className="m-0 text-xs text-erreur">
                {erreurDescription}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={idMiseEnAvant} className="text-sm font-medium text-texte">
              {`${t('catalogue.formulaireProduit.miseEnAvant')} ${t('catalogue.formulaireProduit.facultatif')}`}
            </label>
            <select
              id={idMiseEnAvant}
              value={valeurs.miseEnAvant ?? ''}
              aria-describedby={idAideMiseEnAvant}
              onChange={(evenement) =>
                changer.miseEnAvant(
                  MISES_EN_AVANT.find((rubrique) => rubrique === evenement.target.value) ?? null,
                )
              }
              className={CLASSE_CHAMP}
            >
              <option value="">{t('catalogue.formulaireProduit.miseEnAvantAucune')}</option>
              {MISES_EN_AVANT.map((rubrique) => (
                <option key={rubrique} value={rubrique}>
                  {t(`catalogue.rubriques.${rubrique}`)}
                </option>
              ))}
            </select>
            <p id={idAideMiseEnAvant} className="m-0 text-xs text-texte-secondaire">
              {t('catalogue.formulaireProduit.miseEnAvantAide')}
            </p>
          </div>

          <label className="flex min-h-11 items-center gap-3 text-sm text-texte">
            <input
              type="checkbox"
              checked={valeurs.actif}
              onChange={(evenement) => changer.actif(evenement.target.checked)}
              className="size-5"
            />
            {t('catalogue.formulaireProduit.visible')}
          </label>

          <label className="flex min-h-11 items-center gap-3 text-sm text-texte">
            <input
              type="checkbox"
              checked={valeurs.enRupture}
              onChange={(evenement) => changer.enRupture(evenement.target.checked)}
              className="size-5"
            />
            {t('catalogue.formulaireProduit.enRupture')}
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={enregistrement.enCours || !formulaire.modifie}
              aria-busy={enregistrement.enCours}
              className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enregistrement.enCours
                ? t('catalogue.formulaireProduit.enregistrement')
                : formulaire.creation
                  ? t('catalogue.formulaireProduit.creer')
                  : t('catalogue.formulaireProduit.enregistrer')}
            </button>
            <button
              type="button"
              disabled={enregistrement.enCours}
              onClick={surFermer}
              className="min-h-11 rounded-md border border-bordure-champ bg-fond px-4 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60"
            >
              {formulaire.modifie
                ? t('catalogue.formulaireProduit.annuler')
                : t('catalogue.formulaireProduit.fermer')}
            </button>
          </div>

          {enregistrement.succes && messageErreur === null && (
            <p role="status" className="m-0 text-sm text-texte-secondaire">
              {creeIci
                ? t('catalogue.formulaireProduit.creeSucces')
                : t('catalogue.formulaireProduit.enregistreSucces')}
            </p>
          )}

          {messageErreur !== null && (
            <p role="alert" className="m-0 text-sm text-erreur">
              {messageErreur}
            </p>
          )}
        </form>

        <div className="flex flex-col gap-6">
          <ApercuProduit
            valeurs={valeurs}
            prixNombre={formulaire.prixNombre}
            images={formulaire.images.liste}
            nomCategorie={nomCategorie}
          />
          <GestionImagesProduit images={formulaire.images} />
        </div>
      </div>
    </section>
  )
}