import { useEffect, useRef } from 'react'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { Mascotte } from '../../composants/mascotte'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { CommandeCreee, ReponseQrPublic } from '../../types/commerce-public'
import { formaterPrix } from '../../utilitaires/prix'

type Proprietes = {
  donnees: ReponseQrPublic
  // La commande enregistree par le serveur : numero, lignes et total recalcules.
  commande: CommandeCreee
  // Retour vers le catalogue pour commander autre chose.
  commanderEncore: () => void
  // Ouvre le questionnaire d'avis. Donne seulement quand le QR propose aussi le module avis.
  donnerAvis?: () => void
}

// Ecran « Commande envoyee » : le numero en grand, le recapitulatif et le total tels que le serveur les a calcules.
// Le paiement se fait sur place : l'ecran le dit clairement. Le panier est deja vide a ce moment.
export function EcranCommandeEnvoyee({ donnees, commande, commanderEncore, donnerAvis }: Proprietes) {
  const { t, langue } = utiliserLangue()
  const titreRef = useRef<HTMLHeadingElement>(null)

  // A l'arrivee : en haut de la page et focus sur le titre (lecteurs d'ecran).
  useEffect(() => {
    window.scrollTo(0, 0)
    titreRef.current?.focus()
  }, [])

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce organisation={donnees.organisation} pointContact={donnees.point_contact} />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6 text-center">
        <Mascotte humeur="ravi" taille={130} />

        <div className="flex flex-col items-center gap-2">
          <h1
            ref={titreRef}
            tabIndex={-1}
            className="font-titre text-3xl font-semibold text-texte outline-none"
          >
            {t('commandeEnvoyee.titre')}
          </h1>
          <p className="text-base text-texte-secondaire">{t('commandeEnvoyee.message')}</p>
        </div>

        <section
          aria-label={t('commandeEnvoyee.numeroLibelle')}
          className="flex w-full flex-col items-center gap-1 rounded-[var(--rayon-lg)] border border-bordure bg-surface px-4 py-5 shadow-doux"
        >
          <p className="text-sm font-semibold uppercase tracking-wide text-texte-secondaire">
            {t('commandeEnvoyee.numeroLibelle')}
          </p>
          <p className="text-6xl font-black leading-none text-principale-fonce">{commande.numero}</p>
          <p className="mt-2 text-base font-semibold text-texte">
            {t('commandeEnvoyee.paiementSurPlace')}
          </p>
        </section>

        <section className="flex w-full flex-col gap-2 text-left">
          <h2 className="text-sm font-semibold text-texte-secondaire">
            {t('commandeEnvoyee.recapitulatif')}
          </h2>
          <ul className="flex flex-col gap-2 rounded-[var(--rayon-lg)] border border-bordure bg-surface p-3">
            {commande.lignes.map((ligne) => (
              <li
                key={ligne.produit_id}
                className="flex items-baseline justify-between gap-3 text-sm text-texte"
              >
                <span className="min-w-0 break-words">
                  {ligne.quantite} × {ligne.nom_produit}
                </span>
                <span className="shrink-0 font-semibold">
                  {formaterPrix(ligne.prix_unitaire * ligne.quantite, langue)}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-3 px-1">
            <span className="text-base font-semibold text-texte">{t('commerce.total')}</span>
            <span className="text-xl font-bold text-principale-fonce">
              {formaterPrix(commande.total, langue)}
            </span>
          </p>
        </section>

        <div className="mt-auto flex w-full flex-col gap-3 pt-2">
          <button
            type="button"
            onClick={commanderEncore}
            className="flex min-h-14 w-full items-center justify-center rounded-full bg-principale-fonce px-6 text-base font-semibold text-texte-sur-principale shadow-moyen transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
          >
            {t('commandeEnvoyee.commanderEncore')}
          </button>

          {donnerAvis !== undefined && (
            <button
              type="button"
              onClick={donnerAvis}
              className="flex min-h-14 w-full items-center justify-center rounded-full border-2 border-principale-fonce bg-transparent px-6 text-base font-semibold text-principale-fonce transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              {t('commandeEnvoyee.donnerAvis')}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}