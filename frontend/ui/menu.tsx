'use client'

import type { ReactNode } from 'react'
import { Menu as BaseMenu } from '@base-ui/react/menu'
import clsx from 'clsx'
import { Check } from 'lucide-react'

const ITEM =
  'flex min-h-6 cursor-default items-center gap-2 rounded-[5px] py-0.5 pl-1.5 pr-3 text-sm outline-none data-disabled:text-ink-3/70 data-highlighted:bg-accent data-highlighted:text-white'

interface MenuProps {
  trigger: ReactNode
  triggerClassName?: string
  children: ReactNode
  align?: 'start' | 'end'
  /** Inside a menu bar, the bar itself decides whether the page stays usable behind the menu. */
  inMenubar?: boolean
}

export function Menu({ trigger, triggerClassName, children, align = 'start', inMenubar }: MenuProps) {
  return (
    <BaseMenu.Root {...(inMenubar ? {} : { modal: false })}>
      <BaseMenu.Trigger className={triggerClassName}>{trigger}</BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={4} align={align} className="z-50 outline-none">
          <BaseMenu.Popup className="max-h-[80vh] min-w-52 overflow-y-auto rounded-lg bg-surface/95 p-1 shadow-menu outline-none backdrop-blur-xl">
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}

function Content({ mark, children, shortcut }: { mark?: ReactNode; children: ReactNode; shortcut?: string }) {
  return (
    <>
      <span className="grid w-4 shrink-0 place-items-center">{mark}</span>
      <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
      {shortcut && <span className="pl-6 text-xs opacity-60">{shortcut}</span>}
    </>
  )
}

interface MenuItemProps {
  onSelect: () => void
  shortcut?: string
  disabled?: boolean
  children: ReactNode
}

export function MenuItem({ onSelect, shortcut, disabled, children }: MenuItemProps) {
  return (
    <BaseMenu.Item className={ITEM} onClick={onSelect} disabled={disabled}>
      <Content shortcut={shortcut}>{children}</Content>
    </BaseMenu.Item>
  )
}

interface MenuCheckItemProps extends Omit<MenuItemProps, 'onSelect'> {
  checked: boolean
  onChange: (checked: boolean) => void
}

/** Stays open, so that several boxes can be ticked in a row. */
export function MenuCheckItem({ checked, onChange, shortcut, disabled, children }: MenuCheckItemProps) {
  return (
    <BaseMenu.CheckboxItem className={ITEM} checked={checked} onCheckedChange={onChange} disabled={disabled}>
      <Content mark={checked && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />} shortcut={shortcut}>
        {children}
      </Content>
    </BaseMenu.CheckboxItem>
  )
}

interface MenuRadioGroupProps<T extends string> {
  label: string
  value: T
  onChange: (value: T) => void
  options: readonly { id: T; label: ReactNode; shortcut?: string }[]
}

export function MenuRadioGroup<T extends string>({ label, value, onChange, options }: MenuRadioGroupProps<T>) {
  return (
    <BaseMenu.RadioGroup value={value} onValueChange={onChange} aria-label={label}>
      {options.map((option) => (
        <BaseMenu.RadioItem key={option.id} value={option.id} closeOnClick className={ITEM}>
          <Content
            mark={option.id === value && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
            shortcut={option.shortcut}
          >
            {option.label}
          </Content>
        </BaseMenu.RadioItem>
      ))}
    </BaseMenu.RadioGroup>
  )
}

export function MenuSeparator() {
  return <BaseMenu.Separator className="mx-2 my-1 h-px bg-line-soft" />
}

export function MenuHeading({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx('px-2 pb-0.5 pt-1.5 text-2xs font-semibold text-ink-3', className)}>{children}</p>
}
