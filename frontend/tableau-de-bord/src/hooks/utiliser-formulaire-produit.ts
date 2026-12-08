import { useCallback, useState } from 'react'
import { ErreurService } from '../services/api'
import {
  creerProduit,
  envoyerImageProduit,
  modifierProduit,
  ordonnerImagesProduit,
  retirerImageProduit,
} from '../services/catalogue'
import {
  DESCRIPTION_PRODUIT_MAX,
  IMAGES_MAX_PAR_PRODUIT,
  NOM_PRODUIT_MAX,
  PRIX_MAX,
  PRIX_MIN,
  TAILLE_MAX_IMAGE_PRODUIT,
  TYPES_IMAGE_PRODUIT_ACCEPTES,
  type CorpsCreationProduit,
  type CorpsModificationProduit,
  type ImageProduit,
  type MiseEnAvant,
  type Produit,
} from '../types/catalogue'
import type { EtatAction } from './utiliser-sites-points'
import { utiliserUtilisateur } from './utiliser-utilisateur'

// Toute la logique du formulaire d'un produit (ecran du catalogue, jour 3), au meme endroit :
// - ce que la personne tape (nom, prix, categorie, description, actif, en rupture, rubrique de
//   mise en avant : null = aucune) et sa
//   verification avant l'envoi (le serveur refait toujours la verification) ;
// - l'enregistrement : creation, ou modification (seuls les champs changes partent) ;
// - les images du produit : envoyer, monter, descendre, retirer. Chaque action part tout de suite.
// Une image ne peut etre envoyee que pour un produit qui existe deja : tant que le produit n'est
// pas enregistre, images.disponible est false et la page invite a l'enregistrer d'abord.
// Apres la creation, le formulaire reste ouvert sur le produit cree : on peut ajouter ses photos.
// Ce hook ne ferme rien et ne recharge pas la liste : la page appelle recharger() de
// utiliserProduits apres un enregistrement et a la fermeture (les images ont pu changer).
// Les messages d'erreur sont des codes : le composant choisit le texte (francais ou anglais).
// La page met key={produit?.id ?? 'nouveau'} pour repartir de zero quand on change de produit.
// Le Responsable seul ecrit : le serveur refuse les autres (403) et la page cache le formulaire.
// Une session expiree (401) renvoie a la page de connexion.

// Raison d'un champ refuse. null = le champ est bon (ou pas encore verifie).
export type ErreursFormulaireProduit = {
  nom: 'obligatoire' | 'trop_long' | null
  categorie: 'obligatoire' | null
  // obligatoire : vide ; invalide : pas un nombre entier ; minimum : moins de 1 ;
  // maximum : trop grand.
  prix: 'obligatoire' | 'invalide' | 'minimum' | 'maximum' | null
  description: 'trop_longue' | null
}

// Raison d'un echec sur les images : les textes d'erreur de la section des images.
// format : type de fichier refuse ; taille : plus de 5 Mo ; limite : trop d'images ;
// envoi, ordre, retrait : echec de l'action (reseau ou serveur).
export type ErreurImage = 'format' | 'taille' | 'limite' | 'envoi' | 'ordre' | 'retrait'

export type ActionImage = 'envoi' | 'ordre' | 'retrait'

export type ValeursFormulaireProduit = {
  nom: string
  // Texte tape : "1500" ou "1 500". Le nombre verifie est dans prixNombre.
  prix: string
  description: string
  // Identifiant de la categorie choisie ; vide tant qu'aucune n'est choisie.
  categorieId: string
  actif: boolean
  enRupture: boolean
  // Rubrique de mise en avant choisie ; null = produit non mis en avant.
  miseEnAvant: MiseEnAvant | null
}

export type ChangementsFormulaireProduit = {
  nom: (valeur: string) => void
  prix: (valeur: string) => void
  description: (valeur: string) => void
  categorieId: (valeur: string) => void
  actif: (valeur: boolean) => void
  enRupture: (valeur: boolean) => void
  miseEnAvant: (valeur: MiseEnAvant | null) => void
}

export type EtatEnregistrementProduit = EtatAction & {
  // Verifie les champs puis cree ou modifie le produit. Renvoie le produit enregistre,
  // ou null si rien n'est parti (champ refuse, rien a enregistrer) ou si le serveur a refuse.
  enregistrer: () => Promise<Produit | null>
}

