import { useId, useState } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import type { ActionsCategories, ActionSuppressionCategorie } from '../hooks/utiliser-categories'
import type { ErreurService } from '../services/api'
import type { ValeurContexteLangue } from '../traductions/contexte-langue'
import type { CategorieProduit } from '../types/catalogue'

// Liste des categories de l'ecran du catalogue (jour 3) : colonne de choix a gauche des produits.
// - La premiere ligne, "Tous les produits", enleve le filtre ; les autres lignes choisissent
//   une categorie (aria-current sur la ligne choisie) ;
// - chaque ligne montre le nom, le nombre de produits et "Cachee" si la categorie est cachee ;
// - le Responsable a trois boutons par ligne : modifier (ouvre le formulaire de la page), cacher ou
//   afficher, supprimer (confirmation du navigateur, comme pour les questionnaires) ;
// - le Gestionnaire lit seulement (aucun bouton, le serveur refuse ses ecritures de toute facon).
// Le serveur refuse la suppression d'une categorie qui contient encore des produits (409) : le
// message donne alors le nombre de produits a deplacer ou supprimer d'abord.
// Si la categorie supprimee etait la categorie choisie, on revient a "Tous les produits".
// Les erreurs affichees ici sont seulement celles des boutons de cette liste (cacher, afficher,
// supprimer) ; celles de la creation et de la modification sont dans le formulaire.
// Ce composant n'appelle pas l'API : les actions viennent de utiliserCategories.

type Proprietes = {
  categories: CategorieProduit[]
  // Identifiant de la categorie choisie ; null = tous les produits.
  categorieChoisie: string | null
  surChoisir: (id: string | null) => void
  peutModifier: boolean
  actions: ActionsCategories
  suppression: ActionSuppressionCategorie
  // Ouvre le formulaire pour creer une categorie (Responsable seulement).
  surCreer: () => void
  // Ouvre le formulaire pour modifier cette categorie (Responsable seulement).
  surModifier: (categorie: CategorieProduit) => void
}

type Traduire = ValeurContexteLangue['t']

const CLASSE_BOUTON =
  'min-h-11 rounded-md border border-bordure-champ bg-fond px-3 text-sm font-medium text-texte transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'
const CLASSE_BOUTON_DANGER =
  'min-h-11 rounded-md border border-erreur bg-fond px-3 text-sm font-medium text-erreur transition-colors hover:bg-surface-douce disabled:cursor-not-allowed disabled:opacity-60'

// "Aucun produit", "1 produit" ou "12 produits".
function texteNombreProduits(nombre: number, t: Traduire): string {
  if (nombre === 0) {
    return t('catalogue.categories.compteurAucun')
  }
  return nombre === 1
    ? t('catalogue.categories.compteurUn')
    : t('catalogue.categories.compteurPlusieurs', { nombre })
}

// Message d'echec d'un bouton de la liste. nombreProduits : donne par le serveur quand la
// suppression est refusee parce que la categorie n'est pas vide.
function texteErreur(erreur: ErreurService, nombreProduits: number | null, t: Traduire): string {
  if (erreur.statut === 0) {
    return t('commun.erreurReseau')
  }
  if (erreur.statut === 403) {
    return t('catalogue.categories.erreurDroits')
  }
  if (erreur.statut === 404) {
    return t('catalogue.categories.erreurIntrouvable')
  }
  if (erreur.code === 'CATEGORIE_NON_VIDE') {
    return nombreProduits === null
      ? t('catalogue.categories.erreurNonVide')
      : t('catalogue.categories.erreurNonVideNombre', { nombre: nombreProduits })
  }
  return t('catalogue.categories.erreur')
}

