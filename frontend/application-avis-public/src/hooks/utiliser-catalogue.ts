import { useCallback, useEffect, useState } from 'react'
import { ErreurService, lireCatalogue } from '../services/api-public'
import type { ReponseCatalogue } from '../types/commerce-public'

// Nombre de produits par page : assez pour remplir un ecran de telephone, sans alourdir la reponse en 4G.
export const PRODUITS_PAR_PAGE = 12

// Attente apres la derniere touche avant de lancer la recherche (evite un appel par lettre).
const DELAI_RECHERCHE_MS = 300

// Meme limite que le serveur : au-dela, la recherche serait refusee.
const RECHERCHE_MAX = 100

// Ce que le client a choisi : un seul etat, pour qu'une recherche ou une categorie revienne toujours a la page 1.
type Entree = {
  code: string
  // Ce que le client a tape (change a chaque touche).
  texte: string
  // La recherche envoyee au serveur (apres le delai).
  q: string
  categorieId: string | null
  page: number
}

// Derniere reponse recue, avec l'appel auquel elle correspond.
type Resultat = {
  cle: string
  code: string
  donnees: ReponseCatalogue | null
  erreur: ErreurService | null
}

function creerEntree(code: string): Entree {
  return { code, texte: '', q: '', categorieId: null, page: 1 }
}

// Identifie un appel : si la cle de la derniere reponse n'est pas celle d'aujourd'hui, un chargement est en cours.
function creerCle(
  code: string,
  q: string,
  categorieId: string | null,
  page: number,
  tentative: number,
): string {
  return [code, q, categorieId ?? '', page, tentative].join('|')
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

export type ValeurCatalogue = {
  // Derniere reponse du serveur. Elle reste affichee pendant qu'une nouvelle page se charge
  // (pas d'ecran vide a chaque lettre). null tant que le premier chargement n'est pas termine.
  donnees: ReponseCatalogue | null
  // Vrai tant que la reponse correspondant aux choix du client n'est pas arrivee.
  enChargement: boolean
  // Erreur du dernier appel (pas de reseau, catalogue inactif, QR inconnu...). null sinon.
  erreur: ErreurService | null
  // Texte de la barre de recherche, tel que tape par le client.
  texteRecherche: string
  categorieId: string | null
  page: number
  // Vrai quand une recherche ou une categorie est choisie (pour l'ecran sans resultat).
  filtreActif: boolean
  changerRecherche: (texte: string) => void
  // Vide la barre de recherche tout de suite, sans attendre le delai.
  effacerRecherche: () => void
  // null = toutes les categories.
  choisirCategorie: (id: string | null) => void
  allerA: (page: number) => void
  // Relance l'appel (bouton "Reessayer").
  recharger: () => void
}

// Lit le catalogue d'un QR code : recherche, categorie et pages.
// Chaque changement de recherche ou de categorie revient a la page 1.
export function utiliserCatalogue(code: string): ValeurCatalogue {
  const [entree, setEntree] = useState<Entree>(() => creerEntree(code))
  const [resultat, setResultat] = useState<Resultat>({
    cle: '',
    code,
    donnees: null,
    erreur: null,
  })
  const [tentative, setTentative] = useState(0)

  // Le code a change (autre QR code) : on repart de zero.
  if (entree.code !== code) {
    setEntree(creerEntree(code))
  }

  // La recherche part 300 ms apres la derniere touche.
  useEffect(() => {
    const minuteur = setTimeout(() => {
      setEntree((avant) => {
        const q = avant.texte.trim()
        return q === avant.q ? avant : { ...avant, q, page: 1 }
      })
    }, DELAI_RECHERCHE_MS)
    return () => {
      clearTimeout(minuteur)
    }
  }, [entree.texte])

  // Lecture du catalogue a chaque changement de recherche, de categorie ou de page.
  useEffect(() => {
    const cle = creerCle(code, entree.q, entree.categorieId, entree.page, tentative)
    let annule = false
    lireCatalogue(code, {
      q: entree.q,
      categorie_id: entree.categorieId ?? undefined,
      page: entree.page,
      limite: PRODUITS_PAR_PAGE,
    })
      .then((reponse) => {
        if (annule) {
          return
        }
        const { page, pages } = reponse.pagination
        if (pages > 0 && page > pages) {
          // Le catalogue a diminue depuis la page precedente : on revient a la derniere page existante.
          setEntree((avant) =>
            avant.code === code && avant.page === page ? { ...avant, page: pages } : avant,
          )
          return
        }
        setResultat({ cle, code, donnees: reponse, erreur: null })
      })
      .catch((erreur: unknown) => {
        if (!annule) {
          setResultat((avant) => ({
            cle,
            code,
            // On garde les produits deja affiches s'ils viennent du meme QR code.
            donnees: avant.code === code ? avant.donnees : null,
            erreur: versErreurService(erreur),
          }))
        }
      })
    return () => {
      annule = true
    }
  }, [code, entree.q, entree.categorieId, entree.page, tentative])

  const changerRecherche = useCallback((texte: string) => {
    setEntree((avant) => ({ ...avant, texte: texte.slice(0, RECHERCHE_MAX) }))
  }, [])

  const effacerRecherche = useCallback(() => {
    setEntree((avant) => ({ ...avant, texte: '', q: '', page: 1 }))
  }, [])

  const choisirCategorie = useCallback((id: string | null) => {
    setEntree((avant) => (avant.categorieId === id ? avant : { ...avant, categorieId: id, page: 1 }))
  }, [])

  const allerA = useCallback((page: number) => {
    setEntree((avant) => ({ ...avant, page: Math.max(1, Math.floor(page)) }))
  }, [])

  const recharger = useCallback(() => {
    setTentative((n) => n + 1)
  }, [])

  const cleCourante = creerCle(code, entree.q, entree.categorieId, entree.page, tentative)
  const aJour = resultat.code === code && resultat.cle === cleCourante

  return {
    donnees: resultat.code === code ? resultat.donnees : null,
    enChargement: !aJour,
    erreur: aJour ? resultat.erreur : null,
    texteRecherche: entree.texte,
    categorieId: entree.categorieId,
    page: entree.page,
    filtreActif: entree.q !== '' || entree.categorieId !== null,
    changerRecherche,
    effacerRecherche,
    choisirCategorie,
    allerA,
    recharger,
  }
}