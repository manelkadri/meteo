'use client'

import { LoaderCircle } from 'lucide-react'
import { formatCoordinates, formatNumber } from '@/frontend/domain/format'
import { formatClock } from '@/frontend/domain/time'
import { useCursor } from './cursor-store'
import { useWorkspace } from './workspace-context'

export function StatusBar() {
  const { forecast, view, point } = useWorkspace()
  const cursor = useCursor()
  const { grid, loading, error } = forecast
  return (
    <footer className="flex h-6 shrink-0 items-center gap-5 border-t border-line bg-window px-3 text-2xs tabular-nums text-ink-2">
      <span className="min-w-0 truncate sm:min-w-44">
        {cursor
          ? formatCoordinates(cursor.lng, cursor.lat)
          : point
            ? `Point : ${formatCoordinates(point.lng, point.lat)}`
            : 'Cliquez sur la carte pour analyser un point'}
      </span>
      {view && <span className="max-sm:hidden">Zoom {formatNumber(view.zoom, 1)}</span>}
      {grid && (
        <span className="max-md:hidden">
          Grille {grid.cols} × {grid.rows} points, tous les{' '}
          {formatNumber(((grid.north - grid.south) / (grid.rows - 1)) * 111, 0)} km
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-1.5" role="status">
        {loading ? (
          <>
            <LoaderCircle className="size-3 animate-spin" aria-hidden />
            Chargement des prévisions
          </>
        ) : error ? (
          <span className="text-danger">Prévisions indisponibles</span>
        ) : (
          grid && `Open-Meteo, reçu à ${formatClock(new Date(grid.fetchedAt), Intl.DateTimeFormat().resolvedOptions().timeZone)}`
        )}
      </span>
    </footer>
  )
}
