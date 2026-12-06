import { useId, useState, type FormEvent } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { EtatAlertes } from '../hooks/utiliser-parametres'
import {
  INTERVALLE_RAPPEL_MAX,
  INTERVALLE_RAPPEL_MIN,
  type ParametresOrganisation,
} from '../types/parametres'

// Section "Rappels des commandes" de l'ecran des parametres (jour 3 du catalogue), Responsable seulement.
// - un seul reglage : le delai, en minutes, entre deux rappels d'une commande sans reponse
//   (1 a 240 ; 30 par defaut). Les rappels continuent tant que la commande est Nouvelle ou
//   En preparation, et s'arretent des qu'elle est Servie ou Annulee ;
// - la valeur est verifiee avant l'envoi (entier entre 1 et 240) ; le serveur la verifie aussi ;
// - seul le champ modifie est envoye.
// Ce composant n'appelle pas l'API : l'enregistrement vient de utiliserParametres (meme action
// que la section des alertes, donc meme etat en cours, succes et erreur). Pour ne pas montrer
// ici le resultat d'une autre section, les messages n'apparaissent qu'apres un enregistrement
// fait depuis cette section.

type Proprietes = {
  parametres: ParametresOrganisation
  etat: EtatAlertes
}

// Delai saisi : un entier entre le minimum et le maximum, sinon null.
function lireIntervalle(texte: string): number | null {
  const propre = texte.trim()
  if (!/^\d+$/.test(propre)) {
    return null
  }
  const valeur = Number(propre)
  return valeur >= INTERVALLE_RAPPEL_MIN && valeur <= INTERVALLE_RAPPEL_MAX ? valeur : null
}

export function SectionRappels({ parametres, etat }: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()
  const idChamp = useId()
  const idAide = `${idChamp}-aide`
  const idErreur = `${idChamp}-erreur`

  // Ce que la personne tape : on part du delai enregistre.
  const [intervalle, setIntervalle] = useState(String(parametres.intervalle_rappel_minutes))
  // Le message d'erreur de saisie apparait apres le premier essai d'enregistrement.
  const [tentative, setTentative] = useState(false)
  // Vrai apres un enregistrement fait depuis cette section (voir le commentaire du haut).
  const [aEnregistre, setAEnregistre] = useState(false)

  const intervalleLu = lireIntervalle(intervalle)
  const modifie = intervalle.trim() !== String(parametres.intervalle_rappel_minutes)
  const erreurSaisie =
    tentative && intervalleLu === null
      ? t('parametres.rappels.intervalleInvalide', {
          min: INTERVALLE_RAPPEL_MIN,
          max: INTERVALLE_RAPPEL_MAX,
        })
      : null

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault()
    setTentative(true)
    if (intervalleLu === null || !modifie) {
      return
    }

    setAEnregistre(true)
    const reussi = await etat.enregistrer({ intervalle_rappel_minutes: intervalleLu })
    if (reussi) {
      setTentative(false)
    }
  }

  function annuler(): void {
    setIntervalle(String(parametres.intervalle_rappel_minutes))
    setTentative(false)
    setAEnregistre(false)
  }

  // Les messages disparaissent des que la personne retouche le champ.
  function changer(valeur: string): void {
    setIntervalle(valeur)
    setAEnregistre(false)
  }

  const succesVisible = aEnregistre && etat.succes && !modifie
  const erreur = aEnregistre ? etat.erreur : null

  return (
    <section
      aria-labelledby={idTitre}
      className="rounded-lg border border-bordure bg-surface p-5 shadow-doux"
    >
      <h2 id={idTitre} className="font-titre text-lg font-bold text-texte">
        {t('parametres.rappels.titre')}
      </h2>
      <p className="mt-1 text-sm text-texte-secondaire">{t('parametres.rappels.description')}</p>

      <form onSubmit={(evenement) => void enregistrer(evenement)} noValidate className="mt-4 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={idChamp} className="text-sm font-semibold text-texte">
            {t('parametres.rappels.intervalle')}
          </label>
          <input
            id={idChamp}
            type="number"
            inputMode="numeric"
            min={INTERVALLE_RAPPEL_MIN}
            max={INTERVALLE_RAPPEL_MAX}
            step={1}
            value={intervalle}
            aria-invalid={erreurSaisie !== null}
            aria-describedby={erreurSaisie !== null ? `${idAide} ${idErreur}` : idAide}
            onChange={(evenement) => changer(evenement.target.value)}
            className="min-h-11 w-28 rounded-md border border-bordure-champ bg-fond px-3 text-sm text-texte"
          />
          <p id={idAide} className="m-0 text-xs text-texte-secondaire">
            {t('parametres.rappels.intervalleAide', {
              min: INTERVALLE_RAPPEL_MIN,
              max: INTERVALLE_RAPPEL_MAX,
            })}
          </p>
          {erreurSaisie !== null && (
            <p id={idErreur} role="alert" className="m-0 text-xs text-erreur">
              {erreurSaisie}
            </p>
          )}
        </div>

        {/* Ce qui est enregistre aujourd'hui */}
        <p className="m-0 rounded-md bg-fond-alt px-3 py-2 text-sm text-texte-secondaire">
          {t('parametres.rappels.resume', { minutes: parametres.intervalle_rappel_minutes })}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={etat.enCours || !modifie}
            aria-busy={etat.enCours}
            className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-colors hover:bg-principale-fonce disabled:cursor-not-allowed disabled:opacity-60"
          >
            {etat.enCours ? t('parametres.rappels.enregistrement') : t('parametres.rappels.enregistrer')}
          </button>
          {modifie && (
            <button
              type="button"
              disabled={etat.enCours}
              onClick={annuler}
              className="min-h-11 rounded-md border border-bordure-champ px-4 text-sm font-semibold text-texte transition-colors hover:bg-accent-fond disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t('parametres.rappels.annuler')}
            </button>
          )}
        </div>

        <p role="status" className="m-0 min-h-5 text-sm text-succes">
          {succesVisible ? t('parametres.rappels.succes') : ''}
        </p>
        {erreur !== null && (
          <p role="alert" className="m-0 text-sm text-erreur">
            {erreur.statut === 0 ? t('commun.erreurReseau') : t('parametres.rappels.erreur')}
          </p>
        )}
      </form>
    </section>
  )
}