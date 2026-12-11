import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import {
  NOTES_PRODUITS_MAX,
  creerBrouillonVide,
  effacerBrouillon,
  lireBrouillon,
  sauverBrouillon,
} from './brouillon-hors-connexion/brouillon'
import type { Brouillon } from './brouillon-hors-connexion/brouillon'
import {
  effacerDerniereCommande,
  lireDerniereCommande,
  sauverDerniereCommande,
} from './brouillon-hors-connexion/derniere-commande'
import type { DerniereCommande } from './brouillon-hors-connexion/derniere-commande'
import { utiliserLangue } from './hooks/utiliser-langue'
import { utiliserPanier } from './hooks/utiliser-panier'
import type { ValeurPanier } from './hooks/utiliser-panier'
import { utiliserProduitsANoter } from './hooks/utiliser-produits-a-noter'
import { utiliserQuestionnaire } from './hooks/utiliser-questionnaire'
import { EcranLancement } from './pages/0-lancement/ecran-lancement'
import { EcranAccueil } from './pages/1-accueil-questionnaire/ecran-accueil'
import { EcranQuestion } from './pages/2-ecran-question/ecran-question'
import { EcranCommentaire } from './pages/3-commentaire-coordonnees/ecran-commentaire'
import { EcranRemerciement } from './pages/4-remerciement/ecran-remerciement'
import { EcranErreur } from './pages/5-pages-erreur/ecran-erreur'
import { PageApercu } from './pages/6-apercu/page-apercu'
import { EcranChoix } from './pages/7-choix/ecran-choix'
import { ErreurService, envoyerAvis } from './services/api-public'
import type {
  CorpsAvis,
  ProduitNote,
  QuestionnairePublic,
  ReponseEnvoyee,
  ValeurReponse,
} from './types/avis-public'
import type { CommandeCreee, ReponseQrPublic } from './types/commerce-public'
import { aUneReponse } from './utilitaires/reponse-donnee'

// Le catalogue, la fiche produit, le panier et la commande envoyee sont charges a part :
// la page d'avis reste legere, ces ecrans ne se telechargent que si le client les ouvre.
const EcranCatalogue = lazy(() =>
  import('./pages/8-catalogue/ecran-catalogue').then((module) => ({
    default: module.EcranCatalogue,
  })),
)
const EcranProduit = lazy(() =>
  import('./pages/8-catalogue/ecran-produit').then((module) => ({
    default: module.EcranProduit,
  })),
)
const EcranPanier = lazy(() =>
  import('./pages/9-panier/ecran-panier').then((module) => ({
    default: module.EcranPanier,
  })),
)
const EcranCommandeEnvoyee = lazy(() =>
  import('./pages/10-commande-envoyee/ecran-commande-envoyee').then((module) => ({
    default: module.EcranCommandeEnvoyee,
  })),
)
// L'etape "Que souhaitez-vous noter ?" n'est telechargee que si le client a une commande recente.
const EcranProduits = lazy(() =>
  import('./pages/2-ecran-produits/ecran-produits').then((module) => ({
    default: module.EcranProduits,
  })),
)

type Ecran = 'accueil' | 'questions' | 'produits' | 'commentaire' | 'merci'

// Delai entre deux essais d'envoi automatiques quand le reseau est coupe.
const DELAI_RENVOI_MS = 10000

