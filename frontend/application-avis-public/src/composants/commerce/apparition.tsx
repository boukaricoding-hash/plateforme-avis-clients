import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

type Proprietes = {
  children: ReactNode
  // Attente avant le debut du mouvement, en millisecondes (pour faire arriver des elements l'un apres l'autre).
  delaiMs?: number
  className?: string
}

// Enveloppe qui fait apparaitre son contenu en fondu, avec une petite montee, quand il entre dans l'ecran.
// L'apparition se joue une seule fois par element : ensuite il reste en place, meme si on defile plus loin.
// Un element deja visible a l'ouverture apparait tout de suite ; un element plus bas (ou a droite dans un slider)
// apparait au moment ou le client y arrive.
// Si le navigateur ne sait pas observer l'ecran, ou si le telephone reduit les animations,
// le contenu est montre directement, sans mouvement.
export function Apparition({ children, delaiMs = 0, className }: Proprietes) {
  const refElement = useRef<HTMLDivElement | null>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const element = refElement.current
    if (element === null || typeof IntersectionObserver === 'undefined') {
      return
    }
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((entree) => entree.isIntersecting)) {
          setVisible(true)
          observateur.disconnect()
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.1 },
    )
    observateur.observe(element)
    return () => {
      observateur.disconnect()
    }
  }, [])

  return (
    <div
      ref={refElement}
      style={{ transitionDelay: visible ? `${delaiMs}ms` : '0ms' }}
      className={`transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'} ${className ?? ''}`}
    >
      {children}
    </div>
  )
}