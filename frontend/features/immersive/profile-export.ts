import { areaPath, linePath, niceScale } from '@/frontend/domain/chart'
import { CHART_COLORS, CHART_INK } from '@/frontend/domain/chart-colors'
import { downloadBlob } from '@/frontend/domain/export-image'
import { formatNumber, formatQuantity } from '@/frontend/domain/format'
import type { TopographicProfile } from '@/frontend/domain/topographic-profile'

export function formatKm(value: number): string {
  return formatQuantity(value, 'km', value < 10 ? 2 : 1)
}

export function formatSlope(value: number): string {
  return `${value > 0 ? '+' : ''}${formatQuantity(value, '%', 1)}`
}

const fileName = ({ distanceKm }: TopographicProfile, extension: string) =>
  `profil-topographique-${distanceKm.toFixed(1)}km.${extension}`

export function exportProfileCsv(profile: TopographicProfile) {
  const rows = profile.points.map(({ distanceKm, lng, lat, altitude }) =>
    [distanceKm.toFixed(3), lng.toFixed(5), lat.toFixed(5), altitude?.toFixed(1) ?? ''].join(','),
  )
  const csv = ['distance_km,longitude,latitude,altitude_m', ...rows].join('\n')
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), fileName(profile, 'csv'))
}

const WIDTH = 1200
const HEIGHT = 600
const PLOT = { left: 90, right: WIDTH - 48, top: 130, bottom: HEIGHT - 120 }

/** Chart ready to be placed in a report. */
export async function exportProfilePng(profile: TopographicProfile) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponible')
  const write = (text: string, x: number, y: number, size: number, color: string, weight = 400) => {
    context.font = `${weight} ${size}px system-ui, sans-serif`
    context.fillStyle = color
    context.fillText(text, x, y)
  }

  const { points, distanceKm, highest, lowest, steepest } = profile
  const altitudes = points.map((point) => point.altitude)
  const scale = niceScale(altitudes, { count: 5 })
  const x = (index: number) => PLOT.left + (index / (points.length - 1)) * (PLOT.right - PLOT.left)
  const y = (value: number) => PLOT.bottom - ((value - scale.min) / (scale.max - scale.min)) * (PLOT.bottom - PLOT.top)

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, WIDTH, HEIGHT)
  write('Profil topographique', 48, 58, 26, '#1d1d1f', 600)
  write(
    `${formatKm(distanceKm)}, ${points.length} points tous les ${formatQuantity(profile.spacingMeters, 'm')}`,
    48,
    86,
    15,
    CHART_INK.label,
  )

  context.lineWidth = 1
  for (const tick of scale.ticks) {
    context.strokeStyle = tick === scale.min ? CHART_INK.axis : CHART_INK.grid
    context.beginPath()
    context.moveTo(PLOT.left, y(tick))
    context.lineTo(PLOT.right, y(tick))
    context.stroke()
    context.textAlign = 'right'
    write(formatQuantity(tick, 'm'), PLOT.left - 12, y(tick) + 5, 14, CHART_INK.label)
  }
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    context.textAlign = share === 0 ? 'left' : share === 1 ? 'right' : 'center'
    const position = PLOT.left + share * (PLOT.right - PLOT.left)
    write(formatQuantity(distanceKm * share, 'km', distanceKm < 10 ? 1 : 0), position, PLOT.bottom + 24, 14, CHART_INK.label)
  }

  context.fillStyle = CHART_COLORS.blue
  context.globalAlpha = 0.14
  context.fill(new Path2D(areaPath(altitudes, x, y, PLOT.bottom)))
  context.globalAlpha = 1
  context.strokeStyle = CHART_COLORS.blue
  context.lineWidth = 3
  context.lineJoin = 'round'
  context.stroke(new Path2D(linePath(altitudes, x, y)))

  for (const [{ index, altitude }, offset] of [[highest, -14], [lowest, 26]] as const) {
    context.beginPath()
    context.arc(x(index), y(altitude), 6, 0, Math.PI * 2)
    context.fillStyle = CHART_COLORS.blue
    context.fill()
    context.lineWidth = 2
    context.strokeStyle = '#ffffff'
    context.stroke()
    context.textAlign = x(index) > WIDTH - 140 ? 'right' : x(index) < 160 ? 'left' : 'center'
    write(formatQuantity(altitude, 'm'), x(index), y(altitude) + offset, 15, '#1d1d1f', 600)
  }

  context.textAlign = 'left'
  write(
    `Dénivelé positif ${formatNumber(profile.ascent)} m, négatif ${formatNumber(profile.descent)} m. ` +
      `Pente moyenne ${formatSlope(profile.meanSlope)}, la plus forte ${formatSlope(steepest.slope)} à ${formatKm(steepest.distanceKm)}.`,
    48,
    HEIGHT - 52,
    16,
    '#1d1d1f',
  )
  write(
    'Altitudes ArcGIS World Elevation 3D (Esri et partenaires), sans exagération. MétéoGIS.',
    48,
    HEIGHT - 26,
    13,
    CHART_INK.label,
  )

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image vide')
  downloadBlob(blob, fileName(profile, 'png'))
}
