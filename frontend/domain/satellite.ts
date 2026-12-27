import type { BBox } from '@/shared/grid'
import { sunDirection } from './astronomy'
import type { LayerId } from './layers'
import { fadeAt, latitudeAt, mercatorX, mercatorY } from './projection'

/**
 * Clouds seen by the European satellite Meteosat, above the point 0° N, 0° E. Three images of the same hour are
 * combined: the photo by day, the heat by night (it does not see the lights of the cities), and the height of the
 * top of the clouds, which also tells the clouds from the snow.
 */
export interface ObservedSky extends BBox {
  /** Hour of the images, in epoch milliseconds. */
  instant: number
  width: number
  height: number
  /** Four bytes per pixel: cover of the low, middle and high clouds, then their brightness. Rows follow the map. */
  pixels: Uint8Array<ArrayBuffer>
  /** Height of the top of the clouds, 255 for `HIGHEST_TOP`. Coarser than the pixels. */
  tops: { width: number; height: number; values: Uint8Array<ArrayBuffer> }
}

/** Heights of the top of the clouds, in metres, for each layer. */
export const CLOUD_BANDS = {
  'clouds-low': [0, 3000],
  'clouds-mid': [3000, 8000],
  'clouds-high': [8000, 14_000],
} as const satisfies Partial<Record<LayerId, [from: number, to: number]>>
export type CloudLayerId = keyof typeof CLOUD_BANDS
/** Order of the levels in the pixels of an observed sky. */
export const CLOUD_LEVELS = Object.keys(CLOUD_BANDS) as CloudLayerId[]
export const HIGHEST_TOP = 16_000

export const HOUR_MS = 3_600_000

type Product = 'photo' | 'infrared' | 'tops'

const SERVICE = 'https://view.eumetsat.int/geoserver/wms'
const PRODUCTS: Record<Product, { layer: string; style: string; format: string }> = {
  photo: { layer: 'mtg_fd:rgb_geocolour', style: '', format: 'image/jpeg' },
  infrared: { layer: 'mtg_fd:ir105_hrfi', style: 'mtg_fd:mtg_fd_ir105_hrfi_grayscale', format: 'image/jpeg' },
  tops: { layer: 'msg_fes:cth', style: '', format: 'image/png' },
}

const WORLD_METRES = 40_075_017
/** The satellite does not see finer, once the stretch of the map is counted. */
const FINEST_PIXEL = 1400 / WORLD_METRES
const MAX_PIXELS = 1_100_000
/** Pixels of the photo for one pixel of height. */
const TOPS_REDUCTION = 3

/** Sine of the height of the sun under which only the heat is used, and above which only the photo is. */
const TWILIGHT = [Math.sin((5 * Math.PI) / 180), Math.sin((12 * Math.PI) / 180)] as const

/** Beyond this angle from the point under the satellite, the Earth is seen too much from the side. */
const HORIZON = Math.cos((72 * Math.PI) / 180)

/** True when the whole area is in sight, at an hour that has already come. Only full hours are free to use. */
export function canBeObserved({ west, south, east, north }: BBox, instant: number, now: number): boolean {
  if (instant > now || instant % HOUR_MS !== 0) return false
  return [west, east].every((lng) =>
    [south, north].every((lat) => Math.cos((lat * Math.PI) / 180) * Math.cos((lng * Math.PI) / 180) > HORIZON),
  )
}

/** Images needed for an area at one hour, with their addresses. */
export function skyImages(area: BBox, instant: number): Partial<Record<Product, string>> {
  const span = {
    x: mercatorX(area.east) - mercatorX(area.west),
    y: mercatorY(area.south) - mercatorY(area.north),
  }
  const pixel = Math.max(FINEST_PIXEL, Math.sqrt((span.x * span.y) / MAX_PIXELS))
  const size = { width: Math.ceil(span.x / pixel), height: Math.ceil(span.y / pixel) }
  const reduced = {
    width: Math.max(2, Math.round(size.width / TOPS_REDUCTION)),
    height: Math.max(2, Math.round(size.height / TOPS_REDUCTION)),
  }
  const { lowest, highest } = sunRange(area, instant)
  return {
    ...(highest > TWILIGHT[0] && { photo: imageUrl('photo', area, instant, size) }),
    ...(lowest < TWILIGHT[1] && { infrared: imageUrl('infrared', area, instant, size) }),
    tops: imageUrl('tops', area, instant, reduced),
  }
}

