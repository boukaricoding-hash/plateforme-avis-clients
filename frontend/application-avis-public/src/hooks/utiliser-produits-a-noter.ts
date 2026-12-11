import { useCallback, useEffect, useState } from 'react'
import type { DerniereCommande } from '../brouillon-hors-connexion/derniere-commande'
import { lireCatalogue, lireProduit } from '../services/api-public'
import type { ProduitPublic } from '../types/commerce-public'

// Nombre de produits du catalogue proposes apres les produits commandes.
const PRODUITS_PROPOSES = 12

// Attente apres la derniere touche avant de lancer la recherche (evite un appel par lettre).
const DELAI_RECHERCHE_MS = 300

// Meme limite que le serveur : au-dela, la recherche serait refusee.
const RECHERCHE_MAX = 100

// Un produit de la rangee. "commande" = vrai si le client l'a commande : lui seul peut etre note.
export type ProduitANoter = {
  produit: ProduitPublic
  commande: boolean
}

// - inactif : pas de commande recente, l'etape n'apparait pas ;
// - chargement : les produits commandes arrivent ;
// - indisponible : catalogue coupe, reseau absent ou produits retires, l'etape n'apparait pas ;
// - pret : l'etape peut s'afficher.
export type StatutProduitsANoter = 'inactif' | 'chargement' | 'indisponible' | 'pret'

export type ValeurProduitsANoter = {
  statut: StatutProduitsANoter
  // Produits commandes d'abord, puis les autres produits du catalogue.
  produits: ProduitANoter[]
  // Texte de la barre de recherche, tel que tape par le client.
  texteRecherche: string
  // Vrai tant que le resultat de la recherche en cours n'est pas arrive.
  enRecherche: boolean
  changerRecherche: (texte: string) => void
}

// Ce qui est lu une fois, avec la cle de l'appel auquel cela correspond.
type Lecture = {
  cle: string
  produits: ProduitPublic[]
}

// Minuscules et sans accents : "Cafe" trouve "Café".
function simplifier(texte: string): string {
  return texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

// Identifie la lecture des produits commandes : si la commande change, on relit.
function creerCleCommandes(code: string, commande: DerniereCommande): string {
  return `${code}|${commande.produits.map((produit) => produit.produit_id).join(',')}`
}

// Prepare l'etape "Que souhaitez-vous noter ?" : les produits de la derniere commande en premier,
// puis les autres produits du catalogue, avec une petite recherche.
// Sans commande (commande = null), rien n'est lu et l'etape reste inactive.
// Si un produit commande n'existe plus, il est simplement absent ; si aucun ne peut etre lu, l'etape est indisponible.
export function utiliserProduitsANoter(
  code: string,
  commande: DerniereCommande | null,
): ValeurProduitsANoter {
  const [texte, setTexte] = useState('')
  const [recherche, setRecherche] = useState('')
  const [commandes, setCommandes] = useState<Lecture | null>(null)
  const [catalogue, setCatalogue] = useState<Lecture | null>(null)

  const actif = commande !== null
  const cleCommandes = commande === null ? '' : creerCleCommandes(code, commande)
  const cleCatalogue = `${code}|${recherche}`

  // Lecture des produits commandes (nom, image, note moyenne), tous en meme temps.
  useEffect(() => {
    if (commande === null) {
      return undefined
    }
    const cle = creerCleCommandes(code, commande)
    let annule = false
    Promise.allSettled(commande.produits.map((p) => lireProduit(code, p.produit_id))).then(
      (resultats) => {
        if (annule) {
          return
        }
        const produits: ProduitPublic[] = []
        for (const resultat of resultats) {
          if (resultat.status === 'fulfilled') {
            produits.push(resultat.value.produit)
          }
        }
        setCommandes({ cle, produits })
      },
    )
    return () => {
      annule = true
    }
  }, [code, commande])

  // La recherche part 300 ms apres la derniere touche.
  useEffect(() => {
    const minuteur = setTimeout(() => {
      setRecherche(texte.trim())
    }, DELAI_RECHERCHE_MS)
    return () => {
      clearTimeout(minuteur)
    }
  }, [texte])

  // Lecture des autres produits du catalogue, a chaque changement de recherche.
  useEffect(() => {
    if (!actif) {
      return undefined
    }
    const cle = `${code}|${recherche}`
    let annule = false
    lireCatalogue(code, { q: recherche, page: 1, limite: PRODUITS_PROPOSES })
      .then((reponse) => {
        if (!annule) {
          setCatalogue({ cle, produits: reponse.produits })
        }
      })
      .catch(() => {
        if (!annule) {
          // Les produits commandes restent proposes meme si la recherche echoue.
          setCatalogue({ cle, produits: [] })
        }
      })
    return () => {
      annule = true
    }
  }, [code, recherche, actif])

  const changerRecherche = useCallback((nouveau: string) => {
    setTexte(nouveau.slice(0, RECHERCHE_MAX))
  }, [])

  let statut: StatutProduitsANoter
  if (!actif) {
    statut = 'inactif'
  } else if (commandes === null || commandes.cle !== cleCommandes) {
    statut = 'chargement'
  } else if (commandes.produits.length === 0) {
    statut = 'indisponible'
  } else {
    statut = 'pret'
  }

  const produits: ProduitANoter[] = []
  if (statut === 'pret' && commandes !== null) {
    const recherchee = simplifier(recherche)
    for (const produit of commandes.produits) {
      if (recherchee === '' || simplifier(produit.nom).includes(recherchee)) {
        produits.push({ produit, commande: true })
      }
    }
    if (catalogue !== null && catalogue.cle === cleCatalogue) {
      const dejaCommandes = new Set(commandes.produits.map((produit) => produit.id))
      for (const produit of catalogue.produits) {
        if (!dejaCommandes.has(produit.id)) {
          produits.push({ produit, commande: false })
        }
      }
    }
  }

  const enRecherche =
    texte.trim() !== recherche || catalogue === null || catalogue.cle !== cleCatalogue

  return { statut, produits, texteRecherche: texte, enRecherche, changerRecherche }
}