export type EtatImagesProduit = {
  // false tant que le produit n'est pas enregistre : aucune image ne peut etre envoyee.
  disponible: boolean
  // Images du produit, dans l'ordre choisi (la premiere est la photo principale).
  liste: ImageProduit[]
  // Action en cours (les boutons se bloquent) ; null = rien en cours.
  enCours: ActionImage | null
  // Derniere action reussie ; null des qu'une nouvelle action commence.
  succes: ActionImage | null
  erreur: ErreurImage | null
  // Envoie les fichiers un par un, dans l'ordre. S'arrete a la premiere erreur ; les images
  // deja envoyees restent. Format et taille sont verifies avant l'envoi. Renvoie le nombre envoye.
  ajouter: (fichiers: File[]) => Promise<number>
  // Echange l'image avec sa voisine. Sans effet pour la premiere (monter) ou la derniere
  // (descendre). Renvoie true si l'ordre a change.
  deplacer: (imageId: string, sens: 'monter' | 'descendre') => Promise<boolean>
  // Renvoie true si l'image a ete retiree.
  retirer: (imageId: string) => Promise<boolean>
}

export type ResultatFormulaireProduit = {
  // Vrai tant que le produit n'a pas ete enregistre.
  creation: boolean
  // Le produit tel qu'il est enregistre sur le serveur ; null tant qu'il n'existe pas.
  produit: Produit | null
  valeurs: ValeursFormulaireProduit
  changer: ChangementsFormulaireProduit
  // Prix verifie, en FCFA ; null s'il est vide ou refuse (utile pour l'apercu).
  prixNombre: number | null
  // Raisons des champs refuses, visibles seulement apres un premier essai d'enregistrement.
  erreurs: ErreursFormulaireProduit
  // Vrai s'il y a quelque chose a enregistrer (toujours vrai en creation).
  modifie: boolean
  enregistrement: EtatEnregistrementProduit
  images: EtatImagesProduit
}

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

// Texte d'erreur a afficher pour un echec d'envoi d'image, d'apres le code du backend.
function erreurEnvoiImage(erreur: ErreurService): ErreurImage {
  if (erreur.code === 'IMAGE_TROP_VOLUMINEUSE') {
    return 'taille'
  }
  if (erreur.code === 'IMAGE_FORMAT_INVALIDE' || erreur.code === 'IMAGE_INVALIDE') {
    return 'format'
  }
  if (erreur.code === 'IMAGES_LIMITE_ATTEINTE') {
    return 'limite'
  }
  return 'envoi'
}

// Le prix est un nombre entier de FCFA. Les espaces (milliers) sont ignores : "1 500" vaut 1500.
function analyserPrix(texte: string): {
  prix: number | null
  erreur: ErreursFormulaireProduit['prix']
} {
  const propre = texte.replace(/\s/g, '')
  if (propre === '') {
    return { prix: null, erreur: 'obligatoire' }
  }
  if (!/^\d+$/.test(propre)) {
    return { prix: null, erreur: 'invalide' }
  }
  const prix = Number(propre)
  if (prix < PRIX_MIN) {
    return { prix: null, erreur: 'minimum' }
  }
  if (prix > PRIX_MAX) {
    return { prix: null, erreur: 'maximum' }
  }
  return { prix, erreur: null }
}

// Etat commun d'une action (en cours, succes, erreur) et son execution.
// Une session expiree (401) deconnecte l'utilisateur ; l'action renvoie alors null.
function utiliserAction(seDeconnecter: () => Promise<void>) {
  const [enCours, setEnCours] = useState(false)
  const [succes, setSucces] = useState(false)
  const [erreur, setErreur] = useState<ErreurService | null>(null)

  const executer = useCallback(
    async <T>(appel: () => Promise<T>): Promise<T | null> => {
      setSucces(false)
      setErreur(null)
      setEnCours(true)
      try {
        const resultat = await appel()
        setSucces(true)
        return resultat
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          void seDeconnecter()
          return null
        }
        setErreur(erreurService)
        return null
      } finally {
        setEnCours(false)
      }
    },
    [seDeconnecter],
  )

  return { enCours, succes, erreur, executer }
}

