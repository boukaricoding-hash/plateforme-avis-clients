import { useEffect, useState } from 'react'
import { lireCatalogue } from '../services/api-public'
import type { CategorieCatalogue, ProduitPublic } from '../types/commerce-public'

// Nombre de produits montres dans le slider d'une categorie (le reste est derriere « Voir tout »).
export const PRODUITS_PAR_RAYON = 10

// Un rayon = une categorie, ses premiers produits, et le nombre total de produits de la categorie.
export type Rayon = {
  categorie: CategorieCatalogue
  produits: ProduitPublic[]
  total: number
}

// Derniere lecture terminee, avec la liste des categories a laquelle elle correspond.
type Resultat = {
  cle: string
  code: string
  rayons: Rayon[]
}

export type ValeurRayons = {
  // Un rayon par categorie qui a au moins un produit, dans l'ordre des categories.
  rayons: Rayon[]
  // Vrai tant que les rayons de la liste de categories actuelle ne sont pas arrives.
  enChargement: boolean
}

// Identifie la liste de categories : si elle change, on relit les rayons.
function creerCle(categories: CategorieCatalogue[]): string {
  return categories.map((categorie) => categorie.id).join('|')
}

// Charge les premiers produits de chaque categorie, tous en meme temps, pour les sliders de la page catalogue.
// Elle utilise la lecture du catalogue qui existe deja (un appel par categorie, 10 produits au plus).
// "actif" = faux pendant une recherche, une categorie ou une rubrique choisie : on ne lit rien, et les rayons deja
// lus restent en memoire pour le retour a la page normale.
// Si un appel echoue, le rayon concerne est simplement absent : les autres s'affichent quand meme.
export function utiliserRayons(
  code: string,
  categories: CategorieCatalogue[],
  actif: boolean,
): ValeurRayons {
  const [resultat, setResultat] = useState<Resultat>({ cle: '', code, rayons: [] })
  const cleCourante = creerCle(categories)

  useEffect(() => {
    if (!actif || categories.length === 0) {
      return
    }
    let annule = false
    Promise.all(
      categories.map((categorie) =>
        lireCatalogue(code, {
          categorie_id: categorie.id,
          page: 1,
          limite: PRODUITS_PAR_RAYON,
        })
          .then((reponse): Rayon => ({
            categorie,
            produits: reponse.produits,
            total: reponse.pagination.total,
          }))
          .catch((): Rayon => ({ categorie, produits: [], total: 0 })),
      ),
    ).then((rayons) => {
      if (!annule) {
        setResultat({
          cle: cleCourante,
          code,
          rayons: rayons.filter((rayon) => rayon.produits.length > 0),
        })
      }
    })
    return () => {
      annule = true
    }
  }, [code, categories, cleCourante, actif])

  const aJour = resultat.code === code && resultat.cle === cleCourante
  return {
    rayons: resultat.code === code ? resultat.rayons : [],
    enChargement: categories.length > 0 && !aJour,
  }
}