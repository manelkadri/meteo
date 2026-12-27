'use client'

import { useId, type CSSProperties } from 'react'
import clsx from 'clsx'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  /** Text shown next to the slider and read by screen readers. */
  valueText: string
  onChange: (value: number) => void
  disabled?: boolean
  className?: string
}

/** Label on the left, value on the right, track below. */
export function Slider({ label, value, min, max, step, valueText, onChange, disabled, className }: SliderProps) {
  const id = useId()
  const fill = { '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties
  return (
    <div className={className}>
      <div className={clsx('flex items-baseline justify-between gap-2', disabled && 'opacity-50')}>
        <label htmlFor={id} className="text-xs text-ink-2">
          {label}
        </label>
        <span className="text-xs tabular-nums text-ink">{valueText}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className="slider mt-0.5 block w-full"
        style={fill}
      />
    </div>
  )
}
