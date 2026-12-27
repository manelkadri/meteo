import { addFlashes, flashImages, type ObservedFlashes } from '@/frontend/domain/lightning'
import { composeSky, HOUR_MS, skyImages, type ObservedSky } from '@/frontend/domain/satellite'
import type { BBox } from '@/shared/grid'

/** Like the map tiles, the images of the satellite come straight from their source, without the server. */

const TIMEOUT_MS = 25_000
const RETRY_MS = 600
/** Images of one hour of lightning asked at the same time: the service is shared by everyone. */
const FLASH_REQUESTS = 4
/** Out of twelve. With more holes, the count of the hour would be wrong. */
const MAX_MISSING_FLASHES = 2

/** The service sometimes fails for a moment (502): the same request then works. */
async function request(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (response.status < 500) return response
  await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
  return fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
}

async function readImage(url: string): Promise<ImageData> {
  const response = await request(url)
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

/** Lightning seen by the satellite over an area during the hour before `instant`. */
export async function loadObservedFlashes(area: BBox, instant: number): Promise<ObservedFlashes> {
  const urls = flashImages(area, instant)
  const images: ImageData[] = []
  let missing = 0
  // While the end of the hour is not published, the hour is not complete: no need to ask for the rest.
  if (Date.now() - instant < HOUR_MS) images.push(await readImage(urls.shift()!))
  await Promise.all(
    Array.from({ length: FLASH_REQUESTS }, async () => {
      for (let url = urls.shift(); url; url = urls.shift()) {
        const image = await readImage(url).catch(() => null)
        if (image) images.push(image)
        else missing++
      }
    }),
  )
  if (missing > MAX_MISSING_FLASHES) throw new Error(`${missing} images d’éclairs manquent`)
  return addFlashes(area, instant, images)
}
