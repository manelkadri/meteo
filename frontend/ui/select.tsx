'use client'

import clsx from 'clsx'
import { ChevronsUpDown } from 'lucide-react'

interface SelectProps<T extends string> {
  /** Read by screen readers. */
  label: string
  options: readonly { id: T; name: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Choice in a list, with the menu of the system. */
export function Select<T extends string>({ label, options, value, onChange, className }: SelectProps<T>) {
  return (
    <span className={clsx('relative inline-flex min-w-0', className)}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-7 w-full appearance-none text-ellipsis rounded-md bg-surface pl-2.5 pr-7 shadow-control"
      >
        {options.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <ChevronsUpDown
        aria-hidden
        className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-3"
      />
    </span>
  )
}
