import { useCallback, useMemo } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { BoutonsStatutCommande } from '../../composants-commandes/boutons-statut-commande'
import { FicheCommande } from '../../composants-commandes/fiche-commande'
import {
  FiltresCommandesBarre,
  type ModificationsFiltresCommandes,
} from '../../composants-commandes/filtres-commandes'
import { HistoriqueCommande } from '../../composants-commandes/historique-commande'
import { ListeCommandes } from '../../composants-commandes/liste-commandes'
import { utiliserCommandes } from '../../hooks/utiliser-commandes'
import { utiliserFicheCommande } from '../../hooks/utiliser-fiche-commande'
import { LIMITE_PAR_DEFAUT } from '../../hooks/utiliser-filtres-avis'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import { STATUTS_COMMANDE, type FiltresCommandes } from '../../types/commandes'

// Page des commandes (jour 3 du catalogue) : le responsable traite ses commandes sans toucher a l'API.
// Une seule page pour deux adresses :
// - /commandes : la liste (filtres, cartes, pagination), actualisee toute seule toutes les 10 secondes ;
// - /commandes/:id : la fiche d'une commande (produits, total, point de contact), les boutons de
//   statut et l'historique.
// Les deux roles de l'organisation voient les commandes ; le Gestionnaire seulement celles de ses
// sites (le serveur applique ce perimetre). L'administrateur DTS n'a pas d'organisation : il est
// renvoye a l'accueil.
// Les filtres de la liste vivent dans l'adresse (/commandes?statut=NOUVELLE&page=2) : ils survivent
// a l'actualisation de la page, et une adresse tapee a la main est verifiee comme le reste.
// La page n'appelle pas l'API : tout vient de utiliserCommandes et utiliserFicheCommande.

const MODELE_JOUR = /^\d{4}-\d{2}-\d{2}$/
const MODELE_ENTIER = /^\d+$/

const CLASSE_BOUTON =
  'inline-flex min-h-11 items-center rounded-md border border-bordure-champ bg-fond px-4 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'

// ------------------------------------------------------------
// Filtres dans l'adresse
// ------------------------------------------------------------

// Lit l'adresse et ne garde que des valeurs valides : une valeur inconnue est ignoree.
function lireFiltres(parametres: URLSearchParams): FiltresCommandes {
  const filtres: FiltresCommandes = { page: 1, limite: LIMITE_PAR_DEFAUT }

  const statut = STATUTS_COMMANDE.find((valeur) => valeur === parametres.get('statut'))
  if (statut !== undefined) {
    filtres.statut = statut
  }

  const site = parametres.get('site')?.trim() ?? ''
  if (site !== '') {
    filtres.site = site
  }
  const point = parametres.get('point')?.trim() ?? ''
  if (point !== '') {
    filtres.point = point
  }

  const debut = parametres.get('from') ?? ''
  if (MODELE_JOUR.test(debut)) {
    filtres.from = debut
  }
  const fin = parametres.get('to') ?? ''
  if (MODELE_JOUR.test(fin)) {
    filtres.to = fin
  }

  const page = parametres.get('page') ?? ''
  if (MODELE_ENTIER.test(page) && Number(page) >= 1) {
    filtres.page = Number(page)
  }

  return filtres
}

// Ecrit les filtres dans une adresse : un filtre absent n'est pas ecrit, la page 1 non plus.
function ecrireFiltres(filtres: FiltresCommandes): URLSearchParams {
  const parametres = new URLSearchParams()
  if (filtres.statut !== undefined) {
    parametres.set('statut', filtres.statut)
  }
  if (filtres.site !== undefined) {
    parametres.set('site', filtres.site)
  }
  if (filtres.point !== undefined) {
    parametres.set('point', filtres.point)
  }
  if (filtres.from !== undefined) {
    parametres.set('from', filtres.from)
  }
  if (filtres.to !== undefined) {
    parametres.set('to', filtres.to)
  }
  if (filtres.page !== undefined && filtres.page > 1) {
    parametres.set('page', String(filtres.page))
  }
  return parametres
}

// Vrai si au moins un filtre est en place (la page et la limite ne comptent pas).
function aDesFiltres(filtres: FiltresCommandes): boolean {
  return (
    filtres.statut !== undefined ||
    filtres.site !== undefined ||
    filtres.point !== undefined ||
    filtres.from !== undefined ||
    filtres.to !== undefined
  )
}

// ------------------------------------------------------------
// La liste : /commandes
// ------------------------------------------------------------

