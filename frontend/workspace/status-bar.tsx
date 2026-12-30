'use client'

import { LoaderCircle } from 'lucide-react'
import { useLanguage } from '@/frontend/language/language-context'
import { useCursor } from './cursor-store'
import { useWorkspace } from './workspace-context'

export function StatusBar() {
  const { forecast, view, point } = useWorkspace()
  const { text, formatCoordinates, formatNumber, formatQuantity, formatClock } = useLanguage()
  const cursor = useCursor()
  const { grid, loading, error } = forecast
  const words = text.status
  return (
    <footer className="flex h-6 shrink-0 items-center gap-5 border-t border-line bg-window px-3 text-2xs tabular-nums text-ink-2">
      <span className="min-w-0 truncate sm:min-w-44">
        {cursor
          ? formatCoordinates(cursor.lng, cursor.lat)
          : point
            ? words.point(formatCoordinates(point.lng, point.lat))
            : words.hint}
      </span>
      {view && <span className="max-sm:hidden">{words.zoom(formatNumber(view.zoom, 1))}</span>}
      {grid && (
        <span className="max-md:hidden">
          {words.grid(grid.cols, grid.rows, formatQuantity(((grid.north - grid.south) / (grid.rows - 1)) * 111, 'km'))}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-1.5" role="status">
        {loading ? (
          <>
            <LoaderCircle className="size-3 animate-spin" aria-hidden />
            {text.loading.forecast}
          </>
        ) : error ? (
          <span className="text-danger">{text.failures.forecast}</span>
        ) : (
          grid && words.received(formatClock(new Date(grid.fetchedAt), Intl.DateTimeFormat().resolvedOptions().timeZone))
        )}
      </span>
    </footer>
  )
}
