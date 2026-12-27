import type { ComponentProps, ReactNode } from 'react'
import clsx from 'clsx'

type Variant = 'default' | 'primary' | 'plain'

const VARIANTS: Record<Variant, string> = {
  default: 'bg-surface text-ink shadow-control hover:bg-[#fafafb] active:bg-sunken',
  primary: 'bg-accent text-white hover:bg-[#0068d1] active:bg-[#005bb8]',
  plain: 'text-ink-2 hover:bg-black/5 hover:text-ink active:bg-black/10',
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
}

export function Button({ variant = 'default', className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex h-7 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm transition-colors disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  /** Read by screen readers and shown as a tooltip. */
  label: string
  icon: ReactNode
  pressed?: boolean
}

export function IconButton({ label, icon, pressed, className, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={clsx(
        'grid size-7 shrink-0 place-items-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4',
        pressed ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-black/5 hover:text-ink active:bg-black/10',
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
