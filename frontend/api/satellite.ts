import { composeSky, skyImages, type ObservedSky } from '@/frontend/domain/satellite'
import type { BBox } from '@/shared/grid'

/** Like the map tiles, the images of the satellite come straight from their source, without the server. */

const TIMEOUT_MS = 25_000

async function readImage(url: string): Promise<ImageData> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  // An hour that is not published yet is answered with an error, or with a text that explains it.
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`Image satellite indisponible (${response.status})`)
  }
  // The colours are measures: they must not be adapted to the screen.
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas indisponible')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, context.canvas.width, context.canvas.height)
}

/** Clouds seen by the satellite over an area at one full hour. */
export async function loadObservedSky(area: BBox, instant: number): Promise<ObservedSky> {
  const entries = Object.entries(skyImages(area, instant))
  const images = await Promise.all(entries.map(async ([name, url]) => [name, await readImage(url)] as const))
  return composeSky(area, instant, Object.fromEntries(images))
}