function imageUrl(product: Product, area: BBox, instant: number, size: { width: number; height: number }): string {
  const { layer, style, format } = PRODUCTS[product]
  const metresX = (lng: number) => ((mercatorX(lng) - 0.5) * WORLD_METRES).toFixed(0)
  const metresY = (lat: number) => ((0.5 - mercatorY(lat)) * WORLD_METRES).toFixed(0)
  return `${SERVICE}?${new URLSearchParams({
    service: 'WMS',
    version: '1.3.0',
    request: 'GetMap',
    layers: layer,
    styles: style,
    format,
    transparent: String(product === 'tops'),
    crs: 'EPSG:3857',
    bbox: [metresX(area.west), metresY(area.south), metresX(area.east), metresY(area.north)].join(','),
    width: String(size.width),
    height: String(size.height),
    time: new Date(instant).toISOString(),
  })}`
}

/** Sine of the height of the sun, lowest and highest over the area. */
function sunRange(area: BBox, instant: number) {
  const [x, y, z] = sunDirection(instant)
  let lowest = 1
  let highest = -1
  for (let i = 0; i <= 4; i++) {
    const lat = ((area.south + ((area.north - area.south) * i) / 4) * Math.PI) / 180
    for (let j = 0; j <= 4; j++) {
      const lng = ((area.west + ((area.east - area.west) * j) / 4) * Math.PI) / 180
      const sine = Math.cos(lat) * (Math.cos(lng) * x + Math.sin(lng) * y) + Math.sin(lat) * z
      lowest = Math.min(lowest, sine)
      highest = Math.max(highest, sine)
    }
  }
  return { lowest, highest }
}

/** Colours of the image of heights, from the lowest clouds to the highest, one every 320 m. */
const TOP_COLORS =
  '010001 2b120d 4b1e0d 672f00 8d2018 b1003f c70078 c000c0 ae00ce 9500dd 6f00ee 0000ff 0052ff 0077ff 0093ff 00acff ' +
  '00c3ff 00d9ff 00edff 00ffff 00f2d6 00e4a2 00d364 00c000 45c900 66d100 83d900 9de100 b6e900 cff100 e7f800 ffff00 ' +
  'ffe800 ffd000 ffb800 ff9f00 ff8400 ff6700 ff4500 fe0000 ef4f32 dc7056'
const TOPS = TOP_COLORS.split(' ').map((hex, index) => {
  const value = parseInt(hex, 16)
  return { r: value >> 16, g: (value >> 8) & 255, b: value & 255, metres: (index + 1) * 320 }
})
const GREY_TOP = 14_000
/** Squared distance to the nearest colour above which a pixel is a blend of two clouds: its height is unknown. */
const BLEND = 30 ** 2

const topsByColor = new Map<number, number>()

/** Height of a colour in metres, or NaN for a colour of the edge between two clouds. */
function topOf(r: number, g: number, b: number): number {
  const color = (r << 16) | (g << 8) | b
  const known = topsByColor.get(color)
  if (known !== undefined) return known
  let distance = BLEND
  let metres = r > 150 && r === g && g === b ? GREY_TOP : Number.NaN
  for (const top of TOPS) {
    const d = (top.r - r) ** 2 + (top.g - g) ** 2 + (top.b - b) ** 2
    if (d < distance) {
      distance = d
      metres = top.metres
    }
  }
  topsByColor.set(color, metres)
  return metres
}

/** Mean over the 3 x 3 neighbours, several times over. */
function soften(values: Float32Array, width: number, height: number, passes: number) {
  const line = new Float32Array(values.length)
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        line[i] = (values[x > 0 ? i - 1 : i] + values[i] + values[x < width - 1 ? i + 1 : i]) / 3
      }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        values[i] = (line[y > 0 ? i - width : i] + line[i] + line[y < height - 1 ? i + width : i]) / 3
      }
    }
  }
}

/** Share of the low, middle and high clouds in each pixel of the image of heights, and the height itself. */
function readTops({ data, width, height }: ImageData) {
  const bands = Object.values(CLOUD_BANDS)
  const shares = bands.map(() => new Float32Array(width * height))
  const cloudy = new Float32Array(width * height)
  const known = new Float32Array(width * height)
  const metres = new Float32Array(width * height)
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue
    cloudy[i] = 1
    const top = topOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    // The neighbours will give its height.
    if (Number.isNaN(top)) continue
    const band = bands.findIndex(([, to]) => top <= to)
    shares[band < 0 ? bands.length - 1 : band][i] = 1
    known[i] = 1
    metres[i] = top
  }
  for (const field of [...shares, cloudy, known, metres]) soften(field, width, height, 2)
  for (const share of shares) {
    for (let i = 0; i < share.length; i++) {
      share[i] = known[i] > 0.001 ? (share[i] / known[i]) * cloudy[i] : cloudy[i] / shares.length
    }
  }
  // Neighbouring clouds can be kilometres apart in height: a gentle slope looks better than a cliff.
  for (const field of [known, metres]) soften(field, width, height, 4)
  const values = Uint8Array.from(metres, (value, i) => (known[i] > 0.001 ? (value / known[i] / HIGHEST_TOP) * 255 : 0))
  return { shares, tops: { width, height, values } }
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** 256 values of a curve, so that a million pixels only read a table. */
const curve = (at: (level: number) => number) => Float32Array.from({ length: 256 }, (_, level) => at(level))

