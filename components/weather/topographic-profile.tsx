'use client'

import { useRef, useState } from 'react'
import { Download, Eraser, ImageDown, Loader2, Route, X } from 'lucide-react'
import type { ProfileSample, TopoProfileState } from './cesium-viewer'
import { fmt } from '@/lib/weather/time'
import { cn } from '@/lib/utils'

interface TopographicProfilePanelProps {
  state: TopoProfileState | null
  mapHoverIndex: number | null
  onValidate: () => void
  onClear: () => void
  onHover: (index: number | null) => void
  onClose: () => void
}

const CHART_W = 340
const CHART_H = 132
const MARGIN = { left: 38, right: 8, top: 10, bottom: 20 }
const PLOT_W = CHART_W - MARGIN.left - MARGIN.right
const PLOT_H = CHART_H - MARGIN.top - MARGIN.bottom

const ACTION_CLASS =
  'inline-flex h-7 items-center gap-1.5 rounded-[5px] border border-hairline px-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:border-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal disabled:cursor-not-allowed disabled:opacity-40'

function formatSlope(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value > 0 ? '+' : ''}${fmt(value, 1)} %`
}

function formatKm(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return value >= 10 ? `${fmt(value, 1)} km` : `${fmt(value, 2)} km`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function ProfileChart({
  points,
  activeIndex,
  onPointerHover,
  onPointerLeave,
  onPin,
  svgRef,
}: {
  points: ProfileSample[]
  activeIndex: number | null
  onPointerHover: (clientX: number) => void
  onPointerLeave: () => void
  onPin: (clientX: number) => void
  svgRef: React.RefObject<SVGSVGElement | null>
}) {
  const valid = points.filter((point) => Number.isFinite(point.altitude))
  if (valid.length < 2) {
    return (
      <p className="mt-2 rounded-md border border-hairline/70 bg-raised/40 p-3 text-center font-mono text-[10px] text-muted-foreground">
        Altitudes indisponibles le long de ce tracé.
      </p>
    )
  }
  const totalKm = points[points.length - 1].distanceKm || 1
  let minAlt = Number.POSITIVE_INFINITY
  let maxAlt = Number.NEGATIVE_INFINITY
  for (const point of valid) {
    minAlt = Math.min(minAlt, point.altitude)
    maxAlt = Math.max(maxAlt, point.altitude)
  }
  const span = Math.max(1, maxAlt - minAlt)
  const pad = Math.max(15, span * 0.14)
  const lo = Math.min(minAlt - pad, minAlt - 5)
  const hi = maxAlt + pad
  const x = (distanceKm: number) => MARGIN.left + (distanceKm / totalKm) * PLOT_W
  const y = (altitude: number) => MARGIN.top + (1 - (altitude - lo) / (hi - lo)) * PLOT_H

  const linePath = points
    .filter((point) => Number.isFinite(point.altitude))
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(point.distanceKm).toFixed(1)} ${y(point.altitude).toFixed(1)}`)
    .join(' ')
  const baseline = MARGIN.top + PLOT_H
  const areaPath = `${linePath} L ${x(totalKm).toFixed(1)} ${baseline} L ${x(0).toFixed(1)} ${baseline} Z`

  let minPoint = valid[0]
  let maxPoint = valid[0]
  for (const point of valid) {
    if (point.altitude < minPoint.altitude) minPoint = point
    if (point.altitude > maxPoint.altitude) maxPoint = point
  }

  const yTicks = [lo + (hi - lo) * 0.08, lo + (hi - lo) * 0.52, hi - (hi - lo) * 0.08]
  const xTicks = [0, 0.25, 0.5, 0.75, 1]
  const active =
    activeIndex != null && activeIndex >= 0 && activeIndex < points.length ? points[activeIndex] : null

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      className="mt-1.5 w-full cursor-crosshair touch-none select-none"
      role="img"
      aria-label="Profil d’altitude le long du tracé"
      onPointerMove={(event) => onPointerHover(event.clientX)}
      onPointerLeave={onPointerLeave}
      onClick={(event) => onPin(event.clientX)}
    >
      <defs>
        <linearGradient id="profile-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2a93b" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#f2a93b" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {yTicks.map((tick) => (
        <g key={tick}>
          <line
            x1={MARGIN.left}
            x2={CHART_W - MARGIN.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="0.7"
          />
          <text
            x={MARGIN.left - 5}
            y={y(tick) + 2.8}
            textAnchor="end"
            fontSize="7.5"
            className="fill-current font-mono text-muted-foreground/80"
          >
            {fmt(tick, 0)}
          </text>
        </g>
      ))}
      {xTicks.map((fraction) => (
        <g key={fraction}>
          <line
            x1={MARGIN.left + fraction * PLOT_W}
            x2={MARGIN.left + fraction * PLOT_W}
            y1={MARGIN.top}
            y2={baseline}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="0.6"
          />
          <text
            x={MARGIN.left + fraction * PLOT_W}
            y={CHART_H - 6}
            textAnchor={fraction === 0 ? 'start' : fraction === 1 ? 'end' : 'middle'}
            fontSize="7.5"
            className="fill-current font-mono text-muted-foreground/80"
          >
            {fmt(totalKm * fraction, totalKm < 10 ? 1 : 0)} km
          </text>
        </g>
      ))}
      <line
        x1={MARGIN.left}
        x2={CHART_W - MARGIN.right}
        y1={baseline}
        y2={baseline}
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="0.8"
      />
      <path d={areaPath} fill="url(#profile-fill)" />
      <path d={linePath} fill="none" stroke="#f2a93b" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Min / max markers */}
      <circle cx={x(maxPoint.distanceKm)} cy={y(maxPoint.altitude)} r="2.4" fill="#f2d15a" />
      <text
        x={x(maxPoint.distanceKm) + (x(maxPoint.distanceKm) > CHART_W * 0.68 ? -6 : 6)}
        y={Math.max(8, y(maxPoint.altitude) - 5)}
        textAnchor={x(maxPoint.distanceKm) > CHART_W * 0.68 ? 'end' : 'start'}
        fontSize="7.5"
        className="fill-current font-mono text-foreground/90"
      >
        {fmt(maxPoint.altitude, 0)} m
      </text>
      <circle cx={x(minPoint.distanceKm)} cy={y(minPoint.altitude)} r="2.2" fill="#7fd3c5" />
      <text
        x={x(minPoint.distanceKm) + (x(minPoint.distanceKm) > CHART_W * 0.68 ? -6 : 6)}
        y={Math.min(baseline - 3, y(minPoint.altitude) + 10)}
        textAnchor={x(minPoint.distanceKm) > CHART_W * 0.68 ? 'end' : 'start'}
        fontSize="7.5"
        className="fill-current font-mono text-muted-foreground"
      >
        {fmt(minPoint.altitude, 0)} m
      </text>
      {active && Number.isFinite(active.altitude) && (
        <g>
          <line
            x1={x(active.distanceKm)}
            x2={x(active.distanceKm)}
            y1={MARGIN.top}
            y2={baseline}
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
          <circle cx={x(active.distanceKm)} cy={y(active.altitude)} r="4.6" fill="rgba(255,255,255,0.22)" />
          <circle cx={x(active.distanceKm)} cy={y(active.altitude)} r="2.6" fill="#ffffff" stroke="#f2a93b" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  )
}

