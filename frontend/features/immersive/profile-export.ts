import { areaPath, linePath, niceScale } from '@/frontend/domain/chart'
import { CHART_COLORS } from '@/frontend/domain/chart-colors'
import { downloadBlob } from '@/frontend/domain/export-image'
import type { TopographicProfile } from '@/frontend/domain/topographic-profile'
import type { Language } from '@/frontend/language/languages'

const fileName = ({ distanceKm }: TopographicProfile, { text }: Language, extension: string) =>
  `${text.profile.fileName}-${distanceKm.toFixed(1)}km.${extension}`

export function exportProfileCsv(profile: TopographicProfile, language: Language) {
  const rows = profile.points.map(({ distanceKm, lng, lat, altitude }) =>
    [distanceKm.toFixed(3), lng.toFixed(5), lat.toFixed(5), altitude?.toFixed(1) ?? ''].join(','),
  )
  const csv = ['distance_km,longitude,latitude,altitude_m', ...rows].join('\n')
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), fileName(profile, language, 'csv'))
}

const WIDTH = 1200
const HEIGHT = 600
const PLOT = { left: 90, right: WIDTH - 48, top: 130, bottom: HEIGHT - 120 }

/** A report is printed on white paper, whatever the theme on screen. */
const PAPER = { ground: '#ffffff', ink: '#1d1d1f', label: '#6e6e76', axis: '#c2c2c8', grid: '#e7e7ea' }

/** Chart ready to be placed in a report. */
export async function exportProfilePng(profile: TopographicProfile, language: Language) {
  const { text, formatKm, formatQuantity, formatSlope } = language
  const words = text.profile
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponible')
  const write = (line: string, x: number, y: number, size: number, color: string, weight = 400) => {
    context.font = `${weight} ${size}px system-ui, sans-serif`
    context.fillStyle = color
    context.fillText(line, x, y)
  }

  const { points, distanceKm, highest, lowest, steepest } = profile
  const altitudes = points.map((point) => point.altitude)
  const scale = niceScale(altitudes, { count: 5 })
  const x = (index: number) => PLOT.left + (index / (points.length - 1)) * (PLOT.right - PLOT.left)
  const y = (value: number) => PLOT.bottom - ((value - scale.min) / (scale.max - scale.min)) * (PLOT.bottom - PLOT.top)

  context.fillStyle = PAPER.ground
  context.fillRect(0, 0, WIDTH, HEIGHT)
  write(words.title, 48, 58, 26, PAPER.ink, 600)
  write(
    words.imagePoints(formatKm(distanceKm), points.length, formatQuantity(profile.spacingMeters, 'm')),
    48,
    86,
    15,
    PAPER.label,
  )

  context.lineWidth = 1
  for (const tick of scale.ticks) {
    context.strokeStyle = tick === scale.min ? PAPER.axis : PAPER.grid
    context.beginPath()
    context.moveTo(PLOT.left, y(tick))
    context.lineTo(PLOT.right, y(tick))
    context.stroke()
    context.textAlign = 'right'
    write(formatQuantity(tick, 'm'), PLOT.left - 12, y(tick) + 5, 14, PAPER.label)
  }
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    context.textAlign = share === 0 ? 'left' : share === 1 ? 'right' : 'center'
    const position = PLOT.left + share * (PLOT.right - PLOT.left)
    write(formatQuantity(distanceKm * share, 'km', distanceKm < 10 ? 1 : 0), position, PLOT.bottom + 24, 14, PAPER.label)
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
    context.strokeStyle = PAPER.ground
    context.stroke()
    context.textAlign = x(index) > WIDTH - 140 ? 'right' : x(index) < 160 ? 'left' : 'center'
    write(formatQuantity(altitude, 'm'), x(index), y(altitude) + offset, 15, PAPER.ink, 600)
  }

  context.textAlign = 'left'
  write(
    words.imageSlopes(
      formatQuantity(profile.ascent, 'm'),
      formatQuantity(profile.descent, 'm'),
      formatSlope(profile.meanSlope),
      formatSlope(steepest.slope),
      formatKm(steepest.distanceKm),
    ),
    48,
    HEIGHT - 52,
    16,
    PAPER.ink,
  )
  write(words.imageCredits, 48, HEIGHT - 26, 13, PAPER.label)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image vide')
  downloadBlob(blob, fileName(profile, language, 'png'))
}
