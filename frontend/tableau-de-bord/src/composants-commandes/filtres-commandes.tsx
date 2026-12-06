import { useEffect, useId, useState } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import { lirePointsContact, lireSites } from '../services/tableau-de-bord'
import { STATUTS_COMMANDE, type FiltresCommandes } from '../types/commandes'
import type { PointContactFiltre, SiteFiltre } from '../types/tableau-de-bord'
import { cleTexteStatutCommande } from '../utilitaires/statuts-commandes'

// Filtres de la liste des commandes (ecran des commandes, jour 3) : une ligne de champs avec
// leur nom ecrit au-dessus (statut, site, point de contact, du, au) et le bouton "Reinitialiser".
// - le site n'est propose que si l'organisation (ou le perimetre du Gestionnaire) en a plusieurs ;
// - les points de contact sont ceux de l'etablissement, ou du site choisi ; changer de site
//   retire le point choisi (il ne serait peut-etre plus dans la liste) ;
// - la periode garde toujours un debut avant la fin : si on depasse, l'autre date suit ;
// - chaque changement est applique tout de suite (pas de bouton "Rechercher") ; la page revient
//   alors a la premiere page de la liste.
// Les filtres eux-memes sont gardes par la page (useMemo, pour que la liste ne soit pas rechargee
// a chaque affichage) : ce composant les affiche et demande les changements.
// Il charge seulement les listes de sites et de points de contact, comme la barre des avis.

// Ce que ce composant peut changer : tout sauf la page et la limite (gerees par la page).
// Une valeur undefined retire le filtre.
export type ModificationsFiltresCommandes = Partial<Omit<FiltresCommandes, 'page' | 'limite'>>

type Proprietes = {
  filtres: FiltresCommandes
  surChanger: (modifications: ModificationsFiltresCommandes) => void
  surReinitialiser: () => void
}

const CLASSE_CHAMP =
  'min-h-11 w-full rounded-md border border-bordure-champ bg-fond px-3 text-sm text-texte'
const CLASSE_ETIQUETTE = 'text-xs font-medium text-texte-secondaire'

