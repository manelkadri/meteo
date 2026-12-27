import type { BBox } from '@/shared/grid'
import { HOUR_MS, imageUrl } from './satellite'

/**
 * Lightning seen by the Lightning Imager of the satellite Meteosat, day and night. Each image counts the flashes of
 * five minutes: twelve of them are added to cover the hour that ends at the selected one, like the rain.
 */
export interface ObservedFlashes extends BBox {
  /** End of the hour, in epoch milliseconds. */
  instant: number
  width: number
  height: number
  /** Flashes of the hour that lit each pixel. Rows follow the map. */
  counts: Uint16Array
  /** Highest count of the area. */
  highest: number
}

const FLASH_AREA = { layer: 'mtg_fd:li_afa', style: '', format: 'image/png' } as const
const IMAGE_MS = 5 * 60_000
/** The instrument sees blocks of about 5 km. */
const REDUCTION = 2

export function flashImages(area: BBox, instant: number): string[] {
  return Array.from({ length: HOUR_MS / IMAGE_MS }, (_, i) => imageUrl(FLASH_AREA, area, instant - i * IMAGE_MS, REDUCTION))
}

/** Sum of the red, green and blue of the colours of the images, and the number of flashes it stands for. */
const COUNTS = [
  [699, 1],
  [650, 3.2],
  [599, 5.1],
  [538, 7.1],
  [482, 9.1],
  [433, 11],
  [381, 12.8],
  [293, 15],
  [239, 17.2],
  [204, 18.9],
  [163, 20],
] as const

const countOf = Float32Array.from({ length: 766 }, (_, light) => {
  const next = COUNTS.findIndex(([limit]) => light >= limit)
  if (next < 0) return COUNTS[COUNTS.length - 1][1]
  if (next === 0) return COUNTS[0][1]
  const [[lightAbove, countAbove], [lightBelow, countBelow]] = [COUNTS[next - 1], COUNTS[next]]
  return countAbove + ((lightAbove - light) / (lightAbove - lightBelow)) * (countBelow - countAbove)
})

export function addFlashes({ west, south, east, north }: BBox, instant: number, images: ImageData[]): ObservedFlashes {
  const { width, height } = images[0]
  const counts = new Uint16Array(width * height)
  let highest = 0
  for (const { data } of images) {
    for (let i = 0; i < counts.length; i++) {
      // The edge of a flash is half transparent: it is not one more flash.
      if (data[i * 4 + 3] < 128) continue
      counts[i] += Math.round(countOf[data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]])
      if (counts[i] > highest) highest = counts[i]
    }
  }
  return { west, south, east, north, instant, width, height, counts, highest }
}

export interface FlashCluster {
  /** Centre of the flashes, from 0 to 1 across the area. */
  x: number
  y: number
  count: number
}

/** Flashes gathered in blocks, one symbol each, placed where most of them were seen. */
export function clusterFlashes({ width, height, counts }: ObservedFlashes, blocksAcross: number): FlashCluster[] {
  const size = Math.max(1, width / blocksAcross)
  const blocks = new Map<number, { x: number; y: number; weight: number; count: number }>()
  for (let i = 0; i < counts.length; i++) {
    const count = counts[i]
    if (!count) continue
    const x = i % width
    const y = Math.floor(i / width)
    const key = Math.floor(y / size) * 10_000 + Math.floor(x / size)
    const block = blocks.get(key) ?? { x: 0, y: 0, weight: 0, count: 0 }
    block.x += (x + 0.5) * count
    block.y += (y + 0.5) * count
    block.weight += count
    block.count = Math.max(block.count, count)
    blocks.set(key, block)
  }
  return [...blocks.values()].map(({ x, y, weight, count }) => ({ x: x / weight / width, y: y / weight / height, count }))
}
