import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { MenuPanel } from '../../ui/menu'
import { FilterMenu } from '../../ui/menu/FilterMenu'

/** One choice out of many, at the end of a setting's row: the chosen word, which opens the list. */
export function ChoiceMenu<T extends string>({
  label,
  choices,
  value,
  onChoose,
  testId,
}: {
  label: string
  choices: readonly { value: T; label: string }[]
  value: T
  onChoose: (next: T) => void
  testId: string
}) {
  const chosen = choices.find(choice => choice.value === value)?.label ?? choices[0]?.label ?? ''
  return (
    <FilterMenu
      triggerLabel={chosen}
      triggerAriaLabel={`${label}: ${chosen}`}
      ariaLabel={label}
      icon={null}
      triggerTestId={testId}
      groups={[{ label, options: choices, value, onSelect: onChoose, itemTestIdPrefix: testId }]}
    />
  )
}

/** The three dots at the end of a row: what else can be done with it. Choosing one closes the list. */
export function MoreMenu({
  label,
  testId,
  children,
}: {
  /** What the menu is for, such as "Math Options". */
  label: string
  testId: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const close = useCallback((returnFocus = false) => {
    setOpen(false)
    if (returnFocus) requestAnimationFrame(() => button.current?.focus())
  }, [])
  return (
    <span className="sx-set-more-host">
      <button
        ref={button}
        type="button"
        className="sx-set-more"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-testid={testId}
        onClick={() => setOpen(was => !was)}
      >
        <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <MenuPanel open={open} onClose={close} id={id} anchorRef={button} ariaLabel={label}>
        {children(() => close(true))}
      </MenuPanel>
    </span>
  )
}
