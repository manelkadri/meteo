import 'server-only'
import { ApiError } from '@/shared/errors'
import { FRENCH_HAZARDS, type FrenchWarning, type Vigilance, type VigilanceLevel } from '@/shared/vigilance'
import { MemoryCache } from '../cache/memory-cache'
import { fetchJson, fetchText } from '../http/fetch-json'

/**
 * Open files of Météo-France, published on data.gouv.fr (Licence Ouverte). A bulletin is there less than a minute
 * after it is issued, in a folder named after its time.
 */
const FILES = 'https://meteofrance.s3.sbg.io.cloud.ovh.net'
const ROOT = 'data/vigilance/metropole/'

export const VIGILANCE_TTL_SECONDS = 5 * 60
/** An older bulletin is better than none: the interface always says when it was issued. */
const STALE_MS = 3 * 60 * 60 * 1000

const DAY_MS = 24 * 60 * 60 * 1000

const cache = new MemoryCache<Vigilance>(VIGILANCE_TTL_SECONDS * 1000, 1, STALE_MS)

interface RawSteps {
  begin_time: string
  end_time: string
  color_id: number
}

interface RawBulletin {
  product: {
    update_time: string
    periods: {
      begin_validity_time: string
      end_validity_time: string
      text_items?: { text?: string[] }
      timelaps: {
        domain_ids: {
          domain_id: string
          phenomenon_items: { phenomenon_id: string; phenomenon_max_color_id: number; timelaps_items: RawSteps[] }[]
        }[]
      }
    }[]
  }
}

/** The folders are in the order of time: the last map is the one in force. */
async function findLatest(): Promise<string> {
  const yesterday = new Date(Date.now() - DAY_MS).toISOString().slice(0, 10).replaceAll('-', '/')
  const query = new URLSearchParams({ 'list-type': '2', prefix: ROOT, 'start-after': `${ROOT}${yesterday}/` })
  const listing = await fetchText(`${FILES}/?${query}`, { timeoutMs: 8_000 })
  const latest = [...listing.matchAll(/<Key>([^<]+\/CDP_CARTE_EXTERNE\.json)<\/Key>/g)].at(-1)
  if (!latest) throw new ApiError('unavailable', 'Aucun bulletin de vigilance récent.')
  return `${FILES}/${latest[1]}`
}

const isWarning = (color: number): color is VigilanceLevel => color >= 2 && color <= 4

/** "33" is a department, "3310" its coast, "FRA" the whole country. */
const departmentOf = (domain: string) => /^(\d\d|2[AB])(10)?$/.exec(domain)?.[1]

function readWarnings({ product }: RawBulletin): FrenchWarning[] {
  const warnings = product.periods.flatMap((period) =>
    period.timelaps.domain_ids.flatMap(({ domain_id, phenomenon_items }) =>
      phenomenon_items.flatMap(({ phenomenon_id, phenomenon_max_color_id, timelaps_items }) => {
        const department = departmentOf(domain_id)
        const hazard = FRENCH_HAZARDS[Number(phenomenon_id) - 1]
        if (!department || !hazard) return []
        // Floods come without hours: they hold for the whole period.
        const steps = timelaps_items.length
          ? timelaps_items
          : [
              {
                begin_time: period.begin_validity_time,
                end_time: period.end_validity_time,
                color_id: phenomenon_max_color_id,
              },
            ]
        return steps.flatMap(({ begin_time, end_time, color_id }): FrenchWarning[] =>
          isWarning(color_id)
            ? [{ department, hazard, level: color_id, from: Date.parse(begin_time), to: Date.parse(end_time) }]
            : [],
        )
      }),
    ),
  )
  return joinSteps(warnings)
}

/** Each day is described on its own: a warning that goes on past midnight becomes a single one again. */
function joinSteps(warnings: FrenchWarning[]): FrenchWarning[] {
  const joined: FrenchWarning[] = []
  for (const warning of warnings.toSorted((a, b) => a.from - b.from)) {
    const previous = joined.findLast(
      ({ department, hazard }) => department === warning.department && hazard === warning.hazard,
    )
    if (previous && previous.level === warning.level && previous.to >= warning.from) {
      previous.to = Math.max(previous.to, warning.to)
    } else {
      joined.push({ ...warning })
    }
  }
  return joined
}

/** Bulletin in force. */
export function getVigilance(): Promise<Vigilance> {
  return cache.getOrLoad('latest', async () => {
    const raw = await fetchJson<RawBulletin>(await findLatest(), { timeoutMs: 10_000 })
    const periods = raw.product?.periods
    if (!periods?.length) throw new ApiError('parse', 'Bulletin de vigilance illisible.')
    return {
      issuedAt: Date.parse(raw.product.update_time),
      from: Date.parse(periods[0].begin_validity_time),
      to: Date.parse(periods[periods.length - 1].end_validity_time),
      summary: (periods[0].text_items?.text ?? []).map((line) => line.trim()).filter(Boolean),
      warnings: readWarnings(raw),
    }
  })
}
