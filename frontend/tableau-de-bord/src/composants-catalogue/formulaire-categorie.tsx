import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ActionsCategories } from '../hooks/utiliser-categories'
import {
  NOM_CATEGORIE_MAX,
  type CategorieProduit,
  type CorpsCreationCategorie,
  type CorpsModificationCategorie,
} from '../types/catalogue'

// Formulaire de creation ou de modification d'une categorie (ecran du catalogue, jour 3),
// Responsable seulement. Il s'affiche dans une carte, dans la colonne des categories.
// - categorie = null : creation (seul le nom est obligatoire) ;
// - categorie = une categorie : modification (seuls les champs changes sont envoyes).
// Champs : le nom, l'ordre d'affichage (facultatif : sans valeur, une nouvelle categorie va a la
// fin de la liste ; 0 la met en premier) et "visible dans le catalogue" (coche = visible).
// Ce composant n'appelle pas l'API : l'enregistrement vient de utiliserCategories.
// Ici on garde seulement ce que la personne tape et on verifie les champs avant l'envoi.
// La page met key={categorie?.id ?? 'nouvelle'} pour repartir de zero quand on change de categorie.

type Proprietes = {
  categorie: CategorieProduit | null
  actions: ActionsCategories
  // Appele apres un enregistrement reussi et au clic sur "Annuler" : la page ferme le formulaire.
  surFermer: () => void
}

// Limite de l'ordre reprise du backend (0 a 10 000) ; le serveur refait toujours la verification.
const ORDRE_MAX = 10000

const CLASSE_CHAMP =
  'min-h-11 w-full rounded-md border border-bordure-champ bg-fond px-3 text-sm text-texte'

