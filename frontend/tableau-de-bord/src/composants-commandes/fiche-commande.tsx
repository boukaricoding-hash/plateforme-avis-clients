import type { ReactNode } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { Commande } from '../types/commandes'
import { formaterDateHeure } from '../utilitaires/periodes'
import { formaterPrix } from '../utilitaires/prix'
import { estStatutFinalCommande } from '../utilitaires/statuts-commandes'
import { PastilleStatutCommande } from './pastille-statut-commande'

// Contenu de la fiche d'une commande (jour 3) : tout ce qu'on lit sur une commande, sans rien modifier.
// - en-tete : numero court et pastille du statut ;
// - informations : client (nom ou table donne), telephone (lien pour appeler), point de contact
//   et site, dates de creation et de modification, rappels envoyes ;
// - remarque du client, seulement s'il en a ecrit une ;
// - produits : nom, quantite et prix unitaire copies au moment de la commande, puis le total.
// Le total vient du serveur : ce composant ne calcule aucun prix, il les affiche.
// Une valeur null de l'API veut dire "pas de donnee" : on ecrit un texte, jamais 0.
// Les boutons de statut et l'historique sont des composants a part, assembles par la page.
// Ce composant n'appelle pas l'API : la commande lui est donnee par la page (hook utiliserFicheCommande).

type Proprietes = {
  commande: Commande
}

type PropsLigne = {
  etiquette: string
  children: ReactNode
}

// Une ligne "etiquette : valeur" du bloc d'informations.
function LigneInformation({ etiquette, children }: PropsLigne) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="text-sm text-texte-secondaire sm:w-44 sm:shrink-0">{etiquette}</dt>
      <dd className="m-0 min-w-0 break-words text-sm text-texte">{children}</dd>
    </div>
  )
}

export function FicheCommande({ commande }: Proprietes) {
  const { t, langue } = utiliserLangue()

  const telephone = commande.client_tel
  const chiffresTelephone = telephone === null ? '' : telephone.replace(/[^\d+]/g, '')

  // Texte des rappels : aucun (si la commande attend encore), ou le nombre et la date du dernier.
  let texteRappels: string | null = null
  if (commande.nombre_rappels > 0) {
    texteRappels =
      commande.dernier_rappel_le === null
        ? t('commandes.fiche.rappelsEnvoyes', { nombre: commande.nombre_rappels })
        : t('commandes.fiche.rappelsEnvoyesDernier', {
            nombre: commande.nombre_rappels,
            date: formaterDateHeure(commande.dernier_rappel_le, langue),
          })
  } else if (!estStatutFinalCommande(commande.statut)) {
    texteRappels = t('commandes.fiche.aucunRappel')
  }

  return (
    <section
      aria-labelledby="titre-fiche-commande"
      className="flex flex-col gap-4 rounded-lg border border-bordure bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-fiche-commande" className="m-0 text-lg font-semibold text-texte">
          {t('commandes.fiche.titre', { numero: commande.numero })}
        </h2>
        <PastilleStatutCommande statut={commande.statut} />
      </div>

      <dl className="m-0 flex flex-col gap-2">
        <LigneInformation etiquette={t('commandes.fiche.client')}>
          {commande.client_nom !== null ? commande.client_nom : t('commandes.fiche.clientAnonyme')}
        </LigneInformation>

        <LigneInformation etiquette={t('commandes.fiche.telephone')}>
          {telephone === null ? (
            t('commandes.fiche.telephoneAbsent')
          ) : (
            <a href={`tel:${chiffresTelephone}`} className="text-principale underline">
              {telephone}
            </a>
          )}
        </LigneInformation>

        <LigneInformation etiquette={t('commandes.fiche.pointContact')}>
          {commande.point_contact === null
            ? t('commandes.fiche.sansPoint')
            : `${commande.point_contact.nom} (${commande.point_contact.type})`}
        </LigneInformation>

        <LigneInformation etiquette={t('commandes.fiche.site')}>{commande.site.nom}</LigneInformation>

        <LigneInformation etiquette={t('commandes.fiche.passeeLe')}>
          {formaterDateHeure(commande.cree_le, langue)}
        </LigneInformation>

        <LigneInformation etiquette={t('commandes.fiche.modifieeLe')}>
          {formaterDateHeure(commande.modifie_le, langue)}
        </LigneInformation>

        {texteRappels !== null && (
          <LigneInformation etiquette={t('commandes.fiche.rappels')}>{texteRappels}</LigneInformation>
        )}
      </dl>

      {commande.remarque !== null && (
        <div className="flex flex-col gap-1">
          <h3 className="m-0 text-sm font-semibold text-texte">{t('commandes.fiche.remarque')}</h3>
          <p className="m-0 whitespace-pre-line break-words rounded-md border border-bordure bg-fond p-3 text-sm text-texte">
            {commande.remarque}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-semibold text-texte">{t('commandes.fiche.titreProduits')}</h3>
        <ul className="m-0 flex list-none flex-col divide-y divide-bordure p-0">
          {commande.lignes.map((ligne) => (
            <li key={ligne.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <span className="min-w-0 break-words text-sm text-texte">{ligne.nom_produit}</span>
              <span className="text-sm text-texte-secondaire">
                {t('commandes.fiche.quantitePrix', {
                  quantite: ligne.quantite,
                  prix: formaterPrix(ligne.prix_unitaire, langue),
                })}
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-t border-bordure pt-3">
          <span className="text-base font-semibold text-texte">{t('commandes.fiche.total')}</span>
          <span className="text-base font-semibold text-texte">
            {formaterPrix(commande.total, langue)}
          </span>
        </p>
      </div>
    </section>
  )
}