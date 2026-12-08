import type { ReactNode } from 'react'
import { BlocAvisPublics } from '../../composants/commerce/bloc-avis-publics'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { Mascotte } from '../../composants/mascotte'
import { utiliserAvisPublics } from '../../hooks/utiliser-avis-publics'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ReponseQrPublic } from '../../types/commerce-public'

type Proprietes = {
  // Code du QR code : sert a lire la note moyenne et les commentaires publies.
  code: string
  donnees: ReponseQrPublic
  // Appelee quand le client touche « Donner mon avis ».
  donnerAvis: () => void
  // Appelee quand le client touche « Voir le catalogue ».
  voirCatalogue: () => void
  // Faux tant que l'ecran d'ouverture est la : les blocs restent caches, puis montent l'un apres l'autre.
  entreeActive: boolean
}

// Un bloc qui apparait en montant doucement, apres un petit retard (en millisecondes).
function Entree({
  actif,
  retard,
  children,
}: {
  actif: boolean
  retard: number
  children: ReactNode
}) {
  return (
    <div
      className={
        actif ? 'animate-monte motion-reduce:animate-none' : 'opacity-0 motion-reduce:opacity-100'
      }
      style={{ animationDelay: `${retard}ms` }}
    >
      {children}
    </div>
  )
}

// Icone de bulle de message (bouton « Donner mon avis »).
function IconeAvis() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-7 w-7"
    >
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      <path d="M9 11.5l2 2 4-4" />
    </svg>
  )
}

// Icone de sac (bouton « Voir le catalogue »).
function IconeCatalogue() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-7 w-7"
    >
      <path d="M5 8h14l-1 12H6L5 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  )
}

type ProprietesGrosBouton = {
  icone: ReactNode
  titre: string
  aide: string
  onClick: () => void
  // Le bouton principal est plein, le second est seulement contourne.
  principal: boolean
}

// Gros bouton de choix : icone, titre et une ligne d'aide. Hauteur minimale de 80 px pour le pouce.
function GrosBouton({ icone, titre, aide, onClick, principal }: ProprietesGrosBouton) {
  const style = principal
    ? 'border-principale-fonce bg-principale-fonce text-texte-sur-principale shadow-moyen'
    : 'border-principale-fonce bg-surface text-principale-fonce shadow-doux'

  return (
    <button
      type="button"
      onClick={onClick}
      className={
        'flex min-h-20 w-full items-center gap-4 rounded-[var(--rayon-lg)] border-2 px-5 py-4 text-left transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale ' +
        style
      }
    >
      <span className="shrink-0">{icone}</span>
      <span className="flex min-w-0 flex-col">
        <span className="font-titre text-xl font-semibold leading-tight">{titre}</span>
        <span className="text-sm leading-snug opacity-90">{aide}</span>
      </span>
    </button>
  )
}

// Ecran de choix : affiche seulement quand le QR code propose les deux modules (avis et catalogue).
// En haut : l'organisation et le point de contact. Au centre : deux gros boutons.
// En bas : la note moyenne, le nombre d'avis et les commentaires publies (si le chargement echoue,
// ce bloc est simplement absent, car il ne doit jamais empecher de choisir).
export function EcranChoix({ code, donnees, donnerAvis, voirCatalogue, entreeActive }: Proprietes) {
  const { t } = utiliserLangue()
  const { etat } = utiliserAvisPublics(code)

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce organisation={donnees.organisation} pointContact={donnees.point_contact} />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
        <Entree actif={entreeActive} retard={0}>
          <Mascotte humeur="accueil" taille={120} />
        </Entree>

        <Entree actif={entreeActive} retard={120}>
          <section className="flex flex-col items-center gap-1 text-center">
            <h1 className="font-titre text-3xl font-semibold text-texte">{t('choix.titre')}</h1>
            <p className="text-base text-texte-secondaire">{t('choix.sousTitre')}</p>
          </section>
        </Entree>

        <div className="flex w-full flex-col gap-3">
          <Entree actif={entreeActive} retard={240}>
            <GrosBouton
              principal
              icone={<IconeAvis />}
              titre={t('choix.donnerAvis')}
              aide={t('choix.donnerAvisAide')}
              onClick={donnerAvis}
            />
          </Entree>

          <Entree actif={entreeActive} retard={340}>
            <GrosBouton
              principal={false}
              icone={<IconeCatalogue />}
              titre={t('choix.voirCatalogue')}
              aide={t('choix.voirCatalogueAide')}
              onClick={voirCatalogue}
            />
          </Entree>
        </div>

        {etat.statut === 'pret' && (
          <Entree actif={entreeActive} retard={440}>
            <BlocAvisPublics avis={etat.avis} />
          </Entree>
        )}
      </main>
    </div>
  )
}