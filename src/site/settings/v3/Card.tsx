import { useId, type ReactNode } from 'react'
import { Island, IslandHeader } from '../../ui/island'

/** One group of settings in Profile's look: a thick card with its heading, and one small control at the heading's end. */
export function Card({ title, control, className, testId, children }: {
  title: string
  control?: ReactNode
  className?: string
  testId?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <Island as="section" className={className ? `sx-set-card ${className}` : 'sx-set-card'} aria-labelledby={id} data-testid={testId}>
      <IslandHeader title={title} titleId={id} action={control} />
      {children}
    </Island>
  )
}
