// Deux grandes taches de couleur tres douces, qui derivent lentement derriere l'accueil du catalogue.
// Chaque tache est un degrade circulaire qui s'efface sur les bords (pas de flou : plus leger pour le telephone),
// et seul le mouvement (transform) est anime, ce qui ne demande presque rien au telephone.
// A poser comme premier enfant d'un bloc "relative isolate" : le fond passe derriere le contenu du bloc,
// ne capte aucun toucher, et n'est pas lu par les lecteurs d'ecran.
// Les mouvements sont coupes pour les personnes qui reduisent les animations (les taches restent alors immobiles).
export function FondAmbiance() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-4 -top-4 -z-10 h-60 overflow-hidden"
    >
      <div
        style={{
          background: 'radial-gradient(circle, var(--couleur-decor-clair) 0%, transparent 70%)',
        }}
        className="absolute -left-12 top-2 h-56 w-56 rounded-full opacity-70 will-change-transform animate-flotte motion-reduce:animate-none"
      />
      <div
        style={{
          background: 'radial-gradient(circle, var(--couleur-decor) 0%, transparent 70%)',
        }}
        className="absolute -right-14 top-8 h-48 w-48 rounded-full opacity-25 will-change-transform animate-flotte-inverse motion-reduce:animate-none"
      />
    </div>
  )
}