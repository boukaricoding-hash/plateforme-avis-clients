import { useId, useState } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import { COMMENTAIRE_STATUT_MAX, type StatutCommande } from '../types/commandes'
import {
  cleTexteActionStatutCommande,
  estStatutFinalCommande,
  statutsSuivantsCommande,
} from '../utilitaires/statuts-commandes'

// Boutons de statut de la fiche d'une commande (jour 3) : faire avancer la commande.
// - un bouton par statut que l'on peut choisir depuis le statut actuel (Nouvelle : en preparation,
//   servie ou annulee ; En preparation : servie ou annulee) ;
// - un commentaire facultatif (500 caracteres au plus) est joint au changement et garde dans
//   l'historique ; il est vide apres un changement reussi ;
// - Servie et Annulee sont des etats finaux : plus de bouton, juste un texte qui le dit
//   (les rappels sont alors arretes) ;
// - le bouton d'annulation est en rouge, ecrit en toutes lettres (la couleur ne suffit jamais seule) ;
// - pendant l'envoi, les boutons sont bloques : un double clic ne peut pas envoyer deux fois.
// Les erreurs 409 de l'API (deja ce statut, changement interdit, quelqu'un vient de le changer)
// ont chacune leur texte ; le hook remet alors la fiche a jour tout seul.
// Ce composant n'appelle pas l'API : l'action vient de utiliserFicheCommande. Ici on garde
// seulement ce que la personne tape et le message de succes.

type Proprietes = {
  statutActuel: StatutCommande
  changerStatut: (statut: StatutCommande, commentaire: string) => Promise<boolean>
  statutEnCours: boolean
  erreurStatut: ErreurService | null
}

type Traduire = ValeurContexteLangue['t']

const CLASSE_BOUTON =
  'min-h-11 rounded-md border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60'
const CLASSE_BOUTON_NORMAL = `${CLASSE_BOUTON} border-bordure-champ bg-fond text-texte hover:bg-surface-douce`
const CLASSE_BOUTON_ANNULATION = `${CLASSE_BOUTON} border-erreur bg-surface text-erreur hover:bg-surface-douce`

// Message d'echec du changement de statut, selon le code de l'API.
function texteErreur(erreur: ErreurService, t: Traduire): string {
  if (erreur.statut === 0) {
    return t('commun.erreurReseau')
  }
  if (erreur.statut === 403) {
    return t('commandes.boutons.erreurDroits')
  }
  if (erreur.code === 'STATUT_INCHANGE') {
    return t('commandes.boutons.erreurInchange')
  }
  if (erreur.code === 'CHANGEMENT_STATUT_INTERDIT') {
    return t('commandes.boutons.erreurInterdit')
  }
  if (erreur.code === 'CONFLIT_STATUT') {
    return t('commandes.boutons.erreurConflit')
  }
  return t('commandes.boutons.erreur')
}

export function BoutonsStatutCommande({
  statutActuel,
  changerStatut,
  statutEnCours,
  erreurStatut,
}: Proprietes) {
  const { t } = utiliserLangue()
  const idCommentaire = useId()
  const idAide = useId()

  const [commentaire, setCommentaire] = useState('')
  const [statutModifie, setStatutModifie] = useState(false)

  const tropLong = commentaire.trim().length > COMMENTAIRE_STATUT_MAX
  const final = estStatutFinalCommande(statutActuel)

  async function choisirStatut(statut: StatutCommande): Promise<void> {
    setStatutModifie(false)
    const reussi = await changerStatut(statut, commentaire)
    if (reussi) {
      setCommentaire('')
      setStatutModifie(true)
    }
  }

  // Annonce aux lecteurs d'ecran : envoi en cours ou statut modifie.
  function messageEtat(): string {
    if (statutEnCours) {
      return t('commandes.boutons.enregistrement')
    }
    if (statutModifie) {
      return t('commandes.boutons.statutModifie')
    }
    return ''
  }

  return (
    <section
      aria-labelledby="titre-boutons-statut-commande"
      className="flex flex-col gap-3 rounded-lg border border-bordure bg-surface p-4"
    >
      <h3 id="titre-boutons-statut-commande" className="m-0 text-base font-semibold text-texte">
        {t('commandes.boutons.titre')}
      </h3>

      {final ? (
        <p className="m-0 text-sm text-texte-secondaire">{t('commandes.boutons.termine')}</p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={idCommentaire} className="text-sm text-texte">
              {t('commandes.boutons.commentaire')}
            </label>
            <textarea
              id={idCommentaire}
              rows={2}
              value={commentaire}
              aria-describedby={idAide}
              aria-invalid={tropLong}
              placeholder={t('commandes.boutons.placeholder')}
              onChange={(evenement) => {
                setCommentaire(evenement.target.value)
                setStatutModifie(false)
              }}
              className="w-full rounded-md border border-bordure-champ bg-fond p-2 text-sm text-texte"
            />
            <p id={idAide} className="m-0 text-xs text-texte-secondaire">
              {t('commandes.boutons.aide', { max: COMMENTAIRE_STATUT_MAX })}
            </p>
          </div>

          <div
            role="group"
            aria-label={t('commandes.boutons.groupe')}
            className="flex flex-wrap gap-2"
          >
            {statutsSuivantsCommande(statutActuel).map((statut) => (
              <button
                key={statut}
                type="button"
                disabled={statutEnCours || tropLong}
                onClick={() => void choisirStatut(statut)}
                className={statut === 'ANNULEE' ? CLASSE_BOUTON_ANNULATION : CLASSE_BOUTON_NORMAL}
              >
                {t(cleTexteActionStatutCommande(statut))}
              </button>
            ))}
          </div>

          {tropLong && (
            <p role="alert" className="m-0 text-xs text-erreur">
              {t('commandes.boutons.commentaireTropLong', { max: COMMENTAIRE_STATUT_MAX })}
            </p>
          )}
        </>
      )}

      <p role="status" className="m-0 min-h-4 text-xs text-texte-secondaire">
        {messageEtat()}
      </p>

      {erreurStatut !== null && (
        <p role="alert" className="m-0 text-xs text-erreur">
          {texteErreur(erreurStatut, t)}
        </p>
      )}
    </section>
  )
}