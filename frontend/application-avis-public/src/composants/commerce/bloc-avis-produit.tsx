import { utiliserAvisProduit } from '../../hooks/utiliser-avis-produit'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CommentairePublic } from '../../types/commerce-public'
import { EtoilesNote, ResumeNote } from './etoiles-note'

type Proprietes = {
  // Code du QR code et identifiant du produit (ceux de la fiche affichee).
  code: string
  produitId: string
}

// Date de publication dans la langue choisie ("8 dec. 2026"), vide si la date est invalide.
function formaterDate(dateIso: string, langue: string): string {
  const date = new Date(dateIso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Intl.DateTimeFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
  }).format(date)
}

// Un commentaire publie : prenom, etoiles (la note donnee a CE produit), texte et date.
function Commentaire({ commentaire }: { commentaire: CommentairePublic }) {
  const { t, langue } = utiliserLangue()
  const nom = commentaire.prenom ?? t('commerce.clientAnonyme')
  const date = formaterDate(commentaire.publie_le, langue)

  return (
    <li className="flex flex-col gap-2 rounded-[var(--rayon-md)] border border-bordure bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-bold text-texte">{nom}</span>
        {commentaire.note !== null && <EtoilesNote note={commentaire.note} taille="h-3.5 w-3.5" />}
      </div>
      <p className="whitespace-pre-line break-words text-sm leading-5 text-texte">
        {commentaire.commentaire}
      </p>
      {date !== '' && <p className="text-xs text-texte-secondaire">{date}</p>}
    </li>
  )
}

// Avis d'un produit, sous sa fiche : note moyenne, nombre d'avis et commentaires publies.
// Ce bloc est secondaire : en cas d'erreur (pas de reseau, module avis inactif) ou s'il n'y a aucun avis,
// rien ne s'affiche et la fiche reste utilisable. Un commentaire n'apparait que si le client a consenti
// et que le responsable l'a publie (le serveur ne renvoie que ceux-la).
export function BlocAvisProduit({ code, produitId }: Proprietes) {
  const { t } = utiliserLangue()
  const { etat } = utiliserAvisProduit(code, produitId)

  if (etat.statut === 'chargement') {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full animate-pulse rounded-[var(--rayon-lg)] bg-surface-douce motion-reduce:animate-none"
      />
    )
  }

  if (etat.statut === 'erreur' || etat.avis.nb_avis === 0) {
    return null
  }

  const { avis } = etat

  return (
    <section aria-label={t('commerce.avisClients')} className="flex flex-col gap-3">
      <h2 className="font-titre text-lg font-semibold text-texte">{t('commerce.avisClients')}</h2>
      <ResumeNote note_moyenne={avis.note_moyenne} nb_avis={avis.nb_avis} variante="complete" />

      {avis.commentaires.length > 0 && (
        <ul className="flex flex-col gap-3">
          {avis.commentaires.map((commentaire) => (
            <Commentaire key={commentaire.id} commentaire={commentaire} />
          ))}
        </ul>
      )}
    </section>
  )
}