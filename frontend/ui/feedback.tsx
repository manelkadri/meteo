import type { ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useLanguage } from '@/frontend/language/language-context'
import { Button } from './button'

export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 py-4 text-sm text-ink-2">
      <LoaderCircle className="size-4 animate-spin text-ink-3" aria-hidden />
      {children}
    </p>
  )
}

interface FailureProps {
  title: string
  message: string
  /** Technical reason as it was given, for whoever has to find the cause. */
  detail?: string | null
  onRetry?: () => void
}

export function Failure({ title, message, detail, onRetry }: FailureProps) {
  const { text } = useLanguage()
  return (
    <div role="alert" className="rounded-lg bg-surface p-3 shadow-control">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-0.5 text-xs text-ink-2">{message}</p>
      {detail && <p className="mt-1.5 text-2xs text-ink-2 select-text wrap-break-word">{text.detail(detail)}</p>}
      {onRetry && (
        <Button className="mt-2" onClick={onRetry}>
          {text.retry}
        </Button>
      )}
    </div>
  )
}