function VueListe() {
  const { t } = utiliserLangue()
  const [parametres, setParametres] = useSearchParams()
  const texteAdresse = parametres.toString()

  // Recalcule seulement quand l'adresse change : l'objet reste le meme entre deux affichages,
  // sinon la liste serait rechargee a chaque affichage.
  const filtres = useMemo(() => lireFiltres(new URLSearchParams(texteAdresse)), [texteAdresse])

  const { acces, reponse, chargementInitial, erreur, recharger } = utiliserCommandes(filtres)

  const changerFiltres = useCallback(
    (modifications: ModificationsFiltresCommandes) => {
      setParametres((avant) => {
        const actuels = lireFiltres(avant)
        // Tout changement de filtre ramene a la premiere page.
        const suivants: FiltresCommandes = { ...actuels, ...modifications, page: 1 }
        // Changer de site : le point de contact choisi n'est plus forcement de ce site.
        if (
          'site' in modifications &&
          modifications.site !== actuels.site &&
          !('point' in modifications)
        ) {
          suivants.point = undefined
        }
        return ecrireFiltres(suivants)
      })
    },
    [setParametres],
  )

  const changerPage = useCallback(
    (page: number) => {
      setParametres((avant) => ecrireFiltres({ ...lireFiltres(avant), page }))
    },
    [setParametres],
  )

  const reinitialiserFiltres = useCallback(() => {
    setParametres(new URLSearchParams())
  }, [setParametres])

  // L'administrateur DTS n'a pas d'organisation : rien a traiter ici.
  if (acces === 'aucun') {
    return <Navigate to="/" replace />
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header>
        <h1 className="font-titre text-2xl font-bold text-texte">{t('commandes.page.titre')}</h1>
        <p className="mt-1 text-texte-secondaire">{t('commandes.page.sousTitre')}</p>
        <p className="mt-1 text-xs text-texte-secondaire">{t('commandes.page.actualisation')}</p>
      </header>

      <FiltresCommandesBarre
        filtres={filtres}
        surChanger={changerFiltres}
        surReinitialiser={reinitialiserFiltres}
      />

      <ListeCommandes
        reponse={reponse}
        chargementInitial={chargementInitial}
        erreur={erreur}
        surReessayer={recharger}
        filtresActifs={aDesFiltres(filtres)}
        surChangerPage={changerPage}
      />
    </div>
  )
}

// ------------------------------------------------------------
// La fiche : /commandes/:id
// ------------------------------------------------------------

type PropsFiche = {
  id: string
}

// La cle sur l'identifiant (dans PageCommandes) recree la vue, et donc le hook, quand on passe
// d'une commande a une autre.
function VueFiche({ id }: PropsFiche) {
  const { t } = utiliserLangue()
  const {
    acces,
    commande,
    chargementInitial,
    chargementEnCours,
    erreur,
    introuvable,
    recharger,
    changerStatut,
    statutEnCours,
    erreurStatut,
  } = utiliserFicheCommande(id)

  // L'administrateur DTS n'a pas d'organisation : rien a traiter ici.
  if (acces === 'aucun') {
    return <Navigate to="/" replace />
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="flex flex-col gap-2">
        <Link to="/commandes" className={`${CLASSE_BOUTON} self-start`}>
          {t('commandes.page.retour')}
        </Link>
        <h1 className="font-titre text-2xl font-bold text-texte">{t('commandes.page.titre')}</h1>
      </header>

      {chargementInitial && (
        <p role="status" className="m-0 text-sm text-texte-secondaire">
          {t('commun.chargement')}
        </p>
      )}

      {commande === null && erreur !== null && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-bordure bg-surface p-5">
          <p role="alert" className="m-0 text-sm text-erreur">
            {introuvable
              ? t('commandes.page.introuvable')
              : erreur.statut === 0
                ? t('commun.erreurReseau')
                : t('commandes.page.erreur')}
          </p>
          {!introuvable && (
            <button
              type="button"
              onClick={recharger}
              disabled={chargementEnCours}
              className={CLASSE_BOUTON}
            >
              {t('commun.reessayer')}
            </button>
          )}
        </div>
      )}

      {commande !== null && (
        <>
          <div>
            <button
              type="button"
              onClick={recharger}
              disabled={chargementEnCours}
              aria-busy={chargementEnCours}
              className={CLASSE_BOUTON}
            >
              {t('commandes.page.actualiser')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <FicheCommande commande={commande} />
            <div className="flex min-w-0 flex-col gap-4">
              <BoutonsStatutCommande
                statutActuel={commande.statut}
                changerStatut={changerStatut}
                statutEnCours={statutEnCours}
                erreurStatut={erreurStatut}
              />
              <HistoriqueCommande suivis={commande.suivis} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function PageCommandes() {
  const { id } = useParams()

  return id === undefined ? <VueListe /> : <VueFiche key={id} id={id} />
}