// Corps envoye au backend, construit a partir du brouillon.
// Les coordonnees ne partent que si la case de consentement est cochee.
// Les notes par produit ne partent qu'avec la derniere commande (son jeton) et pour ses produits.
function construireCorps(brouillon: Brouillon, commande: DerniereCommande | null): CorpsAvis {
  const reponses: ReponseEnvoyee[] = []
  for (const [questionId, valeur] of Object.entries(brouillon.reponses)) {
    if (aUneReponse(valeur)) {
      reponses.push({ question_id: questionId, valeur })
    }
  }

  const corps: CorpsAvis = {
    version_id: brouillon.version_id,
    langue: brouillon.langue,
    reponses,
    cle_unique: brouillon.cle_unique,
  }

  const commentaire = brouillon.commentaire.trim()
  if (commentaire !== '') {
    corps.commentaire = commentaire
  }

  // Publication du commentaire : seulement avec un commentaire ET la case dediee cochee.
  if (commentaire !== '' && brouillon.consentement_publication) {
    corps.consentement_publication = true
    const prenom = brouillon.prenom_affiche.trim()
    if (prenom !== '') {
      corps.prenom_affiche = prenom
    }
  }

  if (commande !== null) {
    const commandes = new Set(commande.produits.map((produit) => produit.produit_id))
    const produits: ProduitNote[] = []
    for (const [produitId, note] of Object.entries(brouillon.notes_produits)) {
      if (commandes.has(produitId) && produits.length < NOTES_PRODUITS_MAX) {
        produits.push({ produit_id: produitId, note })
      }
    }
    if (produits.length > 0) {
      corps.produits = produits
      corps.jeton_commande = commande.jeton_suivi
    }
  }

  const nom = brouillon.contact_nom.trim()
  const telephone = brouillon.contact_tel.trim()
  const email = brouillon.contact_email.trim()
  if (brouillon.consentement && (nom !== '' || telephone !== '' || email !== '')) {
    corps.consentement = true
    if (nom !== '') {
      corps.contact_nom = nom
    }
    if (telephone !== '') {
      corps.contact_tel = telephone
    }
    if (email !== '') {
      corps.contact_email = email
    }
  }

  return corps
}

// Vrai si le serveur refuse l'avis a cause des notes par produit
// (commande annulee, trop ancienne, jeton inconnu ou produit deja note).
function refusNotesProduits(erreur: ErreurService): boolean {
  return (
    erreur.code === 'AVIS_INVALIDE' &&
    erreur.details !== null &&
    erreur.details.some(
      (detail) => detail.champ === 'jeton_commande' || detail.champ.startsWith('produits'),
    )
  )
}

type ProprietesParcours = {
  code: string
  donnees: QuestionnairePublic
  // Vrai quand l'ecran d'ouverture est fini : l'accueil peut alors faire son entree.
  lancementFini: boolean
  // Donne seulement quand le QR propose aussi le catalogue : fleche de retour vers l'ecran de choix.
  retourChoix?: () => void
  // Vrai quand le QR propose le catalogue : seulement alors, l'etape des produits a noter peut apparaitre.
  catalogueActif: boolean
}

