import { CODES_ERREUR_QR } from '../types/avis-public'
import type {
  CodeErreurQr,
  CorpsAvis,
  ErreurApi,
  QuestionnairePublic,
  ReponseCreationAvis,
} from '../types/avis-public'
import type {
  CorpsCommande,
  FiltresCatalogue,
  ProduitPublic,
  ReponseAvisPublics,
  ReponseCatalogue,
  ReponseCreationCommande,
  ReponseQrPublic,
} from '../types/commerce-public'

const BASE = '/api/v1/public/q'

// Erreur unique pour tous les appels : statut 0 = pas de reseau.
export class ErreurService extends Error {
  statut: number
  code: string
  details: ErreurApi['details']

  constructor(
    statut: number,
    code: string,
    message: string,
    details: ErreurApi['details'],
  ) {
    super(message)
    this.name = 'ErreurService'
    this.statut = statut
    this.code = code
    this.details = details
  }
}

// Vrai si le code d'erreur doit afficher une page d'erreur QR (E5).
export function estErreurQr(code: string): code is CodeErreurQr {
  return (CODES_ERREUR_QR as readonly string[]).includes(code)
}

async function appeler<T>(url: string, options?: RequestInit): Promise<T> {
  let reponse: Response
  try {
    reponse = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options?.headers },
      credentials: 'same-origin',
    })
  } catch {
    throw new ErreurService(0, 'HORS_CONNEXION', 'Connexion impossible.', null)
  }

  let corps: unknown = null
  try {
    corps = await reponse.json()
  } catch {
    // Reponse sans corps JSON : on garde null.
  }

  if (!reponse.ok) {
    const erreur = corps as Partial<ErreurApi> | null
    throw new ErreurService(
      reponse.status,
      erreur?.code ?? 'ERREUR_INCONNUE',
      erreur?.message ?? 'Une erreur est survenue.',
      erreur?.details ?? null,
    )
  }

  return corps as T
}

// GET /api/v1/public/q/{code} : le questionnaire (enregistre aussi un scan).
export function lireQuestionnaire(code: string): Promise<QuestionnairePublic> {
  return appeler<QuestionnairePublic>(`${BASE}/${encodeURIComponent(code)}`)
}

// POST /api/v1/public/q/{code}/avis : l'envoi d'un avis.
export function envoyerAvis(
  code: string,
  corps: CorpsAvis,
): Promise<ReponseCreationAvis> {
  return appeler<ReponseCreationAvis>(`${BASE}/${encodeURIComponent(code)}/avis`, {
    method: 'POST',
    body: JSON.stringify(corps),
  })
}

// GET /api/v1/public/q/{code} : meme appel que lireQuestionnaire, avec les modules proposes par le QR
// (avis, catalogue). "questionnaire" vaut null quand le QR propose seulement le catalogue.
export function lireQr(code: string): Promise<ReponseQrPublic> {
  return appeler<ReponseQrPublic>(`${BASE}/${encodeURIComponent(code)}`)
}

// GET /api/v1/public/q/{code}/catalogue : produits, categories, produits mis en avant et pagination.
// Une recherche vide ou une page absente ne sont pas envoyees : le serveur prend ses valeurs par defaut.
export function lireCatalogue(
  code: string,
  filtres: FiltresCatalogue = {},
): Promise<ReponseCatalogue> {
  const parametres = new URLSearchParams()
  const recherche = filtres.q?.trim()
  if (recherche) parametres.set('q', recherche)
  if (filtres.categorie_id) parametres.set('categorie_id', filtres.categorie_id)
  if (filtres.mise_en_avant) parametres.set('mise_en_avant', filtres.mise_en_avant)
  if (filtres.page !== undefined) parametres.set('page', String(filtres.page))
  if (filtres.limite !== undefined) parametres.set('limite', String(filtres.limite))
  const texte = parametres.toString()
  return appeler<ReponseCatalogue>(
    `${BASE}/${encodeURIComponent(code)}/catalogue${texte ? `?${texte}` : ''}`,
  )
}

// GET /api/v1/public/q/{code}/catalogue/produits/{id} : la fiche d'un produit (404 si introuvable).
// Le serveur enveloppe le produit dans { produit }.
export function lireProduit(
  code: string,
  produitId: string,
): Promise<{ produit: ProduitPublic }> {
  return appeler<{ produit: ProduitPublic }>(
    `${BASE}/${encodeURIComponent(code)}/catalogue/produits/${encodeURIComponent(produitId)}`,
  )
}

// POST /api/v1/public/q/{code}/commandes : l'envoi d'une commande.
// Le corps ne contient jamais de prix. Un renvoi avec la meme cle_unique ne cree pas de doublon.
export function envoyerCommande(
  code: string,
  corps: CorpsCommande,
): Promise<ReponseCreationCommande> {
  return appeler<ReponseCreationCommande>(`${BASE}/${encodeURIComponent(code)}/commandes`, {
    method: 'POST',
    body: JSON.stringify(corps),
  })
}

// GET /api/v1/public/q/{code}/avis-publics : note moyenne, nombre d'avis et commentaires publies.
export function lireAvisPublics(code: string): Promise<ReponseAvisPublics> {
  return appeler<ReponseAvisPublics>(`${BASE}/${encodeURIComponent(code)}/avis-publics`)
}

// GET /api/v1/public/q/{code}/catalogue/produits/{id}/avis : note, nombre d'avis et commentaires publies d'un produit.
// Meme forme que les avis du commerce ; la note de chaque commentaire est celle donnee a CE produit.
export function lireAvisProduit(code: string, produitId: string): Promise<ReponseAvisPublics> {
  return appeler<ReponseAvisPublics>(
    `${BASE}/${encodeURIComponent(code)}/catalogue/produits/${encodeURIComponent(produitId)}/avis`,
  )
}