export function FiltresCommandesBarre({ filtres, surChanger, surReinitialiser }: Proprietes) {
  const { t } = utiliserLangue()
  const idStatut = useId()
  const idSite = useId()
  const idPoint = useId()
  const idDu = useId()
  const idAu = useId()

  const [sites, setSites] = useState<SiteFiltre[]>([])
  const [pointsContact, setPointsContact] = useState<PointContactFiltre[]>([])
  const [erreurListes, setErreurListes] = useState(false)

  // Sites : une seule fois.
  useEffect(() => {
    let annule = false
    lireSites()
      .then((reponse) => {
        if (!annule) {
          setSites(reponse.sites)
        }
      })
      .catch(() => {
        if (!annule) {
          setErreurListes(true)
        }
      })
    return () => {
      annule = true
    }
  }, [])

  // Points de contact : de tout l'etablissement, ou du site choisi.
  useEffect(() => {
    let annule = false
    lirePointsContact(filtres.site)
      .then((reponse) => {
        if (!annule) {
          setPointsContact(reponse.points_contact)
        }
      })
      .catch(() => {
        if (!annule) {
          setErreurListes(true)
        }
      })
    return () => {
      annule = true
    }
  }, [filtres.site])

  const nombreFiltresActifs =
    (filtres.statut !== undefined ? 1 : 0) +
    (filtres.site !== undefined ? 1 : 0) +
    (filtres.point !== undefined ? 1 : 0) +
    (filtres.from !== undefined || filtres.to !== undefined ? 1 : 0)

  // Si la date de debut passe apres la date de fin (ou l'inverse), l'autre date suit :
  // la periode reste toujours valide.
  function changerDebut(valeur: string): void {
    if (valeur === '') {
      surChanger({ from: undefined })
      return
    }
    const fin = filtres.to !== undefined && valeur > filtres.to ? valeur : filtres.to
    surChanger({ from: valeur, to: fin })
  }

  function changerFin(valeur: string): void {
    if (valeur === '') {
      surChanger({ to: undefined })
      return
    }
    const debut = filtres.from !== undefined && valeur < filtres.from ? valeur : filtres.from
    surChanger({ from: debut, to: valeur })
  }

  const nomsSites = new Map(sites.map((site) => [site.id, site.nom]))
  // Le site est propose s'il y en a plusieurs, ou s'il est deja choisi (pour pouvoir le retirer).
  const afficherSites = sites.length > 1 || filtres.site !== undefined

  return (
    <form
      role="search"
      aria-label={t('commandes.filtres.titre')}
      onSubmit={(evenement) => evenement.preventDefault()}
      className="flex flex-wrap items-end gap-3 rounded-lg border border-bordure bg-surface p-3"
    >
      <div className="flex min-w-40 flex-1 flex-col gap-1">
        <label htmlFor={idStatut} className={CLASSE_ETIQUETTE}>
          {t('commandes.filtres.statut')}
        </label>
        <select
          id={idStatut}
          value={filtres.statut ?? ''}
          onChange={(evenement) =>
            surChanger({
              statut: STATUTS_COMMANDE.find((statut) => statut === evenement.target.value),
            })
          }
          className={CLASSE_CHAMP}
        >
          <option value="">{t('commandes.filtres.tousLesStatuts')}</option>
          {STATUTS_COMMANDE.map((statut) => (
            <option key={statut} value={statut}>
              {t(cleTexteStatutCommande(statut))}
            </option>
          ))}
        </select>
      </div>

      {afficherSites && (
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <label htmlFor={idSite} className={CLASSE_ETIQUETTE}>
            {t('tableau.filtres.site')}
          </label>
          <select
            id={idSite}
            value={filtres.site ?? ''}
            onChange={(evenement) =>
              surChanger({
                site: evenement.target.value === '' ? undefined : evenement.target.value,
                point: undefined,
              })
            }
            className={CLASSE_CHAMP}
          >
            <option value="">{t('tableau.filtres.tousLesSites')}</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.nom}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex min-w-40 flex-1 flex-col gap-1">
        <label htmlFor={idPoint} className={CLASSE_ETIQUETTE}>
          {t('tableau.filtres.point')}
        </label>
        <select
          id={idPoint}
          value={filtres.point ?? ''}
          onChange={(evenement) =>
            surChanger({ point: evenement.target.value === '' ? undefined : evenement.target.value })
          }
          className={CLASSE_CHAMP}
        >
          <option value="">{t('tableau.filtres.tousLesPoints')}</option>
          {pointsContact.map((point) => {
            // Sans site choisi, on ajoute le nom du site pour distinguer deux "Table 1".
            const nomSite = nomsSites.get(point.site_id)
            const libelle =
              filtres.site === undefined && sites.length > 1 && nomSite !== undefined
                ? `${point.nom} (${nomSite})`
                : point.nom
            return (
              <option key={point.id} value={point.id}>
                {libelle}
              </option>
            )
          })}
        </select>
      </div>

      <div className="flex min-w-36 flex-col gap-1">
        <label htmlFor={idDu} className={CLASSE_ETIQUETTE}>
          {t('tableau.filtres.du')}
        </label>
        <input
          id={idDu}
          type="date"
          value={filtres.from ?? ''}
          onChange={(evenement) => changerDebut(evenement.target.value)}
          className={CLASSE_CHAMP}
        />
      </div>

      <div className="flex min-w-36 flex-col gap-1">
        <label htmlFor={idAu} className={CLASSE_ETIQUETTE}>
          {t('tableau.filtres.au')}
        </label>
        <input
          id={idAu}
          type="date"
          value={filtres.to ?? ''}
          onChange={(evenement) => changerFin(evenement.target.value)}
          className={CLASSE_CHAMP}
        />
      </div>

      {nombreFiltresActifs > 0 && (
        <button
          type="button"
          onClick={surReinitialiser}
          className="min-h-11 rounded-md px-3 text-sm font-medium text-texte-secondaire underline underline-offset-4 hover:text-texte"
        >
          {t('tableau.filtres.reinitialiser')}
        </button>
      )}

      {erreurListes && (
        <p role="alert" className="m-0 basis-full text-sm text-erreur">
          {t('tableau.filtres.erreurListes')}
        </p>
      )}
    </form>
  )
}