// Parcours du client une fois le questionnaire charge :
// accueil -> questions -> produits a noter (si commande recente) -> commentaire et coordonnees -> remerciement.
// Tout est garde dans un brouillon sur le telephone, avec la cle unique de l'envoi.
function ParcoursAvis({
  code,
  donnees,
  lancementFini,
  retourChoix,
  catalogueActif,
}: ProprietesParcours) {
  const { langue } = utiliserLangue()
  const versionId = donnees.questionnaire.version_id
  const nombreQuestions = donnees.questionnaire.questions.length

  const [brouillon, setBrouillon] = useState<Brouillon>(
    () => lireBrouillon(code, versionId) ?? creerBrouillonVide(versionId, langue),
  )
  // Un envoi interrompu (page rechargee, reseau coupe) reprend directement sur E3.
  const [ecran, setEcran] = useState<Ecran>(() =>
    brouillon.envoi_en_attente ? 'commentaire' : 'accueil',
  )
  const [departQuestions, setDepartQuestions] = useState(0)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [message, setMessage] = useState<'hors_connexion' | 'echec' | null>(null)
  const [erreurEnvoi, setErreurEnvoi] = useState<ErreurService | null>(null)

  // Derniere commande gardee sur le telephone : sans elle (ou catalogue coupe), pas d'etape des produits.
  const [commande, setCommande] = useState<DerniereCommande | null>(() =>
    catalogueActif ? lireDerniereCommande(code) : null,
  )
  const etapeProduits = utiliserProduitsANoter(code, commande)
  const etapeVisible = etapeProduits.statut === 'chargement' || etapeProduits.statut === 'pret'
  // Si l'etape devient indisponible (produits retires, reseau absent), on passe directement a E3.
  const ecranAffiche: Ecran = ecran === 'produits' && !etapeVisible ? 'commentaire' : ecran

  // Empeche deux envois en meme temps (double clic, renvoi automatique).
  const envoiRef = useRef(false)
  const brouillonRef = useRef(brouillon)
  useEffect(() => {
    brouillonRef.current = brouillon
  }, [brouillon])

  // Le brouillon est garde a chaque changement, sauf une fois l'avis envoye ou refuse.
  useEffect(() => {
    if (ecran !== 'merci' && erreurEnvoi === null) {
      sauverBrouillon(code, brouillon)
    }
  }, [code, brouillon, ecran, erreurEnvoi])

  const lancerEnvoi = useCallback(
    async (aEnvoyer: Brouillon) => {
      if (envoiRef.current) {
        return
      }
      envoiRef.current = true
      setEnvoiEnCours(true)
      try {
        const corps = construireCorps(aEnvoyer, commande)
        try {
          await envoyerAvis(code, corps)
        } catch (erreurNotes) {
          if (
            corps.produits === undefined ||
            !(erreurNotes instanceof ErreurService) ||
            !refusNotesProduits(erreurNotes)
          ) {
            throw erreurNotes
          }
          // Notes par produit refusees : l'avis repart tout de suite sans elles, avec la meme cle.
          effacerDerniereCommande(code)
          setCommande(null)
          setBrouillon((avant) => ({ ...avant, notes_produits: {} }))
          await envoyerAvis(code, construireCorps({ ...aEnvoyer, notes_produits: {} }, null))
        }
        effacerBrouillon(code)
        // Les produits de cette commande sont notes : l'etape ne revient pas au prochain avis.
        effacerDerniereCommande(code)
        setMessage(null)
        setEcran('merci')
      } catch (erreurBrute) {
        const erreur =
          erreurBrute instanceof ErreurService
            ? erreurBrute
            : new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)

        if (erreur.code === 'HORS_CONNEXION') {
          // Le brouillon reste en attente : renvoi automatique avec la meme cle.
          setMessage('hors_connexion')
        } else if (erreur.code === 'AVIS_INVALIDE' || erreur.code === 'VERSION_INVALIDE') {
          // Le client peut corriger : on arrete le renvoi automatique.
          setMessage('echec')
          setBrouillon((avant) => ({ ...avant, envoi_en_attente: false }))
        } else if (
          erreur.code === 'TROP_DE_REQUETES' ||
          erreur.code === 'ERREUR_INCONNUE' ||
          erreur.statut >= 500
        ) {
          // Panne passagere : page d'erreur avec Reessayer, brouillon garde.
          setErreurEnvoi(erreur)
        } else {
          // QR desactive, avis deja donne, evenement termine... : rien a renvoyer.
          effacerBrouillon(code)
          setErreurEnvoi(erreur)
        }
      } finally {
        envoiRef.current = false
        setEnvoiEnCours(false)
      }
    },
    [code, commande],
  )

  // A l'ouverture : un envoi qui etait en attente repart tout de suite.
  useEffect(() => {
    if (brouillonRef.current.envoi_en_attente) {
      void lancerEnvoi(brouillonRef.current)
    }
  }, [lancerEnvoi])

  // Envoi en attente : renvoi des que le reseau revient, puis toutes les 10 secondes.
  const enAttente = brouillon.envoi_en_attente
  useEffect(() => {
    if (!enAttente || ecranAffiche !== 'commentaire' || erreurEnvoi !== null) {
      return undefined
    }
    const essayer = () => {
      void lancerEnvoi(brouillonRef.current)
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
  }, [enAttente, ecranAffiche, erreurEnvoi, message, lancerEnvoi])

  function changerReponse(questionId: string, valeur: ValeurReponse) {
    setBrouillon((avant) => ({
      ...avant,
      reponses: { ...avant.reponses, [questionId]: valeur },
    }))
  }

  // Note d'un produit (null = note retiree), 5 produits au plus.
  function changerNote(produitId: string, note: number | null) {
    setBrouillon((avant) => {
      const notes = { ...avant.notes_produits }
      if (note === null) {
        delete notes[produitId]
      } else if (produitId in notes || Object.keys(notes).length < NOTES_PRODUITS_MAX) {
        notes[produitId] = note
      }
      return { ...avant, notes_produits: notes }
    })
  }

  function envoyer() {
    const pret: Brouillon = { ...brouillon, langue, envoi_en_attente: true }
    setBrouillon(pret)
    // Garde tout de suite : si la page se ferme pendant l'envoi, il reprendra.
    sauverBrouillon(code, pret)
    void lancerEnvoi(pret)
  }

  function reessayerApresErreur() {
    setErreurEnvoi(null)
    void lancerEnvoi(brouillonRef.current)
  }

  function retourVersQuestions() {
    setDepartQuestions(Math.max(nombreQuestions - 1, 0))
    setEcran('questions')
  }

  // Retour depuis E3 : vers l'etape des produits si elle est proposee, sinon vers la derniere question.
  function retourDepuisCommentaire() {
    setBrouillon((avant) => ({ ...avant, envoi_en_attente: false }))
    setMessage(null)
    if (etapeVisible) {
      setEcran('produits')
    } else {
      retourVersQuestions()
    }
  }

  if (erreurEnvoi !== null) {
    return <EcranErreur erreur={erreurEnvoi} reessayer={reessayerApresErreur} />
  }

  if (ecranAffiche === 'accueil') {
    return (
      <EcranAccueil
        donnees={donnees}
        entreeActive={lancementFini}
        retourChoix={retourChoix}
        commencer={() => {
          setDepartQuestions(0)
          setEcran('questions')
        }}
      />
    )
  }

  if (ecranAffiche === 'questions') {
    return (
      <EcranQuestion
        donnees={donnees}
        reponses={brouillon.reponses}
        changerReponse={changerReponse}
        retourAccueil={() => setEcran('accueil')}
        terminer={() => setEcran(etapeVisible ? 'produits' : 'commentaire')}
        indexInitial={departQuestions}
      />
    )
  }

  if (ecranAffiche === 'produits') {
    return (
      <EcranProduits
        etape={etapeProduits}
        notes={brouillon.notes_produits}
        changerNote={changerNote}
        retour={retourVersQuestions}
        continuer={() => setEcran('commentaire')}
      />
    )
  }

  if (ecranAffiche === 'commentaire') {
    return (
      <EcranCommentaire
        brouillon={brouillon}
        changer={(partiel) => setBrouillon((avant) => ({ ...avant, ...partiel }))}
        envoyer={envoyer}
        retour={retourDepuisCommentaire}
        envoiEnCours={envoiEnCours}
        message={message}
      />
    )
  }

  return <EcranRemerciement donnees={donnees} />
}

