import { useCallback, useMemo } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { ListeAvisPublies } from '../../composants-avis/liste-avis-publies'
import { utiliserAvisPublies } from '../../hooks/utiliser-avis-publies'
import { utiliserLangue } from '../../hooks/utiliser-langue'

// Page des avis publies (jour 3 du catalogue) : a l'adresse /avis-publies, le responsable voit les
// commentaires qu'il a choisi d'afficher sur la page publique du QR code.
// - la page est dans l'adresse (/avis-publies?page=2) : elle survit a l'actualisation du navigateur,
//   et une adresse tapee a la main est verifiee (valeur invalide = page 1) ;
// - les deux roles de l'organisation voient la liste ; le Gestionnaire seulement les avis de ses
//   sites (le serveur applique ce perimetre) ;
// - l'administrateur DTS n'a pas d'organisation : il est renvoye a l'accueil ;
// - pour retirer un commentaire de la page publique, on ouvre la fiche de l'avis (clic sur la carte).
// La page n'appelle pas l'API : tout vient de utiliserAvisPublies.

const MODELE_ENTIER = /^\d+$/

const CLASSE_BOUTON =
  'inline-flex min-h-11 items-center rounded-md border border-bordure-champ bg-fond px-4 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'

// Lit la page dans l'adresse : un entier superieur ou egal a 1, sinon la premiere page.
function lirePage(parametres: URLSearchParams): number {
  const valeur = parametres.get('page') ?? ''
  if (MODELE_ENTIER.test(valeur) && Number(valeur) >= 1) {
    return Number(valeur)
  }
  return 1
}

export function PageAvisPublies() {
  const { t } = utiliserLangue()
  const [parametres, setParametres] = useSearchParams()
  const texteAdresse = parametres.toString()

  // Recalcule seulement quand l'adresse change.
  const page = useMemo(() => lirePage(new URLSearchParams(texteAdresse)), [texteAdresse])

  const { acces, reponse, chargementInitial, chargementEnCours, erreur, recharger } =
    utiliserAvisPublies(page)

  // La page 1 n'est pas ecrite dans l'adresse.
  const changerPage = useCallback(
    (nouvellePage: number) => {
      const adresse = new URLSearchParams()
      if (nouvellePage > 1) {
        adresse.set('page', String(nouvellePage))
      }
      setParametres(adresse)
    },
    [setParametres],
  )

  // L'administrateur DTS n'a pas d'organisation : rien a afficher ici.
  if (acces === 'aucun') {
    return <Navigate to="/" replace />
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header>
        <h1 className="font-titre text-2xl font-bold text-texte">{t('avisPublies.page.titre')}</h1>
        <p className="mt-1 text-texte-secondaire">{t('avisPublies.page.sousTitre')}</p>
      </header>

      <div>
        <button
          type="button"
          onClick={recharger}
          disabled={chargementEnCours}
          aria-busy={chargementEnCours}
          className={CLASSE_BOUTON}
        >
          {t('avisPublies.page.actualiser')}
        </button>
      </div>

      <ListeAvisPublies
        reponse={reponse}
        chargementInitial={chargementInitial}
        erreur={erreur}
        surReessayer={recharger}
        surChangerPage={changerPage}
      />
    </div>
  )
}