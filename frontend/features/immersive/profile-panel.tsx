'use client'

import { useId, type PointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { areaPath, linePath, niceScale } from '@/frontend/domain/chart'
import { AGGREGATE_COLOR, CHART_COLORS, CHART_INK } from '@/frontend/domain/chart-colors'
import { lineLengthKm, type TopographicProfile } from '@/frontend/domain/topographic-profile'
import { useLanguage } from '@/frontend/language/language-context'
import { Button, IconButton } from '@/frontend/ui/button'
import { Failure, Loading } from '@/frontend/ui/feedback'
import { useWorkspace } from '@/frontend/workspace/workspace-context'
import { exportProfileCsv, exportProfilePng } from './profile-export'
import type { ProfileTool } from './use-profile'

export function ProfilePanel({ tool }: { tool: ProfileTool }) {
  const { text, formatKm } = useLanguage()
  const words = text.profile
  const titleId = useId()
  const { result, vertices, compute, clear } = tool
  return (
    <section
      aria-labelledby={titleId}
      className="absolute bottom-7 left-3 max-h-[calc(100%-2.5rem)] w-96 max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-lg bg-surface/95 p-3 shadow-float"
    >
      <header className="flex items-start justify-between gap-2">
        <h2 id={titleId} className="text-sm font-semibold">
          {words.title}
        </h2>
        <IconButton label={words.close} icon={<X />} onClick={tool.toggle} className="-mr-1 -mt-1" />
      </header>

      {result.status === 'drawing' && <Drawing tool={tool} />}
      {result.status === 'sampling' && <Loading>{text.loading.altitudes(formatKm(lineLengthKm(vertices)))}</Loading>}
      {result.status === 'failed' && (
        <div className="mt-1 space-y-2">
          <Failure title={words.failed} message={words.reasons[result.reason]} onRetry={() => void compute()} />
          <Button onClick={clear}>{words.clearLine}</Button>
        </div>
      )}
      {result.status === 'ready' && <Result tool={tool} profile={result.profile} />}
    </section>
  )
}

function Drawing({ tool: { vertices, compute, clear } }: { tool: ProfileTool }) {
  const { text, formatCoordinates, formatKm } = useLanguage()
  const words = text.profile
  return (
    <>
      <p className="mt-0.5 text-xs text-ink-2">{words.hint}</p>
      {vertices.length > 0 && (
        <ol className="mt-2 max-h-28 overflow-y-auto text-xs tabular-nums">
          {vertices.map(({ lng, lat }, index) => (
            <li key={index} className="flex justify-between border-t border-line-soft py-1">
              <span className="text-ink-2">{words.point(index + 1)}</span>
              {formatCoordinates(lng, lat)}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-2.5 flex items-center gap-2">
        <Button variant="primary" disabled={vertices.length < 2} onClick={() => void compute()}>
          {words.compute}
        </Button>
        <Button disabled={vertices.length === 0} onClick={clear}>
          {words.clear}
        </Button>
        <span className="ml-auto text-xs tabular-nums text-ink-2">
          {vertices.length > 1 && formatKm(lineLengthKm(vertices))}
        </span>
      </div>
    </>
  )
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-2xs text-ink-3">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  )
}

function Result({ tool, profile }: { tool: ProfileTool; profile: TopographicProfile }) {
  const { notify } = useWorkspace()
  const language = useLanguage()
  const { text, formatKm, formatQuantity, formatSlope } = language
  const words = text.profile
  const { steepest } = profile

  async function exportPng() {
    try {
      await exportProfilePng(profile, language)
    } catch (error) {
      console.warn('Export du profil', error)
      notify(text.notices.profileExportFailed)
    }
  }

  return (
    <>
      <dl className="mt-1.5 grid grid-cols-4 gap-x-3 gap-y-1.5">
        <Figure label={words.distance}>{formatKm(profile.distanceKm)}</Figure>
        <Figure label={words.lowest}>{formatQuantity(profile.lowest.altitude, 'm')}</Figure>
        <Figure label={words.highest}>{formatQuantity(profile.highest.altitude, 'm')}</Figure>
        <Figure label={words.mean}>{formatQuantity(profile.meanAltitude, 'm')}</Figure>
        <Figure label={words.ascent}>{formatQuantity(profile.ascent, 'm')}</Figure>
        <Figure label={words.descent}>{formatQuantity(profile.descent, 'm')}</Figure>
        <Figure label={words.meanSlope}>{formatSlope(profile.meanSlope)}</Figure>
        <Figure label={words.maxSlope}>{formatSlope(steepest.slope)}</Figure>
      </dl>
      <ProfileChart tool={tool} profile={profile} />
      <p className="mt-1.5 text-2xs text-ink-3">
        {words.note(formatQuantity(profile.spacingMeters, 'm'), formatKm(steepest.distanceKm))}
      </p>
      <div className="mt-2.5 flex gap-2">
        <Button onClick={() => exportProfileCsv(profile, language)}>{words.csv}</Button>
        <Button onClick={() => void exportPng()}>{words.png}</Button>
        <Button onClick={tool.clear} className="ml-auto">
          {words.clear}
        </Button>
      </div>
    </>
  )
}

const WIDTH = 360
const HEIGHT = 150
const LEFT = 38
const RIGHT = 6
const TOP = 16
const BOTTOM = HEIGHT - 18

/** Hover to read a point, here or on the globe. Click to keep it. */
function ProfileChart({ tool, profile }: { tool: ProfileTool; profile: TopographicProfile }) {
  const { text, formatCoordinates, formatKm, formatNumber, formatQuantity } = useLanguage()
  const { points, distanceKm, highest, lowest } = profile
  const altitudes = points.map((point) => point.altitude)
  const scale = niceScale(altitudes, { count: 3 })
  const last = points.length - 1
  const x = (index: number) => LEFT + (index / last) * (WIDTH - LEFT - RIGHT)
  const y = (value: number) => BOTTOM - ((value - scale.min) / (scale.max - scale.min)) * (BOTTOM - TOP)
  const read = tool.focus === null ? null : points[tool.focus]

  function indexAt(event: PointerEvent<SVGElement>): number {
    const box = event.currentTarget.getBoundingClientRect()
    const position = ((event.clientX - box.left) / box.width) * WIDTH
    return Math.max(0, Math.min(last, Math.round(((position - LEFT) / (WIDTH - LEFT - RIGHT)) * last)))
  }

  return (
    <figure className="mt-2.5">
      <figcaption className="flex min-h-4 justify-between text-xs tabular-nums">
        {read ? (
          <>
            <span className="font-medium">
              {formatKm(read.distanceKm)}, {formatQuantity(read.altitude, 'm')}
            </span>
            <span className="text-ink-2">{formatCoordinates(read.lng, read.lat)}</span>
          </>
        ) : (
          <span className="text-ink-2">{text.profile.readHint}</span>
        )}
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-1 block w-full touch-pan-y select-none text-[11px] tabular-nums"
        role="img"
        aria-label={text.profile.chart(formatQuantity(lowest.altitude, 'm'), formatQuantity(highest.altitude, 'm'))}
        onPointerMove={(event) => tool.hover(indexAt(event))}
        onPointerLeave={() => tool.hover(null)}
        onPointerDown={(event) => tool.pin(indexAt(event))}
      >
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === scale.min ? CHART_INK.axis : CHART_INK.grid}
            />
            <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" fill={CHART_INK.label}>
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((share) => (
          <text
            key={share}
            x={LEFT + share * (WIDTH - LEFT - RIGHT)}
            y={HEIGHT - 4}
            textAnchor={share === 0 ? 'start' : share === 1 ? 'end' : 'middle'}
            fill={CHART_INK.label}
          >
            {formatQuantity(distanceKm * share, 'km', distanceKm < 10 ? 1 : 0)}
          </text>
        ))}

        <path d={areaPath(altitudes, x, y, BOTTOM)} fill={CHART_COLORS.blue} fillOpacity={0.14} />
        <path d={linePath(altitudes, x, y)} fill="none" stroke={CHART_COLORS.blue} strokeWidth={2} strokeLinejoin="round" />
        <text
          x={x(highest.index)}
          y={y(highest.altitude) - 6}
          textAnchor={x(highest.index) > WIDTH - 40 ? 'end' : x(highest.index) < LEFT + 30 ? 'start' : 'middle'}
          fill={AGGREGATE_COLOR}
        >
          {formatQuantity(highest.altitude, 'm')}
        </text>

        {read && tool.focus !== null && (
          <>
            <line x1={x(tool.focus)} x2={x(tool.focus)} y1={TOP} y2={BOTTOM} stroke={CHART_INK.label} />
            {read.altitude !== null && (
              <circle cx={x(tool.focus)} cy={y(read.altitude)} r={5} fill={CHART_COLORS.blue} stroke={CHART_INK.ring} strokeWidth={2} />
            )}
          </>
        )}
      </svg>
    </figure>
  )
}