// Erreur d'un module que ce QR code ne propose pas : meme page d'erreur que les autres (E5).
function erreurModule(code: 'CATALOGUE_INACTIF' | 'QUESTIONNAIRE_INACTIF'): ErreurService {
  return new ErreurService(404, code, 'Module indisponible.', null)
}

// Ecran de chargement des ecrans charges a part (une fraction de seconde en 4G).
function Chargement() {
  const { t } = utiliserLangue()
  return (
    <div
      role="status"
      className="flex min-h-svh items-center justify-center"
      style={{ background: 'var(--fond)' }}
    >
      <span className="sr-only">{t('commerce.chargementCatalogue')}</span>
    </div>
  )
}

type ProprietesRouteProduit = {
  code: string
  donnees: ReponseQrPublic
  panier: ValeurPanier
  versCatalogue: () => void
  versPanier: () => void
}

// Fiche d'un produit : l'identifiant vient de l'adresse. La cle remet la fiche a zero si le produit change.
function RouteProduit({ code, donnees, panier, versCatalogue, versPanier }: ProprietesRouteProduit) {
  const { produitId } = useParams()
  if (produitId === undefined) {
    return <Navigate to={`/q/${encodeURIComponent(code)}/catalogue`} replace />
  }
  return (
    <EcranProduit
      key={produitId}
      code={code}
      produitId={produitId}
      donnees={donnees}
      panier={panier}
      retour={versCatalogue}
      ouvrirPanier={versPanier}
    />
  )
}

