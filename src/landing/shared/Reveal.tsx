// Something that rises into place the first time it comes on screen. Only opacity and transform move,
// and with reduced motion it is simply there.
import type { CSSProperties, ElementType, ReactNode } from 'react'
import { useSeen } from './useMotion'

export interface RevealProps {
  children: ReactNode
  /** Milliseconds to wait after coming on screen, so a group can arrive one after another. */
  delay?: number
  as?: ElementType
  className?: string
  id?: string
}

export function Reveal({ children, delay = 0, as: Tag = 'div', className, id }: RevealProps) {
  const [ref, seen] = useSeen<HTMLElement>(0)
  return (
    <Tag
      ref={ref}
      id={id}
      className={className ? `lp-reveal ${className}` : 'lp-reveal'}
      data-seen={seen || undefined}
      style={{ '--lp-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  )
}