export function ListeCategories({
  categories,
  categorieChoisie,
  surChoisir,
  peutModifier,
  actions,
  suppression,
  surCreer,
  surModifier,
}: Proprietes) {
  const { t } = utiliserLangue()
  const idTitre = useId()
  // Dernier bouton de la liste utilise : sert a n'afficher que les erreurs de cette liste.
  const [derniereAction, setDerniereAction] = useState<'statut' | 'suppression' | null>(null)

  const occupe = actions.enCours || suppression.enCours
  const totalProduits = categories.reduce((somme, categorie) => somme + categorie.nombre_produits, 0)

  let erreur: ErreurService | null = null
  if (derniereAction === 'suppression') {
    erreur = suppression.erreur
  } else if (derniereAction === 'statut') {
    erreur = actions.erreur
  }
  const message =
    erreur === null
      ? null
      : texteErreur(erreur, derniereAction === 'suppression' ? suppression.nombreProduits : null, t)

  async function changerVisibilite(categorie: CategorieProduit): Promise<void> {
    setDerniereAction('statut')
    await actions.changerStatut(categorie.id, !categorie.actif)
  }

  async function supprimer(categorie: CategorieProduit): Promise<void> {
    if (!window.confirm(t('catalogue.categories.confirmerSuppression', { nom: categorie.nom }))) {
      return
    }
    setDerniereAction('suppression')
    const fait = await suppression.supprimer(categorie.id)
    if (fait && categorieChoisie === categorie.id) {
      surChoisir(null)
    }
  }

  return (
    <section aria-labelledby={idTitre} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={idTitre} className="m-0 text-lg font-semibold text-texte">
          {t('catalogue.categories.titre')}
        </h2>
        {peutModifier && (
          <button
            type="button"
            disabled={occupe}
            onClick={surCreer}
            className="min-h-11 rounded-md bg-principale px-4 text-sm font-semibold text-texte-sur-principale transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t('catalogue.categories.ajouter')}
          </button>
        )}
      </div>

      {message !== null && (
        <p role="alert" className="m-0 rounded-md border border-erreur bg-surface p-3 text-sm text-erreur">
          {message}
        </p>
      )}

      {categories.length === 0 ? (
        <p className="m-0 rounded-lg border border-bordure bg-surface p-4 text-sm text-texte-secondaire">
          {peutModifier
            ? t('catalogue.categories.videResponsable')
            : t('catalogue.categories.vide')}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          <li
            className={`rounded-lg border ${categorieChoisie === null ? 'border-principale bg-accent-fond' : 'border-bordure bg-surface'}`}
          >
            <button
              type="button"
              aria-current={categorieChoisie === null ? 'true' : undefined}
              onClick={() => surChoisir(null)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left"
            >
              <span className="text-sm font-semibold text-texte">
                {t('catalogue.categories.toutes')}
              </span>
              <span className="text-xs text-texte-secondaire">
                {texteNombreProduits(totalProduits, t)}
              </span>
            </button>
          </li>

          {categories.map((categorie) => {
            const choisie = categorieChoisie === categorie.id
            return (
              <li
                key={categorie.id}
                className={`rounded-lg border ${choisie ? 'border-principale bg-accent-fond' : 'border-bordure bg-surface'}`}
              >
                <button
                  type="button"
                  aria-current={choisie ? 'true' : undefined}
                  onClick={() => surChoisir(categorie.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${categorie.actif ? 'text-texte' : 'text-texte-discret'}`}
                    >
                      {categorie.nom}
                    </span>
                    {!categorie.actif && (
                      <span className="rounded-full border border-bordure px-2 py-0.5 text-xs text-texte-discret">
                        {t('catalogue.categories.cachee')}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-texte-secondaire">
                    {texteNombreProduits(categorie.nombre_produits, t)}
                  </span>
                </button>

                {peutModifier && (
                  <div className="flex flex-wrap gap-2 px-2 pb-2">
                    <button
                      type="button"
                      disabled={occupe}
                      onClick={() => surModifier(categorie)}
                      aria-label={t('catalogue.categories.modifierNom', { nom: categorie.nom })}
                      className={CLASSE_BOUTON}
                    >
                      {t('catalogue.categories.modifier')}
                    </button>
                    <button
                      type="button"
                      disabled={occupe}
                      onClick={() => void changerVisibilite(categorie)}
                      aria-label={
                        categorie.actif
                          ? t('catalogue.categories.cacherNom', { nom: categorie.nom })
                          : t('catalogue.categories.afficherNom', { nom: categorie.nom })
                      }
                      className={CLASSE_BOUTON}
                    >
                      {categorie.actif
                        ? t('catalogue.categories.cacher')
                        : t('catalogue.categories.afficher')}
                    </button>
                    <button
                      type="button"
                      disabled={occupe}
                      onClick={() => void supprimer(categorie)}
                      aria-label={t('catalogue.categories.supprimerNom', { nom: categorie.nom })}
                      className={CLASSE_BOUTON_DANGER}
                    >
                      {t('catalogue.categories.supprimer')}
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}