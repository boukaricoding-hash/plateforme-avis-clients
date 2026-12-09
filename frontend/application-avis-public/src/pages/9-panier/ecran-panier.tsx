import { NOM_MAX, REMARQUE_MAX } from '../../brouillon-hors-connexion/panier'
import { BoutonRetourFlottant } from '../../composants/commerce/bouton-retour-flottant'
import { EnteteCommerce } from '../../composants/commerce/entete-commerce'
import { LignePanier } from '../../composants/commerce/ligne-panier'
import { utiliserEnvoiCommande } from '../../hooks/utiliser-envoi-commande'
import { utiliserLangue } from '../../hooks/utiliser-langue'
import type { ValeurPanier } from '../../hooks/utiliser-panier'
import type { ReponseCreationCommande, ReponseQrPublic } from '../../types/commerce-public'
import { formaterPrix } from '../../utilitaires/prix'
import { EcranErreur } from '../5-pages-erreur/ecran-erreur'

type Proprietes = {
  // Code du QR code : sert a envoyer la commande.
  code: string
  donnees: ReponseQrPublic
  // Panier commun au catalogue, a la fiche produit et a cet ecran (cree par App.tsx).
  panier: ValeurPanier
  // Retour vers le catalogue.
  retour: () => void
  // Appelee une seule fois, quand le serveur a confirme la commande (numero, total).
  // Le panier est deja vide : App.tsx garde la reponse et ouvre l'ecran « Commande envoyee ».
  quandConfirmee: (reponse: ReponseCreationCommande) => void
}

const CHAMP =
  'w-full rounded-[var(--rayon-md)] border border-bordure-champ bg-surface px-4 text-base text-texte placeholder:text-texte-secondaire disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale'

// Type du point de contact d'un QR Boutique (cree depuis la page Catalogue du tableau de bord).
const TYPE_BOUTIQUE = 'boutique'

// Hauteur (en rem) a laquelle le bouton de retour flotte quand la barre « Total / Envoyer » est collee en bas :
// un peu plus haut que cette barre, pour ne jamais la recouvrir.
const RETOUR_AU_DESSUS_DE_LA_BARRE = 10.5

