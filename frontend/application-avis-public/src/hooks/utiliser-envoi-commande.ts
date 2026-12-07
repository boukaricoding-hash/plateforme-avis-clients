import { useCallback, useEffect, useRef, useState } from 'react'
import type { PanierStocke } from '../brouillon-hors-connexion/panier'
import { ErreurService, envoyerCommande } from '../services/api-public'
import type { CorpsCommande, ReponseCreationCommande } from '../types/commerce-public'
import type { ValeurPanier } from './utiliser-panier'

// Delai entre deux essais d'envoi automatiques quand le reseau est coupe.
const DELAI_RENVOI_MS = 10000

// Message a montrer sous le bouton Envoyer :
// - hors_connexion : le reseau est coupe, la commande repart toute seule avec la meme cle unique ;
// - echec : le serveur refuse certains produits, le client doit modifier son panier.
export type MessageEnvoiCommande = 'hors_connexion' | 'echec' | null

type OptionsEnvoiCommande = {
  // Appele une seule fois, quand le serveur a confirme la commande (numero, total).
  // Le panier est deja vide a ce moment : c'est la page qui garde la reponse, par exemple en changeant d'ecran.
  quandConfirmee: (reponse: ReponseCreationCommande) => void
}

export type ValeurEnvoiCommande = {
  envoiEnCours: boolean
  message: MessageEnvoiCommande
  // Produits que le serveur a refuses (retires du catalogue ou en rupture) : a surligner dans le panier.
  produitsRefuses: string[]
  // Panne passagere ou QR ferme : la page affiche l'ecran d'erreur, avec Reessayer.
  erreurEnvoi: ErreurService | null
  // Touche Envoyer : fige le panier, puis envoie.
  envoyer: () => void
  // Bouton Reessayer de l'ecran d'erreur.
  reessayer: () => void
}

// Corps du POST : seulement les produits et les quantites, jamais le prix.
// Le nom et la remarque ne partent que s'ils sont remplis.
function construireCorps(panier: PanierStocke): CorpsCommande {
  const corps: CorpsCommande = {
    cle_unique: panier.cle_unique,
    lignes: panier.lignes.map((ligne) => ({
      produit_id: ligne.produit_id,
      quantite: ligne.quantite,
    })),
  }

  const nom = panier.client_nom.trim()
  if (nom !== '') {
    corps.client_nom = nom
  }
  const remarque = panier.remarque.trim()
  if (remarque !== '') {
    corps.remarque = remarque
  }

  return corps
}

// Le serveur nomme chaque ligne refusee "lignes.<position>.produit_id" : on retrouve le produit envoye a cette position.
function trouverProduitsRefuses(envoye: PanierStocke, erreur: ErreurService): string[] {
  const refuses: string[] = []
  for (const detail of erreur.details ?? []) {
    const lecture = /^lignes\.(\d+)\.produit_id$/.exec(detail.champ)
    if (lecture === null) {
      continue
    }
    const ligne = envoye.lignes[Number(lecture[1])]
    if (ligne !== undefined && !refuses.includes(ligne.produit_id)) {
      refuses.push(ligne.produit_id)
    }
  }
  return refuses
}

