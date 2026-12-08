import { useEffect, useId, useState } from 'react'
import { utiliserLangue } from '../hooks/utiliser-langue'
import { utiliserUtilisateur } from '../hooks/utiliser-utilisateur'
import { ErreurService } from '../services/api'
import { creerPointContact, listerPointsContact } from '../services/points-contact'
import { adresseQr, lireLienQr } from '../services/qr-codes'
import { listerSites } from '../services/sites'
import type { PointContact, Site } from '../types/sites-points'

// Carte "QR de la boutique" de la page du catalogue : une entreprise sans tables genere son QR
// sans jamais ouvrir l'ecran des tables.
// - Au premier clic, le Responsable cree le point "Boutique" du site (type "boutique"). Le point est
//   cherche avant chaque creation : un deuxieme clic, ou un autre appareil, ne cree jamais de doublon.
// - Ensuite la carte montre le QR, avec "Copier le lien" et "Ouvrir le lien" : le lien fait la meme
//   chose que le scan (ecran de choix entre l'avis et le catalogue).
// - Un selecteur de site n'apparait que s'il y a plusieurs sites actifs ; il y a un point Boutique par site.
// - Le Gestionnaire lit seulement : il voit le QR s'il existe, sans bouton de creation.
// - Un QR desactive ou revoque n'est pas affiche : un message renvoie vers l'ecran des QR codes.
// Le code public du point n'est jamais affiche. Les appels passent par les services, jamais par fetch.

// Valeur du type du point : le backend accepte un texte libre, la page publique reconnait celui-ci.
const TYPE_BOUTIQUE = 'boutique'
const NOM_BOUTIQUE = 'Boutique'
// Largeur de l'apercu du QR en pixels : net a l'ecran, leger a charger.
const LARGEUR_APERCU = 256

const CLASSE_BOUTON =
  'inline-flex min-h-11 items-center justify-center rounded-md border border-bordure-champ bg-fond px-4 text-sm font-semibold text-texte transition-colors hover:bg-accent-fond disabled:cursor-not-allowed disabled:opacity-60'

function versErreurService(erreur: unknown): ErreurService {
  if (erreur instanceof ErreurService) {
    return erreur
  }
  return new ErreurService(0, 'ERREUR_INCONNUE', 'Une erreur est survenue.', null)
}