// Ecran du panier : les produits (quantite, retrait), le nom ou la table, une remarque,
// le total, puis le bouton Envoyer. Le paiement se fait sur place : rien n'est paye ici.
// Des que le client touche Envoyer, le panier est fige : la commande part avec une cle unique,
// et si le reseau coupe elle repart toute seule au retour du reseau, sans creer de doublon.
// Une panne passagere ou un QR ferme ouvre la page d'erreur, le panier est garde.
// Le retour vers le catalogue est un bouton flottant en bas a gauche, au-dessus de la barre du total ;
// il disparait pendant l'envoi de la commande.
export function EcranPanier({ code, donnees, panier, retour, quandConfirmee }: Proprietes) {
  const { t, langue } = utiliserLangue()
  const envoi = utiliserEnvoiCommande(code, panier, { quandConfirmee })

  if (envoi.erreurEnvoi !== null) {
    return <EcranErreur erreur={envoi.erreurEnvoi} reessayer={envoi.reessayer} />
  }

  const { lignes, client_nom, remarque, envoi_en_attente } = panier.panier
  const panierVide = lignes.length === 0
  // QR Boutique : pas de tables, donc on demande seulement le nom.
  const estBoutique = donnees.point_contact.type === TYPE_BOUTIQUE
  const cleNom = estBoutique ? 'commerce.nomBoutique' : 'commerce.nomOuTable'
  const cleNomExemple = estBoutique
    ? 'commerce.nomBoutiquePlaceholder'
    : 'commerce.nomOuTablePlaceholder'
  const cleNomAide = estBoutique ? 'commerce.nomBoutiqueAide' : 'commerce.nomOuTableAide'
  const refuses = lignes.filter((ligne) => envoi.produitsRefuses.includes(ligne.produit_id))

  return (
    <div className="flex min-h-svh w-full flex-col" style={{ background: 'var(--fond)' }}>
      <EnteteCommerce
        organisation={donnees.organisation}
        pointContact={donnees.point_contact}
      />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-6 pt-4">
        <h1 className="font-titre text-2xl font-semibold text-texte">{t('commerce.panierTitre')}</h1>

        {panierVide ? (
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <p className="text-base text-texte-secondaire">{t('commerce.panierVide')}</p>
            <button
              type="button"
              onClick={retour}
              className="flex min-h-11 items-center rounded-full border-2 border-principale-fonce px-5 text-sm font-semibold text-principale-fonce transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              {t('commerce.retourCatalogue')}
            </button>
          </div>
        ) : (
          <>
            {envoi.message === 'echec' && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-[var(--rayon-md)] border border-bordure-forte bg-surface p-3 text-sm text-texte"
              >
                <p className="font-semibold">{t('commerce.commandeRefusee')}</p>
                {refuses.length > 0 && (
                  <ul className="list-disc pl-5">
                    {refuses.map((ligne) => (
                      <li key={ligne.produit_id}>{ligne.nom}</li>
                    ))}
                  </ul>
                )}
                <p className="text-texte-secondaire">{t('commerce.commandeRefuseeAide')}</p>
              </div>
            )}

            {envoi.message === 'hors_connexion' && (
              <p
                role="status"
                className="rounded-[var(--rayon-md)] border border-bordure bg-surface p-3 text-sm text-texte"
              >
                {t('commerce.horsConnexionCommande')}
              </p>
            )}

            <ul className="flex flex-col gap-3">
              {lignes.map((ligne) => (
                <LignePanier
                  key={ligne.produit_id}
                  ligne={ligne}
                  modifierQuantite={panier.modifierQuantite}
                  retirer={panier.retirer}
                  desactive={envoi_en_attente}
                />
              ))}
            </ul>

            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="panier-nom" className="text-sm font-semibold text-texte">
                  {t(cleNom)}
                </label>
                <input
                  id="panier-nom"
                  type="text"
                  value={client_nom}
                  maxLength={NOM_MAX}
                  disabled={envoi_en_attente}
                  placeholder={t(cleNomExemple)}
                  autoComplete="off"
                  enterKeyHint="next"
                  onChange={(evenement) => panier.changerNom(evenement.target.value)}
                  className={`h-12 ${CHAMP}`}
                />
                <p className="text-sm text-texte-secondaire">{t(cleNomAide)}</p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="panier-remarque" className="text-sm font-semibold text-texte">
                  {t('commerce.remarque')}
                </label>
                <textarea
                  id="panier-remarque"
                  value={remarque}
                  maxLength={REMARQUE_MAX}
                  rows={3}
                  disabled={envoi_en_attente}
                  placeholder={t('commerce.remarquePlaceholder')}
                  onChange={(evenement) => panier.changerRemarque(evenement.target.value)}
                  className={`resize-none py-3 ${CHAMP}`}
                />
              </div>
            </section>
          </>
        )}
      </main>

      {!panierVide && (
        <div className="sticky bottom-0 z-20 mt-auto border-t border-bordure bg-fond/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold text-texte">{t('commerce.total')}</span>
              <span className="text-xl font-bold text-principale-fonce">
                {formaterPrix(panier.total, langue)}
              </span>
            </p>
            <p className="text-center text-sm text-texte-secondaire">
              {t('commerce.paiementSurPlace')}
            </p>
            <button
              type="button"
              disabled={envoi_en_attente}
              onClick={envoi.envoyer}
              className="flex min-h-14 w-full items-center justify-center rounded-full bg-principale-fonce px-6 text-base font-semibold text-texte-sur-principale shadow-moyen transition active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-principale"
            >
              {envoi_en_attente ? t('commerce.envoiEnCoursBouton') : t('commerce.envoyerCommande')}
            </button>
          </div>
        </div>
      )}

      {!envoi_en_attente && (
        <BoutonRetourFlottant
          retour={retour}
          decalageBas={panierVide ? 1 : RETOUR_AU_DESSUS_DE_LA_BARRE}
        />
      )}
    </div>
  )
}