export function TopographicProfilePanel({
  state,
  mapHoverIndex,
  onValidate,
  onClear,
  onHover,
  onClose,
}: TopographicProfilePanelProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [chartHover, setChartHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)

  const status = state?.status ?? 'drawing'
  const vertices = state?.vertices ?? []
  const draftLengthKm = state?.draftLengthKm ?? 0
  const profile = state?.profile
  const points = profile?.points ?? []
  const stats = profile?.stats

  const activeIndex =
    mapHoverIndex ?? chartHover ?? (pinned != null && pinned < points.length ? pinned : null)
  const activePoint =
    activeIndex != null && activeIndex >= 0 && activeIndex < points.length ? points[activeIndex] : null

  function indexFromClientX(clientX: number): number | null {
    if (points.length === 0 || !svgRef.current) return null
    const rect = svgRef.current.getBoundingClientRect()
    if (rect.width <= 0) return null
    const viewX = ((clientX - rect.left) / rect.width) * CHART_W
    const fraction = Math.max(0, Math.min(1, (viewX - MARGIN.left) / PLOT_W))
    const totalKm = points[points.length - 1].distanceKm || 1
    const targetKm = fraction * totalKm
    let lo = 0
    let hi = points.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (points[mid].distanceKm < targetKm) lo = mid
      else hi = mid
    }
    return targetKm - points[lo].distanceKm <= points[hi].distanceKm - targetKm ? lo : hi
  }

  function handleChartPointer(clientX: number) {
    const index = indexFromClientX(clientX)
    if (index == null) return
    setChartHover(index)
    onHover(index)
  }

  function handleChartLeave() {
    setChartHover(null)
    onHover(pinned != null && pinned < points.length ? pinned : null)
  }

  function handleChartPin(clientX: number) {
    const index = indexFromClientX(clientX)
    if (index == null) return
    setPinned(index)
    setChartHover(index)
    onHover(index)
  }

  function exportCsv() {
    if (!profile) return
    const rows = ['distance_km,longitude,latitude,altitude_m']
    for (const point of profile.points) {
      rows.push(
        [
          point.distanceKm.toFixed(3),
          point.lon.toFixed(5),
          point.lat.toFixed(5),
          Number.isFinite(point.altitude) ? point.altitude.toFixed(1) : '',
        ].join(','),
      )
    }
    const slug = `${profile.stats.terrainLevel}-${Math.round(profile.stats.distanceKm * 10) / 10}km`
    downloadBlob(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }), `profil-topographique-${slug}.csv`)
  }

  function exportPng() {
    if (!profile || !stats || points.length < 2) return
    const valid = points.filter((point) => Number.isFinite(point.altitude))
    if (valid.length < 2) return
    const width = 1000
    const height = 520
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#0b141b'
    ctx.fillRect(0, 0, width, height)

    ctx.fillStyle = '#e9eff3'
    ctx.font = '600 22px Geist, ui-sans-serif, system-ui, sans-serif'
    ctx.fillText('MétéoGIS — Profil topographique', 44, 56)
    ctx.fillStyle = '#9fb3bf'
    ctx.font = '12px Geist Mono, ui-monospace, monospace'
    ctx.fillText(
      `${formatKm(stats.distanceKm)} · ${stats.sampleCount} pts tous les ${fmt(stats.sampleSpacingMeters, 0)} m · MNT ArcGIS World Elevation 3D (niveau ${stats.terrainLevel}) · altitudes réelles`,
      44,
      80,
    )
    ctx.fillText('Ligne : WGS84 · MétéoGIS — France métropolitaine · Source relief : Esri (Vantor, Airbus DS, USGS, NGA, NASA…)', 44, 98)

    const left = 92
    const right = width - 60
    const top = 150
    const bottom = height - 96
    const plotW = right - left
    const plotH = bottom - top
    const totalKm = stats.distanceKm || 1
    const minAlt = stats.minAltitude
    const maxAlt = stats.maxAltitude
    const pad = Math.max(15, (maxAlt - minAlt) * 0.14)
    const lo = minAlt - pad
    const hi = maxAlt + pad
    const px = (distanceKm: number) => left + (distanceKm / totalKm) * plotW
    const py = (altitude: number) => top + (1 - (altitude - lo) / (hi - lo)) * plotH

    ctx.strokeStyle = 'rgba(255,255,255,0.1)'
    ctx.lineWidth = 1
    ctx.font = '11px Geist Mono, ui-monospace, monospace'
    ctx.fillStyle = '#90a3ae'
    ctx.textAlign = 'right'
    for (let i = 0; i <= 3; i++) {
      const value = lo + ((hi - lo) * i) / 3
      const yy = py(value)
      ctx.beginPath()
      ctx.moveTo(left, yy)
      ctx.lineTo(right, yy)
      ctx.stroke()
      ctx.fillText(`${Math.round(value)} m`, left - 10, yy + 4)
    }
    ctx.textAlign = 'center'
    for (let i = 0; i <= 4; i++) {
      const fraction = i / 4
      ctx.fillText(`${(totalKm * fraction).toFixed(totalKm < 10 ? 1 : 0)} km`, left + fraction * plotW, bottom + 22)
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'
    ctx.beginPath()
    ctx.moveTo(left, bottom)
    ctx.lineTo(right, bottom)
    ctx.stroke()

    ctx.beginPath()
    const finitePoints = points.filter((point) => Number.isFinite(point.altitude))
    finitePoints.forEach((point, index) => {
      const xx = px(point.distanceKm)
      const yy = py(point.altitude)
      if (index === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    })
    ctx.lineTo(px(finitePoints[finitePoints.length - 1].distanceKm), bottom)
    ctx.lineTo(px(finitePoints[0].distanceKm), bottom)
    ctx.closePath()
    ctx.fillStyle = 'rgba(242,169,59,0.2)'
    ctx.fill()

    ctx.beginPath()
    finitePoints.forEach((point, index) => {
      const xx = px(point.distanceKm)
      const yy = py(point.altitude)
      if (index === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    })
    ctx.strokeStyle = '#f2a93b'
    ctx.lineWidth = 2.6
    ctx.lineJoin = 'round'
    ctx.stroke()

    const maxPoint = finitePoints.reduce((a, b) => (b.altitude > a.altitude ? b : a), finitePoints[0])
    const minPoint = finitePoints.reduce((a, b) => (b.altitude < a.altitude ? b : a), finitePoints[0])
    for (const [point, color, labelY] of [
      [maxPoint, '#f2d15a', py(maxPoint.altitude) - 12] as const,
      [minPoint, '#7fd3c5', py(minPoint.altitude) + 22] as const,
    ]) {
      ctx.beginPath()
      ctx.arc(px(point.distanceKm), py(point.altitude), 4, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.fillStyle = color
      ctx.textAlign = px(point.distanceKm) > right - 120 ? 'right' : 'left'
      ctx.fillText(
        `${Math.round(point.altitude)} m à ${point.distanceKm.toFixed(1)} km`,
        px(point.distanceKm) + (px(point.distanceKm) > right - 120 ? -8 : 8),
        labelY,
      )
    }

    if (activePoint && Number.isFinite(activePoint.altitude)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(px(activePoint.distanceKm), top)
      ctx.lineTo(px(activePoint.distanceKm), bottom)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(px(activePoint.distanceKm), py(activePoint.altitude), 5, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.strokeStyle = '#f2a93b'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#e9eff3'
      ctx.textAlign = px(activePoint.distanceKm) > right - 180 ? 'right' : 'left'
      ctx.font = '12px Geist Mono, ui-monospace, monospace'
      ctx.fillText(
        `${formatKm(activePoint.distanceKm)} · ${Math.round(activePoint.altitude)} m`,
        px(activePoint.distanceKm) + (px(activePoint.distanceKm) > right - 180 ? -10 : 10),
        Math.max(top + 14, py(activePoint.altitude) - 12),
      )
    }

    ctx.textAlign = 'left'
    ctx.fillStyle = '#e9eff3'
    ctx.font = '13px Geist, ui-sans-serif, system-ui, sans-serif'
    ctx.fillText(
      `D+ ${Math.round(stats.gainMeters)} m · D− ${Math.round(stats.lossMeters)} m · Pente moyenne ${formatSlope(stats.meanSlopePct)} · Pente max ${formatSlope(stats.maxSlopePct)} à ${formatKm(stats.maxSlopeDistanceKm)}`,
      44,
      height - 34,
    )
    ctx.fillStyle = '#7f95a1'
    ctx.font = '11px Geist Mono, ui-monospace, monospace'
    ctx.fillText(
      'NK · WGS84/EGM2008 non corrigé · profil calculé sur le MNT ArcGIS World Elevation 3D (Esri, Vantor, Airbus DS, USGS, NGA, NASA…), altitudes réelles sans exagération.',
      44,
      height - 16,
    )

    const slug = `${stats.terrainLevel}-${Math.round(stats.distanceKm * 10) / 10}km`
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `profil-topographique-${slug}.png`)
    }, 'image/png')
  }

  const titleId = 'topo-profile-title'

  return (
    <section
      aria-labelledby={titleId}
      className="mc-enter mc-scroll pointer-events-auto absolute bottom-11 left-3 z-30 max-h-[calc(100%-140px)] w-[362px] max-w-[calc(100%-24px)] overflow-y-auto rounded-lg border border-hairline bg-panel/92 p-3 shadow-xl backdrop-blur-md"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <Route className="size-3.5 text-signal" aria-hidden />
            Profil topographique
          </h2>
          <p className="mt-0.5 font-mono text-[9px] leading-snug text-muted-foreground/80">
            Clic sur le globe : ajouter un point · double-clic : calculer · glisser : déplacer la vue
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer le profil topographique" className={cn(ACTION_CLASS, 'h-6 px-1.5')}>
          <X className="size-3.5" aria-hidden />
        </button>
      </div>

      {status === 'drawing' && (
        <div className="mt-2">
          <div className="flex items-baseline justify-between font-mono text-[10px]">
            <span className="text-foreground/90">
              {vertices.length} point{vertices.length === 1 ? '' : 's'} tracé{vertices.length > 1 ? 's' : ''}
            </span>
            <span className="tabular-nums text-signal">{formatKm(draftLengthKm)}</span>
          </div>
          {state?.error && (
            <p role="alert" className="mt-1 font-mono text-[9.5px] leading-snug text-foreground/85">
              {state.error}
            </p>
          )}
          {vertices.length === 0 && (
            <p className="mt-2 rounded-md border border-dashed border-hairline bg-raised/40 p-3 text-center font-mono text-[9.5px] leading-relaxed text-muted-foreground">
              Cliquez au moins deux points sur le relief (sommet, vallée, versant…) puis validez pour échantillonner
              les altitudes réelles du MNT.
            </p>
          )}
          {vertices.length >= 1 && (
            <ol className="mt-2 max-h-[86px] space-y-0.5 overflow-y-auto font-mono text-[9.5px] text-muted-foreground">
              {vertices.map((vertex, index) => (
                <li key={`${vertex.lng}-${vertex.lat}-${index}`} className="flex justify-between gap-2">
                  <span className="text-signal">P{index + 1}</span>
                  <span className="tabular-nums">
                    {fmt(vertex.lat, 4)}° N · {fmt(vertex.lng, 4)}° E
                  </span>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={onValidate} disabled={vertices.length < 2} className={cn(ACTION_CLASS, 'border-signal/70 bg-signal/15 text-signal')}>
              Valider le tracé
            </button>
            <button type="button" onClick={onClear} disabled={vertices.length === 0} className={ACTION_CLASS}>
              <Eraser className="size-3" aria-hidden />
              Effacer
            </button>
            <span className="ml-auto font-mono text-[8.5px] text-muted-foreground/75">MNT : ArcGIS World Elevation 3D</span>
          </div>
        </div>
      )}

      {status === 'sampling' && (
        <div className="mt-3 flex items-center gap-2 rounded-md border border-hairline/70 bg-raised/40 p-3">
          <Loader2 className="size-4 animate-spin text-signal" aria-hidden />
          <div>
            <p className="text-[11px] text-foreground/90">Échantillonnage du MNT le long du tracé…</p>
            <p className="font-mono text-[9px] text-muted-foreground">
              {formatKm(draftLengthKm)} · altitude réelle en chaque point (aucune exagération)
            </p>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="mt-3 rounded-md border border-hairline/70 bg-raised/40 p-3">
          <p className="text-[11px] leading-snug text-foreground/90">{state?.error ?? 'Profil indisponible.'}</p>
          <div className="mt-2 flex gap-1.5">
            <button type="button" onClick={onValidate} disabled={vertices.length < 2} className={cn(ACTION_CLASS, 'border-signal/70 bg-signal/15 text-signal')}>
              Réessayer
            </button>
            <button type="button" onClick={onClear} className={ACTION_CLASS}>
              Effacer
            </button>
          </div>
        </div>
      )}

      {status === 'ready' && profile && stats && (
        <div className="mt-2">
          <dl className="grid grid-cols-4 gap-x-2 gap-y-1.5 rounded-md border border-hairline/70 bg-raised/40 p-2">
            {[
              { label: 'Distance', value: formatKm(stats.distanceKm) },
              { label: 'Alt. min', value: `${fmt(stats.minAltitude, 0)} m` },
              { label: 'Alt. max', value: `${fmt(stats.maxAltitude, 0)} m` },
              { label: 'Alt. moy.', value: `${fmt(stats.meanAltitude, 0)} m` },
              { label: 'D+', value: `${fmt(stats.gainMeters, 0)} m` },
              { label: 'D−', value: `${fmt(stats.lossMeters, 0)} m` },
              { label: 'Pente moy.', value: formatSlope(stats.meanSlopePct) },
              { label: 'Pente max', value: formatSlope(stats.maxSlopePct) },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-muted-foreground/75">{item.label}</dt>
                <dd className="truncate font-mono text-[10px] tabular-nums text-foreground/90">{item.value}</dd>
              </div>
            ))}
          </dl>

          <ProfileChart
            points={points}
            activeIndex={activeIndex}
            onPointerHover={handleChartPointer}
            onPointerLeave={handleChartLeave}
            onPin={handleChartPin}
            svgRef={svgRef}
          />

          <div className="mt-1.5 min-h-[30px] rounded-md border border-hairline/70 bg-chassis/60 px-2 py-1 font-mono text-[9.5px] leading-snug">
            {activePoint ? (
              <span className="text-foreground/90">
                <span className="text-signal">{formatKm(activePoint.distanceKm)}</span> ·{' '}
                <span className="text-foreground">{fmt(activePoint.altitude, 0)} m</span> ·{' '}
                {fmt(activePoint.lat, 4)}° N {fmt(activePoint.lon, 4)}° E
              </span>
            ) : (
              <span className="text-muted-foreground">
                Survolez le profil ou la ligne sur le globe : distance, altitude et coordonnées du curseur. Cliquez
                pour épingler.
              </span>
            )}
          </div>

          <p className="mt-1.5 font-mono text-[8.5px] leading-snug text-muted-foreground/75">
            {stats.sampleCount} points tous les {fmt(stats.sampleSpacingMeters, 0)} m · niveau L{stats.terrainLevel} du
            MNT ArcGIS World Elevation 3D · pente max {formatSlope(stats.maxSlopePct)} à{' '}
            {formatKm(stats.maxSlopeDistanceKm)} · altitudes réelles (l’exagération visuelle n’affecte pas le profil).
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={onClear} className={ACTION_CLASS}>
              <Eraser className="size-3" aria-hidden />
              Effacer
            </button>
            <button type="button" onClick={exportCsv} className={ACTION_CLASS}>
              <Download className="size-3" aria-hidden />
              CSV
            </button>
            <button type="button" onClick={exportPng} className={ACTION_CLASS}>
              <ImageDown className="size-3" aria-hidden />
              PNG
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