// produit : le produit a modifier, ou null pour en creer un.
// categorieInitialeId : categorie proposee a la creation (celle que la page affiche), ou null.
export function utiliserFormulaireProduit(
  produit: Produit | null,
  categorieInitialeId: string | null,
): ResultatFormulaireProduit {
  const { seDeconnecter } = utiliserUtilisateur()

  // Le produit tel que le serveur le connait : celui de depart, puis celui qu'il a renvoye
  // apres chaque enregistrement.
  const [enregistre, setEnregistre] = useState<Produit | null>(produit)
  const base = enregistre

  // Ce que la personne tape : on part du produit a modifier (ou de champs vides).
  const [nom, setNom] = useState(produit?.nom ?? '')
  const [prix, setPrix] = useState(produit === null ? '' : String(produit.prix))
  const [description, setDescription] = useState(produit?.description ?? '')
  const [categorieId, setCategorieId] = useState(produit?.categorie_id ?? categorieInitialeId ?? '')
  const [actif, setActif] = useState(produit?.actif ?? true)
  const [enRupture, setEnRupture] = useState(produit?.en_rupture ?? false)
  const [miseEnAvant, setMiseEnAvant] = useState<MiseEnAvant | null>(produit?.mise_en_avant ?? null)
  // Les messages d'erreur apparaissent apres le premier essai d'enregistrement.
  const [tentative, setTentative] = useState(false)

  const [images, setImages] = useState<ImageProduit[]>(produit?.images ?? [])
  const [imagesEnCours, setImagesEnCours] = useState<ActionImage | null>(null)
  const [imagesSucces, setImagesSucces] = useState<ActionImage | null>(null)
  const [imagesErreur, setImagesErreur] = useState<ErreurImage | null>(null)

  const action = utiliserAction(seDeconnecter)

  // --- Verification des champs -------------------------------------------------------------

  const nomPropre = nom.trim()
  const descriptionPropre = description.trim()
  const { prix: prixNombre, erreur: erreurPrix } = analyserPrix(prix)

  const erreursBrutes: ErreursFormulaireProduit = {
    nom: nomPropre === '' ? 'obligatoire' : nomPropre.length > NOM_PRODUIT_MAX ? 'trop_long' : null,
    categorie: categorieId === '' ? 'obligatoire' : null,
    prix: erreurPrix,
    description: descriptionPropre.length > DESCRIPTION_PRODUIT_MAX ? 'trop_longue' : null,
  }
  const aDesErreurs = Object.values(erreursBrutes).some((erreur) => erreur !== null)
  const erreurs: ErreursFormulaireProduit = tentative
    ? erreursBrutes
    : { nom: null, categorie: null, prix: null, description: null }

  const modifie =
    base === null ||
    nomPropre !== base.nom ||
    categorieId !== base.categorie_id ||
    descriptionPropre !== (base.description ?? '') ||
    prixNombre !== base.prix ||
    actif !== base.actif ||
    enRupture !== base.en_rupture ||
    miseEnAvant !== base.mise_en_avant

  // --- Enregistrement ---------------------------------------------------------------------------

  const { executer } = action

  const enregistrer = useCallback(async (): Promise<Produit | null> => {
    setTentative(true)
    if (aDesErreurs || prixNombre === null || !modifie) {
      return null
    }

    let enregistreMaintenant: Produit | null
    if (base === null) {
      // Creation : la description part seulement si elle est remplie.
      const corps: CorpsCreationProduit = {
        categorie_id: categorieId,
        nom: nomPropre,
        prix: prixNombre,
        actif,
        en_rupture: enRupture,
      }
      // La rubrique part seulement si une est choisie.
      if (miseEnAvant !== null) {
        corps.mise_en_avant = miseEnAvant
      }
      if (descriptionPropre !== '') {
        corps.description = descriptionPropre
      }
      enregistreMaintenant = await executer(() => creerProduit(corps))
    } else {
      // Modification : seuls les champs changes partent ; une description vide l'efface (null).
      const corps: CorpsModificationProduit = {}
      if (nomPropre !== base.nom) {
        corps.nom = nomPropre
      }
      if (categorieId !== base.categorie_id) {
        corps.categorie_id = categorieId
      }
      if (descriptionPropre !== (base.description ?? '')) {
        corps.description = descriptionPropre === '' ? null : descriptionPropre
      }
      if (prixNombre !== base.prix) {
        corps.prix = prixNombre
      }
      if (actif !== base.actif) {
        corps.actif = actif
      }
      if (enRupture !== base.en_rupture) {
        corps.en_rupture = enRupture
      }
      // null retire la mise en avant.
      if (miseEnAvant !== base.mise_en_avant) {
        corps.mise_en_avant = miseEnAvant
      }
      enregistreMaintenant = await executer(() => modifierProduit(base.id, corps))
    }

    if (enregistreMaintenant === null) {
      return null
    }
    // Les champs repartent de ce que le serveur a enregistre (textes nettoyes, par exemple).
    setEnregistre(enregistreMaintenant)
    setNom(enregistreMaintenant.nom)
    setPrix(String(enregistreMaintenant.prix))
    setDescription(enregistreMaintenant.description ?? '')
    setCategorieId(enregistreMaintenant.categorie_id)
    setActif(enregistreMaintenant.actif)
    setEnRupture(enregistreMaintenant.en_rupture)
    setMiseEnAvant(enregistreMaintenant.mise_en_avant)
    setImages(enregistreMaintenant.images)
    return enregistreMaintenant
  }, [
    aDesErreurs,
    prixNombre,
    modifie,
    base,
    categorieId,
    nomPropre,
    descriptionPropre,
    actif,
    enRupture,
    miseEnAvant,
    executer,
  ])

  // --- Images -----------------------------------------------------------------------------

  const idProduit = base === null ? null : base.id

  const ajouter = useCallback(
    async (fichiers: File[]): Promise<number> => {
      if (idProduit === null || fichiers.length === 0) {
        return 0
      }
      setImagesSucces(null)
      setImagesErreur(null)
      setImagesEnCours('envoi')

      let envoyees = 0
      let compte = images.length
      let echec: ErreurImage | null = null
      try {
        for (const fichier of fichiers) {
          // Verification avant l'envoi, pour prevenir tout de suite. Un type inconnu du navigateur
          // (texte vide) part quand meme : le serveur lit le vrai contenu du fichier et decide.
          if (compte >= IMAGES_MAX_PAR_PRODUIT) {
            echec = 'limite'
            break
          }
          if (fichier.type !== '' && !TYPES_IMAGE_PRODUIT_ACCEPTES.includes(fichier.type)) {
            echec = 'format'
            break
          }
          if (fichier.size > TAILLE_MAX_IMAGE_PRODUIT) {
            echec = 'taille'
            break
          }
          try {
            const image = await envoyerImageProduit(idProduit, fichier)
            setImages((avant) => [...avant, image])
            compte += 1
            envoyees += 1
          } catch (e) {
            const erreurService = versErreurService(e)
            if (erreurService.statut === 401) {
              void seDeconnecter()
              return envoyees
            }
            echec = erreurEnvoiImage(erreurService)
            break
          }
        }
        if (echec !== null) {
          setImagesErreur(echec)
        } else if (envoyees > 0) {
          setImagesSucces('envoi')
        }
        return envoyees
      } finally {
        setImagesEnCours(null)
      }
    },
    [idProduit, images.length, seDeconnecter],
  )

  const deplacer = useCallback(
    async (imageId: string, sens: 'monter' | 'descendre'): Promise<boolean> => {
      const position = images.findIndex((image) => image.id === imageId)
      const cible = sens === 'monter' ? position - 1 : position + 1
      if (idProduit === null || position < 0 || cible < 0 || cible >= images.length) {
        return false
      }
      // Le serveur veut TOUTES les images, dans le nouvel ordre.
      const identifiants = images.map((image) => image.id)
      ;[identifiants[position], identifiants[cible]] = [identifiants[cible], identifiants[position]]

      setImagesSucces(null)
      setImagesErreur(null)
      setImagesEnCours('ordre')
      try {
        const rangees = await ordonnerImagesProduit(idProduit, identifiants)
        setImages(rangees)
        setImagesSucces('ordre')
        return true
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          void seDeconnecter()
          return false
        }
        setImagesErreur('ordre')
        return false
      } finally {
        setImagesEnCours(null)
      }
    },
    [idProduit, images, seDeconnecter],
  )

  const retirer = useCallback(
    async (imageId: string): Promise<boolean> => {
      if (idProduit === null) {
        return false
      }
      setImagesSucces(null)
      setImagesErreur(null)
      setImagesEnCours('retrait')
      try {
        const idRetiree = await retirerImageProduit(idProduit, imageId)
        setImages((avant) => avant.filter((image) => image.id !== idRetiree))
        setImagesSucces('retrait')
        return true
      } catch (e) {
        const erreurService = versErreurService(e)
        if (erreurService.statut === 401) {
          void seDeconnecter()
          return false
        }
        setImagesErreur('retrait')
        return false
      } finally {
        setImagesEnCours(null)
      }
    },
    [idProduit, seDeconnecter],
  )

  return {
    creation: base === null,
    produit: base,
    valeurs: { nom, prix, description, categorieId, actif, enRupture, miseEnAvant },
    changer: {
      nom: setNom,
      prix: setPrix,
      description: setDescription,
      categorieId: setCategorieId,
      actif: setActif,
      enRupture: setEnRupture,
      miseEnAvant: setMiseEnAvant,
    },
    prixNombre,
    erreurs,
    modifie,
    enregistrement: {
      enCours: action.enCours,
      succes: action.succes,
      erreur: action.erreur,
      enregistrer,
    },
    images: {
      disponible: base !== null,
      liste: images,
      enCours: imagesEnCours,
      succes: imagesSucces,
      erreur: imagesErreur,
      ajouter,
      deplacer,
      retirer,
    },
  }
}