// Envoi de la commande d'un QR code, avec reprise automatique si le reseau coupe.
// Tant que "envoi_en_attente" est vrai dans le panier, la commande repart des que le reseau revient,
// puis toutes les 10 secondes, avec toujours la meme cle unique : le serveur ne cree qu'une commande.
export function utiliserEnvoiCommande(
  code: string,
  valeurPanier: ValeurPanier,
  options: OptionsEnvoiCommande,
): ValeurEnvoiCommande {
  const { panier, marquerEnvoiEnAttente, vider } = valeurPanier

  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [message, setMessage] = useState<MessageEnvoiCommande>(null)
  const [produitsRefuses, setProduitsRefuses] = useState<string[]>([])
  const [erreurEnvoi, setErreurEnvoi] = useState<ErreurService | null>(null)

  // Empeche deux envois en meme temps (double clic, renvoi automatique).
  const envoiRef = useRef(false)
  const panierRef = useRef(panier)
  const quandConfirmeeRef = useRef(options.quandConfirmee)
  useEffect(() => {
    panierRef.current = panier
    quandConfirmeeRef.current = options.quandConfirmee
  }, [panier, options.quandConfirmee])

  const lancerEnvoi = useCallback(async () => {
    if (envoiRef.current) {
      return
    }
    const aEnvoyer = panierRef.current
    if (aEnvoyer.lignes.length === 0) {
      // Rien a envoyer : on libere le panier au lieu de boucler.
      marquerEnvoiEnAttente(false)
      return
    }
    envoiRef.current = true
    setEnvoiEnCours(true)
    try {
      const reponse = await envoyerCommande(code, construireCorps(aEnvoyer))
      setMessage(null)
      setProduitsRefuses([])
      vider()
      quandConfirmeeRef.current(reponse)
    } catch (erreurBrute) {
      const erreur =
        erreurBrute instanceof ErreurService
          ? erreurBrute
          : new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)

      if (erreur.code === 'HORS_CONNEXION') {
        // Le panier reste en attente : renvoi automatique avec la meme cle.
        setMessage('hors_connexion')
      } else if (erreur.code === 'COMMANDE_INVALIDE') {
        // Produit retire ou en rupture : rien n'a ete cree, le client peut corriger son panier.
        setMessage('echec')
        setProduitsRefuses(trouverProduitsRefuses(aEnvoyer, erreur))
        marquerEnvoiEnAttente(false)
      } else if (
        erreur.code === 'TROP_DE_REQUETES' ||
        erreur.code === 'ERREUR_INCONNUE' ||
        erreur.statut >= 500
      ) {
        // Panne passagere : ecran d'erreur avec Reessayer, panier garde et toujours en attente.
        setErreurEnvoi(erreur)
      } else {
        // QR desactive, catalogue ferme, organisation suspendue... : on arrete le renvoi, le panier est garde.
        marquerEnvoiEnAttente(false)
        setErreurEnvoi(erreur)
      }
    } finally {
      envoiRef.current = false
      setEnvoiEnCours(false)
    }
  }, [code, marquerEnvoiEnAttente, vider])

  // A l'ouverture de la page : un envoi qui etait en attente (page rechargee) repart tout de suite.
  useEffect(() => {
    if (panierRef.current.envoi_en_attente) {
      void lancerEnvoi()
    }
  }, [lancerEnvoi])

  // Envoi en attente : renvoi des que le reseau revient, puis toutes les 10 secondes tant qu'il est coupe.
  const enAttente = panier.envoi_en_attente
  useEffect(() => {
    if (!enAttente || erreurEnvoi !== null) {
      return undefined
    }
    const essayer = () => {
      void lancerEnvoi()
    }
    window.addEventListener('online', essayer)
    const minuteur =
      message === 'hors_connexion' ? window.setInterval(essayer, DELAI_RENVOI_MS) : undefined
    return () => {
      window.removeEventListener('online', essayer)
      if (minuteur !== undefined) {
        window.clearInterval(minuteur)
      }
    }
  }, [enAttente, erreurEnvoi, message, lancerEnvoi])

  const envoyer = useCallback(() => {
    setMessage(null)
    setProduitsRefuses([])
    // Fige le panier (la cle unique ne change plus), puis envoie.
    marquerEnvoiEnAttente(true)
    void lancerEnvoi()
  }, [lancerEnvoi, marquerEnvoiEnAttente])

  const reessayer = useCallback(() => {
    setErreurEnvoi(null)
    setMessage(null)
    marquerEnvoiEnAttente(true)
    void lancerEnvoi()
  }, [lancerEnvoi, marquerEnvoiEnAttente])

  return { envoiEnCours, message, produitsRefuses, erreurEnvoi, envoyer, reessayer }
}