/** By day the ground and the sea always lack one colour, clouds have the three. */
const PHOTO_COVER = curve((level) => smoothstep(72, 172, level))
const PHOTO_LIGHT = curve((level) => 0.6 + 0.4 * smoothstep(90, 215, level))
/** By night the colder a cloud, the brighter. Low clouds are as warm as the ground: only their mask shows them. */
const HEAT_COVER = curve((level) => 0.65 + 0.35 * smoothstep(80, 170, level))
const HEAT_LIGHT = curve((level) => 0.72 + 0.28 * smoothstep(50, 165, level))
/** The lower the sun, the darker the photo: how much it is brightened, by sine of the height of the sun in hundredths. */
const EXPOSURE = Float32Array.from({ length: 101 }, (_, sine) => 1 + 0.45 * (1 - smoothstep(0.1, 0.32, sine / 100)))

/** Where the pixels of one axis fall in the coarser image of heights. */
function reducedAxis(size: number, reduced: number) {
  const index = new Int32Array(size)
  const weight = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const position = Math.max(0, Math.min(reduced - 1.001, ((i + 0.5) / size) * reduced - 0.5))
    index[i] = Math.floor(position)
    weight[i] = position - index[i]
  }
  return { index, weight }
}

/** Keeps the clouds of the images, without the ground, and sorts them by height. */
export function composeSky(area: BBox, instant: number, images: Partial<Record<Product, ImageData>>): ObservedSky {
  const { photo, infrared, tops: heights } = images
  const picture = photo ?? infrared
  if (!picture || !heights) throw new Error('Image satellite incomplète')
  const { width, height } = picture
  const { shares, tops } = readTops(heights)
  const [low, mid, high] = shares
  const pixels = new Uint8Array(width * height * 4)

  const [sunX, sunY, sunZ] = sunDirection(instant)
  const towards = Float32Array.from({ length: width }, (_, x) => {
    const lng = ((area.west + ((area.east - area.west) * (x + 0.5)) / width) * Math.PI) / 180
    return Math.cos(lng) * sunX + Math.sin(lng) * sunY
  })
  const fade = Float32Array.from({ length: width }, (_, x) => fadeAt((x + 0.5) / width))
  const across = reducedAxis(width, tops.width)
  const down = reducedAxis(height, tops.height)

  for (let y = 0; y < height; y++) {
    const lat = (latitudeAt(area, (y + 0.5) / height) * Math.PI) / 180
    const cosine = Math.cos(lat)
    const sine = Math.sin(lat) * sunZ
    const edge = fadeAt((y + 0.5) / height)
    const row = down.index[y] * tops.width
    const v = down.weight[y]
    for (let x = 0; x < width; x++) {
      const a = row + across.index[x]
      const c = a + tops.width
      const u = across.weight[x]
      const [wa, wb, wc, wd] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
      const l = low[a] * wa + low[a + 1] * wb + low[c] * wc + low[c + 1] * wd
      const m = mid[a] * wa + mid[a + 1] * wb + mid[c] * wc + mid[c + 1] * wd
      const h = high[a] * wa + high[a + 1] * wb + high[c] * wc + high[c + 1] * wd
      const cloudy = l + m + h
      if (cloudy < 0.1) continue

      const i = (y * width + x) * 4
      const sun = cosine * towards[x] + sine
      let day = photo ? 1 : 0
      if (photo && infrared) day = smoothstep(TWILIGHT[0], TWILIGHT[1], sun)
      let cover = 0
      let light = 0
      if (photo && day > 0) {
        const exposure = EXPOSURE[Math.max(0, (sun * 100) | 0)]
        const r = photo.data[i] * exposure
        const g = photo.data[i + 1] * exposure
        const b = photo.data[i + 2] * exposure
        cover += day * PHOTO_COVER[Math.min(255, r, g, b) | 0]
        light += day * PHOTO_LIGHT[Math.min(255, (r + g + b) / 3) | 0]
      }
      if (infrared && day < 1) {
        const level = infrared.data[i]
        cover += (1 - day) * HEAT_COVER[level]
        light += (1 - day) * HEAT_LIGHT[level]
      }
      const kept = (cover * smoothstep(0.1, 0.7, cloudy) * edge * fade[x] * 255) / cloudy
      pixels[i] = l * kept
      pixels[i + 1] = m * kept
      pixels[i + 2] = h * kept
      pixels[i + 3] = light * 255
    }
  }
  return { ...pickBounds(area), instant, width, height, pixels, tops }
}

const pickBounds = ({ west, south, east, north }: BBox): BBox => ({ west, south, east, north })