export function FormulaireCategorie({ categorie, actions, surFermer }: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()
  const idNom = useId()
  const idOrdre = useId()
  const idAideOrdre = useId()
  const refNom = useRef<HTMLInputElement | null>(null)

  // Ce que la personne tape : on part de la categorie a modifier (ou de champs vides).
  const [nom, setNom] = useState(categorie?.nom ?? '')
  const [ordre, setOrdre] = useState(categorie === null ? '' : String(categorie.ordre))
  const [actif, setActif] = useState(categorie?.actif ?? true)
  // Les messages d'erreur apparaissent apres le premier essai d'enregistrement.
  const [tentative, setTentative] = useState(false)

  // Le formulaire s'ouvre avec le curseur dans le nom.
  useEffect(() => {
    refNom.current?.focus()
  }, [])

  const nomPropre = nom.trim()
  const ordreTexte = ordre.trim()
  const ordreValide =
    ordreTexte === '' || (/^\d{1,5}$/.test(ordreTexte) && Number(ordreTexte) <= ORDRE_MAX)
  const ordreNombre = ordreTexte === '' || !ordreValide ? null : Number(ordreTexte)

  const modifie =
    categorie === null ||
    nomPropre !== categorie.nom ||
    actif !== categorie.actif ||
    (ordreNombre !== null && ordreNombre !== categorie.ordre)

  const erreurNom = tentative && nomPropre === '' ? t('catalogue.formulaireCategorie.nomObligatoire') : null
  const erreurOrdre = tentative && !ordreValide ? t('catalogue.formulaireCategorie.ordreInvalide') : null

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    setTentative(true)
    if (nomPropre === '' || !ordreValide || !modifie) {
      return
    }

    if (categorie === null) {
      // Creation : l'ordre part seulement s'il est rempli.
      const corps: CorpsCreationCategorie = { nom: nomPropre, actif }
      if (ordreNombre !== null) {
        corps.ordre = ordreNombre
      }
      if (await actions.creer(corps)) {
        surFermer()
      }
      return
    }

    // Modification : seuls les champs changes partent.
    const corps: CorpsModificationCategorie = {}
    if (nomPropre !== categorie.nom) {
      corps.nom = nomPropre
    }
    if (actif !== categorie.actif) {
      corps.actif = actif
    }
    if (ordreNombre !== null && ordreNombre !== categorie.ordre) {
      corps.ordre = ordreNombre
    }
    if (await actions.modifier(categorie.id, corps)) {
      surFermer()
    }
  }

  // Le message d'echec ne s'affiche qu'apres un essai dans CE formulaire.
  let messageErreur: string | null = null
  if (tentative && actions.erreur !== null) {
    if (actions.erreur.statut === 0) {
      messageErreur = t('commun.erreurReseau')
    } else if (actions.erreur.statut === 403) {
      messageErreur = t('catalogue.formulaireCategorie.erreurDroits')
    } else if (actions.erreur.statut === 404) {
      messageErreur = t('catalogue.formulaireCategorie.erreurIntrouvable')
    } else {
      messageErreur = t('catalogue.formulaireCategorie.erreur')
    }
  }

  return (
    <section
      aria-labelledby={idTitre}
      className="flex flex-col gap-3 rounded-lg border border-bordure bg-surface p-4"
    >
      <h3 id={idTitre} className="m-0 text-base font-semibold text-texte">
        {categorie === null
          ? t('catalogue.formulaireCategorie.titreCreation')
          : t('catalogue.formulaireCategorie.titreModification')}
      </h3>

      <form
        onSubmit={(evenement) => void enregistrer(evenement)}
        noValidate
        className="flex flex-col gap-3"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor={idNom} className="text-sm font-medium text-texte">
            {t('catalogue.formulaireCategorie.nom')}
          </label>
          <input
            ref={refNom}
            id={idNom}
            type="text"
            autoComplete="off"
            maxLength={NOM_CATEGORIE_MAX}
            required
            value={nom}
            aria-invalid={erreurNom !== null}
            aria-describedby={erreurNom !== null ? `${idNom}-erreur` : undefined}
            onChange={(evenement) => setNom(evenement.target.value)}
            className={CLASSE_CHAMP}
          />
          {erreurNom !== null && (
            <p id={`${idNom}-erreur`} role="alert" className="m-0 text-xs text-erreur">
              {erreurNom}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={idOrdre} className="text-sm font-medium text-texte">
            {`${t('catalogue.formulaireCategorie.ordre')} ${t('catalogue.formulaireCategorie.facultatif')}`}
          </label>
          <input
            id={idOrdre}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            value={ordre}
            aria-invalid={erreurOrdre !== null}
            aria-describedby={erreurOrdre !== null ? `${idOrdre}-erreur ${idAideOrdre}` : idAideOrdre}
            onChange={(evenement) => setOrdre(evenement.target.value)}
            className={CLASSE_CHAMP}
          />
          <p id={idAideOrdre} className="m-0 text-xs text-texte-secondaire">
            {t('catalogue.formulaireCategorie.ordreAide')}
          </p>
          {erreurOrdre !== null && (
            <p id={`${idOrdre}-erreur`} role="alert" className="m-0 text-xs text-erreur">
              {erreurOrdre}
            </p>
          )}
        </div>

        <label className="flex min-h-11 items-center gap-3 text-sm text-texte">
          <input
            type="checkbox"
            checked={actif}
            onChange={(evenement) => setActif(evenement.target.checked)}
            className="size-5"
          />
          {t('catalogue.formulaireCategorie.visible')}
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={actions.enCours || !modifie}
            aria-busy={actions.enCours}
            className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {actions.enCours
              ? t('catalogue.formulaireCategorie.enregistrement')
              : categorie === null
                ? t('catalogue.formulaireCategorie.creer')
                : t('catalogue.formulaireCategorie.enregistrer')}
          </button>
          <button
            type="button"
            disabled={actions.enCours}
            onClick={surFermer}
            className="min-h-11 rounded-md border border-bordure-champ bg-fond px-4 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t('catalogue.formulaireCategorie.annuler')}
          </button>
        </div>

        {messageErreur !== null && (
          <p role="alert" className="m-0 text-sm text-erreur">
            {messageErreur}
          </p>
        )}
      </form>
    </section>
  )
}