type ProprietesContenuQr = {
  code: string
  donnees: ReponseQrPublic
  lancementFini: boolean
}

// Les ecrans d'un QR code, une fois la reponse du serveur recue.
// Adresses : /q/CODE (choix ou ouverture directe), /q/CODE/avis, /q/CODE/catalogue,
// /q/CODE/catalogue/ID, /q/CODE/panier, /q/CODE/commande-envoyee.
// Le panier est cree ici : le catalogue, la fiche produit et le panier partagent le meme.
function ContenuQr({ code, donnees, lancementFini }: ProprietesContenuQr) {
  const navigate = useNavigate()
  const panier = utiliserPanier(code)
  const [commande, setCommande] = useState<CommandeCreee | null>(null)

  const { modules } = donnees
  const deuxModules = modules.avis && modules.catalogue
  const base = `/q/${encodeURIComponent(code)}`
  const versChoix = useCallback(() => navigate(base), [navigate, base])
  const versAvis = useCallback(() => navigate(`${base}/avis`), [navigate, base])
  const versCatalogue = useCallback(() => navigate(`${base}/catalogue`), [navigate, base])
  const versPanier = useCallback(() => navigate(`${base}/panier`), [navigate, base])

  // Le questionnaire n'est donne que si le module avis est disponible.
  const donneesAvis = useMemo<QuestionnairePublic | null>(() => {
    const questionnaire = donnees.questionnaire
    if (!donnees.modules.avis || questionnaire === null) {
      return null
    }
    return { ...donnees, questionnaire }
  }, [donnees])

  // Une commande en cours d'envoi (page rechargee, reseau coupe) reprend directement sur le panier.
  const [reprendreCommande] = useState(
    () => modules.catalogue && panier.panier.envoi_en_attente,
  )
  useEffect(() => {
    if (reprendreCommande) {
      navigate(`${base}/panier`, { replace: true })
    }
  }, [reprendreCommande, navigate, base])

  // Ouverture du QR : choix si les deux modules sont la, sinon directement le seul module actif.
  let ouverture: ReactNode
  if (deuxModules) {
    ouverture = (
      <EcranChoix
        code={code}
        donnees={donnees}
        donnerAvis={versAvis}
        voirCatalogue={versCatalogue}
        entreeActive={lancementFini}
      />
    )
  } else if (modules.catalogue) {
    ouverture = <Navigate to={`${base}/catalogue`} replace />
  } else {
    ouverture = <Navigate to={`${base}/avis`} replace />
  }

  const erreurCatalogue = <EcranErreur erreur={erreurModule('CATALOGUE_INACTIF')} />

  return (
    <Suspense fallback={<Chargement />}>
      <Routes>
        <Route index element={ouverture} />
        <Route
          path="avis"
          element={
            donneesAvis === null ? (
              <EcranErreur erreur={erreurModule('QUESTIONNAIRE_INACTIF')} />
            ) : (
              <ParcoursAvis
                code={code}
                donnees={donneesAvis}
                lancementFini={lancementFini}
                retourChoix={deuxModules ? versChoix : undefined}
                catalogueActif={modules.catalogue}
              />
            )
          }
        />
        <Route
          path="catalogue"
          element={
            modules.catalogue ? (
              <EcranCatalogue
                code={code}
                donnees={donnees}
                panier={panier}
                ouvrirProduit={(produitId) =>
                  navigate(`${base}/catalogue/${encodeURIComponent(produitId)}`)
                }
                ouvrirPanier={versPanier}
                retour={deuxModules ? versChoix : undefined}
              />
            ) : (
              erreurCatalogue
            )
          }
        />
        <Route
          path="catalogue/:produitId"
          element={
            modules.catalogue ? (
              <RouteProduit
                code={code}
                donnees={donnees}
                panier={panier}
                versCatalogue={versCatalogue}
                versPanier={versPanier}
              />
            ) : (
              erreurCatalogue
            )
          }
        />
        <Route
          path="panier"
          element={
            modules.catalogue ? (
              <EcranPanier
                code={code}
                donnees={donnees}
                panier={panier}
                retour={versCatalogue}
                quandConfirmee={(reponse) => {
                  setCommande(reponse.commande)
                  // Jeton de suivi et produits gardes sur le telephone : ils seront proposes a la notation.
                  sauverDerniereCommande(code, reponse)
                  // Remplace le panier dans l'historique : Retour ne ramene pas sur un panier vide.
                  navigate(`${base}/commande-envoyee`, { replace: true })
                }}
              />
            ) : (
              erreurCatalogue
            )
          }
        />
        <Route
          path="commande-envoyee"
          element={
            modules.catalogue && commande !== null ? (
              <EcranCommandeEnvoyee
                donnees={donnees}
                commande={commande}
                commanderEncore={versCatalogue}
                donnerAvis={modules.avis ? versAvis : undefined}
              />
            ) : (
              <Navigate to={base} replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={base} replace />} />
      </Routes>
    </Suspense>
  )
}

type ProprietesPageQr = {
  code: string | undefined
}

// Page d'un QR code : ecran d'ouverture anime des le scan, erreur (E5), puis les ecrans du QR.
function PageQr({ code }: ProprietesPageQr) {
  const { etat, recharger } = utiliserQuestionnaire(code)

  // L'ecran d'ouverture ne se joue qu'une fois par scan.
  const [lancementFini, setLancementFini] = useState(false)
  const terminerLancement = useCallback(() => setLancementFini(true), [])

  // Pas d'ecran d'ouverture si le QR est inconnu ou en erreur : on montre l'erreur tout de suite.
  const afficherLancement = !lancementFini && etat.statut !== 'erreur' && code !== undefined

  let contenu: ReactNode = null
  if (etat.statut === 'erreur' || code === undefined) {
    const erreur =
      etat.statut === 'erreur'
        ? etat.erreur
        : new ErreurService(404, 'QR_INCONNU', 'Code absent.', null)
    contenu = <EcranErreur erreur={erreur} reessayer={recharger} />
  } else if (etat.statut === 'pret') {
    contenu = <ContenuQr code={code} donnees={etat.donnees} lancementFini={lancementFini} />
  }

  // Les ecrans se chargent en dessous de l'ecran d'ouverture, qui s'efface pour les reveler.
  // L'ecran d'ouverture garde toujours la meme place ici : son animation ne repart pas a zero.
  return (
    <>
      {contenu}
      {afficherLancement && (
        <EcranLancement
          organisation={etat.statut === 'pret' ? etat.donnees.organisation : null}
          terminer={terminerLancement}
        />
      )}
    </>
  )
}

// La cle remet tout a zero si le code du QR change dans l'adresse.
function RouteQr() {
  const { code } = useParams()
  return <PageQr key={code} code={code} />
}

function PageIntrouvable() {
  const { t } = utiliserLangue()
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg text-slate-600">{t('erreur.qrInconnu.message')}</p>
    </main>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/q/:code/*" element={<RouteQr />} />
      <Route path="/apercu" element={<PageApercu />} />
      <Route path="*" element={<PageIntrouvable />} />
    </Routes>
  )
}

export default App