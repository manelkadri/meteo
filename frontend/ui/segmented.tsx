'use client'

import type { ReactNode } from 'react'
import clsx from 'clsx'

export interface Segment<T extends string> {
  id: T
  label: string
  icon?: ReactNode
}

interface SegmentedProps<T extends string> {
  label: string
  segments: readonly Segment<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  /** Fill the available width. Each segment keeps at least the room its label needs. */
  stretch?: boolean
}

export function Segmented<T extends string>({ label, segments, value, onChange, className, stretch }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={clsx('flex rounded-[7px] bg-veil/[0.07] p-0.5', className)}>
      {segments.map((segment) => {
        const active = segment.id === value
        return (
          <button
            key={segment.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(segment.id)}
            className={clsx(
              'flex h-6 items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] text-xs [&_svg]:size-3.5',
              stretch ? 'flex-auto px-1.5 max-[380px]:px-1' : 'px-2.5',
              active ? 'bg-control font-medium text-ink shadow-control' : 'text-ink-2 hover:text-ink',
            )}
          >
            {segment.icon}
            {segment.label}
          </button>
        )
      })}
    </div>
  )
}
