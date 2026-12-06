import { useState } from 'react'
import {
  utiliserPublicationAvis,
  type EntreePublicationAvis,
} from '../hooks/utiliser-publication-avis'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import { formaterDateHeure } from '../utilitaires/periodes'

// Bloc "Affichage public" du detail d'un avis (jour 3 du catalogue) : afficher ou retirer le
// commentaire du client sur la page publique du QR code.
// - le bouton "Afficher publiquement" n'est actif que si le client a coche la case de consentement
//   a la publication ET a ecrit un commentaire ; sinon il est grise et un texte dit pourquoi ;
// - une fois affiche, le bouton devient "Retirer le commentaire" (toujours possible) et le bloc dit
//   depuis quand et par quel responsable ;
// - seul le Responsable voit le bouton : le Gestionnaire voit l'etat, sans bouton ;
// - ce qui est montre au public : le commentaire et le prenom donne par le client, jamais ses
//   coordonnees ; la note moyenne publique est calculee sur tous les avis (le serveur s'en charge) ;
// - les erreurs 409 de l'API (consentement ou commentaire manquant) ont chacune leur texte.
// Ce composant ne charge rien : il recoit l'avis deja charge par la fiche. Le hook
// utiliserPublicationAvis garde l'etat de la publication et appelle l'API. Il suppose que le
// composant est recree quand l'identifiant de l'avis change (cle sur l'identifiant, dans DetailAvis).
// Le style vient de styles/avis.css (classes avis-panneau, avis-panneau-titre, avis-bouton-principal).

type Proprietes = {
  // La fiche de l'avis convient telle quelle (elle contient tous ces champs).
  avis: EntreePublicationAvis & { prenom_affiche: string | null }
}

type Traduire = ValeurContexteLangue['t']

// Message d'echec de l'action, selon le code de l'API.
function texteErreur(erreur: ErreurService, t: Traduire): string {
  if (erreur.statut === 0) {
    return t('commun.erreurReseau')
  }
  if (erreur.statut === 403) {
    return t('avis.publication.erreurDroits')
  }
  if (erreur.code === 'CONSENTEMENT_MANQUANT') {
    return t('avis.publication.erreurConsentement')
  }
  if (erreur.code === 'COMMENTAIRE_MANQUANT') {
    return t('avis.publication.erreurCommentaire')
  }
  return t('avis.publication.erreur')
}

export function BoutonPublicationAvis({ avis }: Proprietes) {
  const { t, langue } = utiliserLangue()
  const {
    peutModifier,
    publie,
    publieLe,
    publiePar,
    consentement,
    aCommentaire,
    peutAfficher,
    enCours,
    erreur,
    changer,
  } = utiliserPublicationAvis(avis)

  // Dernier changement reussi, pour l'annonce aux lecteurs d'ecran.
  const [dernierChangement, setDernierChangement] = useState<'affiche' | 'retire' | null>(null)

  async function changerPublication(nouvelEtat: boolean): Promise<void> {
    setDernierChangement(null)
    const reussi = await changer(nouvelEtat)
    if (reussi) {
      setDernierChangement(nouvelEtat ? 'affiche' : 'retire')
    }
  }

  // Texte d'etat : affiche (depuis quand, par qui), ou pourquoi il ne peut pas l'etre.
  let texteEtat: string
  if (publie && publieLe !== null) {
    texteEtat =
      publiePar === null
        ? t('avis.publication.publie', { date: formaterDateHeure(publieLe, langue) })
        : t('avis.publication.publiePar', {
            date: formaterDateHeure(publieLe, langue),
            auteur: publiePar.nom,
          })
  } else if (!consentement) {
    texteEtat = t('avis.publication.sansConsentement')
  } else if (!aCommentaire) {
    texteEtat = t('avis.publication.sansCommentaire')
  } else {
    texteEtat = t('avis.publication.nonPublie')
  }

  // Annonce aux lecteurs d'ecran : envoi en cours, ou dernier changement reussi.
  let messageEtat = ''
  if (enCours) {
    messageEtat = t('avis.publication.enregistrement')
  } else if (dernierChangement === 'affiche') {
    messageEtat = t('avis.publication.afficheMaintenant')
  } else if (dernierChangement === 'retire') {
    messageEtat = t('avis.publication.retireMaintenant')
  }

  return (
    <section aria-labelledby="titre-publication-avis" className="avis-panneau">
      <h3 id="titre-publication-avis" className="avis-panneau-titre">
        {t('avis.publication.titre')}
      </h3>

      <p className="m-0 mb-2 text-sm text-texte-secondaire">{texteEtat}</p>

      {peutAfficher && !publie && (
        <p className="m-0 mb-2 text-xs text-texte-discret">
          {avis.prenom_affiche === null
            ? t('avis.publication.apercuSansPrenom')
            : t('avis.publication.apercuPrenom', { prenom: avis.prenom_affiche })}
        </p>
      )}

      {peutModifier &&
        (publie ? (
          <button
            type="button"
            disabled={enCours}
            aria-busy={enCours}
            onClick={() => void changerPublication(false)}
            className="avis-statut-bouton"
          >
            {t('avis.publication.retirer')}
          </button>
        ) : (
          <button
            type="button"
            disabled={enCours || !peutAfficher}
            aria-busy={enCours}
            onClick={() => void changerPublication(true)}
            className="avis-bouton-principal"
          >
            {t('avis.publication.afficher')}
          </button>
        ))}

      <p role="status" className="m-0 mt-2 min-h-4 text-xs text-texte-secondaire">
        {messageEtat}
      </p>

      {erreur !== null && (
        <p role="alert" className="m-0 mt-1 text-xs text-erreur">
          {texteErreur(erreur, t)}
        </p>
      )}
    </section>
  )
}