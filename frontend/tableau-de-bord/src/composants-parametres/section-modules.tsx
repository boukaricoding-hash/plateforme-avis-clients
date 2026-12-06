import { useId, useState, type FormEvent } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { EtatAlertes } from '../hooks/utiliser-parametres'
import type { CorpsModificationParametres, ParametresOrganisation } from '../types/parametres'

// Section "Modules" de l'ecran des parametres (jour 3 du catalogue), Responsable seulement.
// - deux cases : "Avis clients" et "Catalogue et commandes" ; au moins une doit rester cochee,
//   sinon le QR code n'aurait plus rien a proposer (le serveur refuse aussi : 409 AUCUN_MODULE_ACTIF) ;
// - un texte dit ce que le QR code propose avec le choix actuel : les deux modules (le client
//   choisit "Donner mon avis" ou "Voir le catalogue"), ou un seul (le QR ouvre directement
//   le questionnaire ou le catalogue) ;
// - seuls les champs modifies sont envoyes.
// Ce composant n'appelle pas l'API : l'enregistrement vient de utiliserParametres (meme action
// que la section des alertes, donc meme etat en cours, succes et erreur). Pour ne pas montrer
// ici le resultat d'une autre section, les messages n'apparaissent qu'apres un enregistrement
// fait depuis cette section.

type Proprietes = {
  parametres: ParametresOrganisation
  etat: EtatAlertes
}

type PropsCase = {
  id: string
  libelle: string
  aide: string
  cochee: boolean
  surChangement: (cochee: boolean) => void
}

// Une case a cocher : libelle, et une aide qui dit ce que ce module apporte.
function CaseModule({ id, libelle, aide, cochee, surChangement }: PropsCase) {
  const idAide = `${id}-aide`

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-texte">
        <input
          id={id}
          type="checkbox"
          checked={cochee}
          aria-describedby={idAide}
          onChange={(evenement) => surChangement(evenement.target.checked)}
          className="h-5 w-5 shrink-0 cursor-pointer accent-principale"
        />
        {libelle}
      </label>
      <p id={idAide} className="m-0 pl-8 text-xs text-texte-secondaire">
        {aide}
      </p>
    </div>
  )
}

export function SectionModules({ parametres, etat }: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()
  const idAvis = useId()
  const idCatalogue = useId()

  // Ce que la personne coche : on part des parametres enregistres.
  const [avisActif, setAvisActif] = useState(parametres.avis_actif)
  const [catalogueActif, setCatalogueActif] = useState(parametres.catalogue_actif)
  // Vrai apres un enregistrement fait depuis cette section (voir le commentaire du haut).
  const [aEnregistre, setAEnregistre] = useState(false)

  const aucunModule = !avisActif && !catalogueActif
  const modifie =
    avisActif !== parametres.avis_actif || catalogueActif !== parametres.catalogue_actif

  // Ce que le QR code propose avec les cases telles qu'elles sont cochees en ce moment.
  let texteQr: string | null = null
  if (avisActif && catalogueActif) {
    texteQr = t('parametres.modules.qrDeux')
  } else if (avisActif) {
    texteQr = t('parametres.modules.qrAvis')
  } else if (catalogueActif) {
    texteQr = t('parametres.modules.qrCatalogue')
  }

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    if (aucunModule || !modifie) {
      return
    }

    // Seuls les champs modifies partent.
    const corps: CorpsModificationParametres = {}
    if (avisActif !== parametres.avis_actif) {
      corps.avis_actif = avisActif
    }
    if (catalogueActif !== parametres.catalogue_actif) {
      corps.catalogue_actif = catalogueActif
    }

    setAEnregistre(true)
    await etat.enregistrer(corps)
  }

  function annuler(): void {
    setAvisActif(parametres.avis_actif)
    setCatalogueActif(parametres.catalogue_actif)
    setAEnregistre(false)
  }

  // Les messages disparaissent des que la personne retouche une case.
  function changerAvis(cochee: boolean): void {
    setAvisActif(cochee)
    setAEnregistre(false)
  }

  function changerCatalogue(cochee: boolean): void {
    setCatalogueActif(cochee)
    setAEnregistre(false)
  }

  const succesVisible = aEnregistre && etat.succes && !modifie
  const erreur = aEnregistre ? etat.erreur : null

  let texteErreur: string | null = null
  if (erreur !== null) {
    if (erreur.statut === 0) {
      texteErreur = t('commun.erreurReseau')
    } else if (erreur.code === 'AUCUN_MODULE_ACTIF') {
      texteErreur = t('parametres.modules.erreurAucunModule')
    } else {
      texteErreur = t('parametres.modules.erreur')
    }
  }

  return (
    <section
      aria-labelledby={idTitre}
      className="rounded-lg border border-bordure bg-surface p-5 shadow-doux"
    >
      <h2 id={idTitre} className="font-titre text-lg font-bold text-texte">
        {t('parametres.modules.titre')}
      </h2>
      <p className="mt-1 text-sm text-texte-secondaire">{t('parametres.modules.description')}</p>

      <form onSubmit={(evenement) => void enregistrer(evenement)} noValidate className="mt-4 flex flex-col gap-4">
        <CaseModule
          id={idAvis}
          libelle={t('parametres.modules.avis')}
          aide={t('parametres.modules.avisAide')}
          cochee={avisActif}
          surChangement={changerAvis}
        />
        <CaseModule
          id={idCatalogue}
          libelle={t('parametres.modules.catalogue')}
          aide={t('parametres.modules.catalogueAide')}
          cochee={catalogueActif}
          surChangement={changerCatalogue}
        />

        {/* Ce que le QR code propose avec ce choix */}
        {texteQr !== null && (
          <p className="m-0 rounded-md bg-fond-alt px-3 py-2 text-sm text-texte-secondaire">
            {texteQr}
          </p>
        )}
        {aucunModule && (
          <p role="alert" className="m-0 text-sm text-erreur">
            {t('parametres.modules.aucunModule')}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={etat.enCours || !modifie || aucunModule}
            aria-busy={etat.enCours}
            className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-colors hover:bg-principale-fonce disabled:cursor-not-allowed disabled:opacity-60"
          >
            {etat.enCours ? t('parametres.modules.enregistrement') : t('parametres.modules.enregistrer')}
          </button>
          {modifie && (
            <button
              type="button"
              disabled={etat.enCours}
              onClick={annuler}
              className="min-h-11 rounded-md border border-bordure-champ px-4 text-sm font-semibold text-texte transition-colors hover:bg-accent-fond disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t('parametres.modules.annuler')}
            </button>
          )}
        </div>

        <p role="status" className="m-0 min-h-5 text-sm text-succes">
          {succesVisible ? t('parametres.modules.succes') : ''}
        </p>
        {texteErreur !== null && (
          <p role="alert" className="m-0 text-sm text-erreur">
            {texteErreur}
          </p>
        )}
      </form>
    </section>
  )
}