export function CarteQrBoutique() {
  const { t } = utiliserLangue()
  const { utilisateur, seDeconnecter } = utiliserUtilisateur()
  const idSelecteur = useId()

  const role = utilisateur?.role ?? null
  const estResponsable = role === 'RESPONSABLE'
  const roleAutorise = estResponsable || role === 'GESTIONNAIRE'

  // Sites actifs ; null tant qu'ils ne sont pas charges.
  const [sites, setSites] = useState<Site[] | null>(null)
  const [siteChoisiId, setSiteChoisiId] = useState<string | null>(null)
  // Le point est garde avec son site : celui d'un autre site ne s'affiche jamais. null = pas encore cree.
  const [charge, setCharge] = useState<{ siteId: string; point: PointContact | null } | null>(null)
  const [lienCharge, setLienCharge] = useState<{ pointId: string; lien: string } | null>(null)
  const [erreur, setErreur] = useState<ErreurService | null>(null)
  const [creation, setCreation] = useState(false)
  const [copie, setCopie] = useState<'ok' | 'echec' | null>(null)
  // Augmente a chaque clic sur "Reessayer" pour relancer les chargements.
  const [relance, setRelance] = useState(0)

  // Site choisi : celui demande s'il existe encore, sinon le premier de la liste.
  const siteChoisi = sites?.find((site) => site.id === siteChoisiId) ?? sites?.[0] ?? null
  const idSite = siteChoisi?.id ?? null

  const point = charge !== null && charge.siteId === idSite ? charge.point : undefined
  const idPoint = point?.id ?? null
  const qrUtilisable = point !== undefined && point !== null && point.actif && point.revoque_le === null
  const lien = lienCharge !== null && lienCharge.pointId === idPoint ? lienCharge.lien : null

  // Une session expiree (401) deconnecte l'utilisateur ; toute autre erreur s'affiche dans la carte.
  function gererEchec(e: unknown): void {
    const erreurService = versErreurService(e)
    if (erreurService.statut === 401) {
      void seDeconnecter()
      return
    }
    setErreur(erreurService)
  }

  // Chargement des sites actifs.
  useEffect(() => {
    if (!roleAutorise) {
      return
    }
    let annule = false
    listerSites()
      .then((liste) => {
        if (!annule) {
          setSites(liste.filter((site) => site.actif))
        }
      })
      .catch((e: unknown) => {
        if (!annule) {
          gererEchec(e)
        }
      })
    return () => {
      annule = true
    }
    // gererEchec ne depend que de seDeconnecter (stable) : il n'est pas dans la liste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleAutorise, relance])

  // Chargement du point Boutique du site choisi (le premier point de type "boutique").
  useEffect(() => {
    if (idSite === null) {
      return
    }
    let annule = false
    listerPointsContact(idSite)
      .then((liste) => {
        if (!annule) {
          const existant = liste.find((p) => p.type === TYPE_BOUTIQUE) ?? null
          setCharge({ siteId: idSite, point: existant })
        }
      })
      .catch((e: unknown) => {
        if (!annule) {
          gererEchec(e)
        }
      })
    return () => {
      annule = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idSite, relance])

  // Lien du QR : charge une fois, pour que "Ouvrir le lien" soit un vrai lien et "Copier" immediat.
  useEffect(() => {
    if (idPoint === null || !qrUtilisable) {
      return
    }
    let annule = false
    lireLienQr(idPoint)
      .then((adresse) => {
        if (!annule) {
          setLienCharge({ pointId: idPoint, lien: adresse })
        }
      })
      .catch((e: unknown) => {
        if (!annule) {
          gererEchec(e)
        }
      })
    return () => {
      annule = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idPoint, qrUtilisable, relance])

  // Le message "Lien copie" disparait tout seul.
  useEffect(() => {
    if (copie !== 'ok') {
      return
    }
    const minuteur = window.setTimeout(() => setCopie(null), 2500)
    return () => window.clearTimeout(minuteur)
  }, [copie])

  function changerSite(id: string): void {
    setErreur(null)
    setCopie(null)
    setSiteChoisiId(id)
  }

  function recharger(): void {
    setErreur(null)
    setRelance((valeur) => valeur + 1)
  }

  // Cree le point Boutique du site, une seule fois : on relit d'abord la liste du site.
  async function genererLeQr(): Promise<void> {
    if (idSite === null || creation) {
      return
    }
    setErreur(null)
    setCreation(true)
    try {
      const points = await listerPointsContact(idSite)
      const existant = points.find((p) => p.type === TYPE_BOUTIQUE)
      const resultat =
        existant ??
        (await creerPointContact({ site_id: idSite, nom: NOM_BOUTIQUE, type: TYPE_BOUTIQUE }))
      setCharge({ siteId: idSite, point: resultat })
    } catch (e) {
      gererEchec(e)
    } finally {
      setCreation(false)
    }
  }

  async function copierLeLien(): Promise<void> {
    if (lien === null) {
      return
    }
    try {
      await navigator.clipboard.writeText(lien)
      setCopie('ok')
    } catch {
      setCopie('echec')
    }
  }

  // L'administrateur DTS n'a pas d'organisation ; le Gestionnaire ne voit la carte que si le QR existe.
  if (!roleAutorise) {
    return null
  }
  if (!estResponsable && point === null) {
    return null
  }

  const messageErreur =
    erreur === null
      ? null
      : erreur.statut === 0
        ? t('commun.erreurReseau')
        : t('catalogue.qrBoutique.erreur')

  const sitesActifs = sites ?? []
  const chargementEnCours = sites === null || (idSite !== null && point === undefined)

  return (
    <section
      aria-labelledby={`${idSelecteur}-titre`}
      className="rounded-lg border border-bordure bg-surface p-5 shadow-doux"
    >
      <h2 id={`${idSelecteur}-titre`} className="m-0 font-titre text-lg font-bold text-texte">
        {t('catalogue.qrBoutique.titre')}
      </h2>
      <p className="mt-1 text-sm text-texte-secondaire">{t('catalogue.qrBoutique.aide')}</p>

      {sitesActifs.length > 1 && (
        <div className="mt-4 flex flex-col gap-1">
          <label htmlFor={idSelecteur} className="text-sm font-medium text-texte">
            {t('catalogue.qrBoutique.site')}
          </label>
          <select
            id={idSelecteur}
            value={idSite ?? ''}
            disabled={creation}
            onChange={(evenement) => changerSite(evenement.target.value)}
            className="min-h-11 max-w-xs rounded-md border border-bordure-champ bg-fond px-3 text-sm text-texte"
          >
            {sitesActifs.map((site) => (
              <option key={site.id} value={site.id}>
                {site.nom}
              </option>
            ))}
          </select>
        </div>
      )}

      {chargementEnCours && erreur === null && (
        <p role="status" className="mt-4 text-sm text-texte-secondaire">
          {t('catalogue.qrBoutique.chargement')}
        </p>
      )}

      {sites !== null && sitesActifs.length === 0 && (
        <p className="mt-4 text-sm text-texte-secondaire">{t('catalogue.qrBoutique.aucunSite')}</p>
      )}

      {point === null && estResponsable && (
        <button
          type="button"
          onClick={() => void genererLeQr()}
          disabled={creation}
          className={`${CLASSE_BOUTON} mt-4`}
        >
          {creation ? t('catalogue.qrBoutique.generation') : t('catalogue.qrBoutique.generer')}
        </button>
      )}

      {point !== undefined && point !== null && !qrUtilisable && (
        <p className="mt-4 text-sm text-texte-secondaire">{t('catalogue.qrBoutique.desactive')}</p>
      )}

      {point !== undefined && point !== null && qrUtilisable && (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <img
            src={adresseQr(point.id, 'png', { largeur: LARGEUR_APERCU })}
            alt={t('catalogue.qrBoutique.apercu')}
            width={160}
            height={160}
            className="h-40 w-40 shrink-0 rounded-md border border-bordure bg-white p-2"
          />
          <div className="flex flex-col gap-2 sm:items-start">
            <button
              type="button"
              onClick={() => void copierLeLien()}
              disabled={lien === null}
              className={CLASSE_BOUTON}
            >
              {t('catalogue.qrBoutique.copier')}
            </button>
            {lien !== null ? (
              <a
                href={lien}
                target="_blank"
                rel="noopener noreferrer"
                className={CLASSE_BOUTON}
              >
                {t('catalogue.qrBoutique.ouvrir')}
              </a>
            ) : (
              <span aria-disabled="true" className={`${CLASSE_BOUTON} opacity-60`}>
                {t('catalogue.qrBoutique.ouvrir')}
              </span>
            )}
            {copie === 'ok' && (
              <p role="status" className="m-0 text-sm text-texte-secondaire">
                {t('catalogue.qrBoutique.copie')}
              </p>
            )}
            {copie === 'echec' && (
              <p role="alert" className="m-0 text-sm text-erreur">
                {t('catalogue.qrBoutique.erreurCopie')}
              </p>
            )}
          </div>
        </div>
      )}

      {messageErreur !== null && (
        <div className="mt-4">
          <p role="alert" className="m-0 text-sm text-erreur">
            {messageErreur}
          </p>
          <button type="button" onClick={recharger} className={`${CLASSE_BOUTON} mt-2`}>
            {t('commun.reessayer')}
          </button>
        </div>
      )}
    </section>
  )
}