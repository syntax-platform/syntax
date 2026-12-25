import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'
import './action.css'

export type ButtonVariant = 'primary' | 'outline' | 'quiet' | 'danger' | 'danger-outline'
export type ButtonSize = 'default' | 'compact'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'outline', size = 'default', type = 'button', className, children, ...rest },
  ref,
) {
  const classes = [
    'sx-action-btn',
    `is-${variant}`,
    size === 'compact' ? 'is-compact' : '',
    'sx-pressable',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {children}
    </button>
  )
})

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string
  children: ReactNode
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { type = 'button', className, children, ...rest },
  ref,
) {
  const classes = ['sx-icon-btn', className ?? ''].filter(Boolean).join(' ')
  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {children}
    </button>
  )
})

export interface SwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'role' | 'onChange'> {
  checked: boolean
  onCheckedChange: (next: boolean) => void
  label?: ReactNode
  ariaLabel?: string
}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, onCheckedChange, label, ariaLabel, disabled, className, id: idProp, ...rest },
  ref,
) {
  const autoId = useId()
  const labelId = label ? `${idProp ?? autoId}-label` : undefined

  const button = (
    <button
      ref={ref}
      id={idProp}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ? undefined : ariaLabel}
      aria-labelledby={labelId}
      disabled={disabled}
      className={className ? `sx-switch ${className}` : 'sx-switch'}
      onClick={() => {
        if (!disabled) onCheckedChange(!checked)
      }}
      {...rest}
    >
      <span className="sx-switch-thumb" aria-hidden="true" />
    </button>
  )

  return label ? (
    <span className="sx-switch-field">
      <span id={labelId} className="sx-switch-label" onClick={() => !disabled && onCheckedChange(!checked)}>
        {label}
      </span>
      {button}
    </span>
  ) : (
    button
  )
})

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { className, ...rest },
  ref,
) {
  const classes = className ? `sx-input ${className}` : 'sx-input'
  return (
    <input ref={ref} className={classes} {...rest} />
  )
})
