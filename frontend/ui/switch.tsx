'use client'

import { Switch as BaseSwitch } from '@base-ui/react/switch'

interface SwitchProps {
  label: string
  /** Second line, only when the label alone is ambiguous. */
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function Switch({ label, hint, checked, onChange, disabled }: SwitchProps) {
  return (
    <label className="flex items-center justify-between gap-3 py-1">
      <span className={disabled ? 'opacity-50' : undefined}>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-2xs text-ink-3">{hint}</span>}
      </span>
      <BaseSwitch.Root
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="relative h-[18px] w-8 shrink-0 rounded-full bg-[#c9c9cf] transition-colors dark:bg-track data-checked:bg-accent data-disabled:opacity-40"
      >
        <BaseSwitch.Thumb className="block size-[14px] translate-x-0.5 rounded-full bg-knob shadow-sm transition-transform data-checked:translate-x-4" />
      </BaseSwitch.Root>
    </label>
  )
}
