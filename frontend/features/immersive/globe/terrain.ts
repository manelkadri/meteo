import type { TerrainData, TerrainProvider } from 'cesium'
import { TERRAIN_TILES } from '@/frontend/domain/tiles'
import type { Globe } from './create-globe'

/** Pixels along one side of a Mapterhorn tile. */
const PIXELS = 512
/** Points along one side of a globe tile: a quarter of a Mapterhorn tile, pixel for pixel. */
const POINTS = PIXELS / 2 + 1
/** Finest zoom that covers the whole Earth. Above it, tiles exist only where a better survey does. */
const WORLD_ZOOM = 12
/** Decoded tiles kept in memory, 1 MB each: four globe tiles share one of them. */
const MAX_KEPT = 48
/** Beyond this the globe asks again later, so that places already left behind do not queue up. */
const MAX_DOWNLOADS = 12
/** Metres. The highest step measured at a joint is about 100 m, and more where two levels of detail meet. */
const MIN_SKIRT = 400

interface Tile {
  zoom: number
  x: number
  y: number
  /** Metres, row by row from the north-west corner. */
  heights: Float32Array
}

/** Relief of the globe, drawn from the same open data as the relief of the map. */
export async function loadTerrain({ library, widget }: Globe): Promise<TerrainProvider> {
  const tiles = new HeightTiles()
  if (!(await tiles.load(0, 0, 0))) throw new Error('Aucune donnée de relief')

  const provider = new library.CustomHeightmapTerrainProvider({
    width: POINTS,
    height: POINTS,
    tilingScheme: new library.WebMercatorTilingScheme(),
    callback: (x, y, level) => {
      if (tiles.busy) return undefined
      return tiles
        .find(Math.max(0, level - 1), level > 0 ? x >> 1 : x, level > 0 ? y >> 1 : y)
        .then((tile) => resample(tile, x, y, level))
        .finally(() => {
          // Frames are drawn on demand, and Cesium does not know about these downloads.
          if (!widget.isDestroyed()) widget.scene.requestRender()
        })
    },
  })
  const request = provider.requestTileGeometry.bind(provider)
  provider.requestTileGeometry = (...tile) => request(...tile)?.then(deepenSkirt)
  return provider
}

/**
 * Cesium hides the joints between tiles behind a vertical skirt, one step of the grid deep. On a cliff that is too
 * short: the dark sky shows through. There is no option for it, only this field, computed when the mesh is made.
 */
function deepenSkirt(data: TerrainData): TerrainData {
  let skirt = 0
  return Object.defineProperty(data, '_skirtHeight', {
    get: () => skirt,
    set: (metres: number) => (skirt = Math.max(metres, MIN_SKIRT)),
  })
}

class HeightTiles {
  private readonly tiles = new Map<string, Promise<Tile | null>>()
  private downloads = 0

  get busy() {
    return this.downloads >= MAX_DOWNLOADS
  }

  /** Null where the tile does not exist. */
  load(zoom: number, x: number, y: number): Promise<Tile | null> {
    const key = `${zoom}/${x}/${y}`
    const known = this.tiles.get(key)
    // Put back at the end of the map: the first key is always the one unused for the longest time.
    this.tiles.delete(key)
    const tile = known ?? this.download(zoom, x, y)
    this.tiles.set(key, tile)
    if (!known) {
      tile.catch(() => this.tiles.delete(key))
      if (this.tiles.size > MAX_KEPT) this.tiles.delete(this.tiles.keys().next().value!)
    }
    return tile
  }

  /** The tile, or the finest one that contains it. */
  async find(zoom: number, x: number, y: number): Promise<Tile> {
    if (zoom > WORLD_ZOOM) {
      // Where a tile is missing, all those inside it are too: no need to ask.
      const parent = await this.find(zoom - 1, x >> 1, y >> 1)
      return parent.zoom < zoom - 1 ? parent : ((await this.load(zoom, x, y)) ?? parent)
    }
    const tile = await this.load(zoom, x, y)
    if (tile) return tile
    if (zoom === 0) throw new Error('Aucune donnée de relief')
    return this.find(zoom - 1, x >> 1, y >> 1)
  }

  private async download(zoom: number, x: number, y: number): Promise<Tile | null> {
    this.downloads++
    try {
      const response = await fetch(TERRAIN_TILES.replace('{z}/{x}/{y}', `${zoom}/${x}/${y}`))
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`Relief : réponse ${response.status}`)
      return { zoom, x, y, heights: await decode(await response.blob()) }
    } finally {
      this.downloads--
    }
  }
}

/** Terrarium encoding: the height is written in the red, green and blue of each pixel. */
async function decode(image: Blob): Promise<Float32Array> {
  const bitmap = await createImageBitmap(image, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const context = new OffscreenCanvas(PIXELS, PIXELS).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Image de relief illisible')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  const { data } = context.getImageData(0, 0, PIXELS, PIXELS)
  const heights = new Float32Array(PIXELS * PIXELS)
  for (let i = 0; i < heights.length; i++) {
    heights[i] = data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768
  }
  return heights
}

/** Heights of one globe tile, read in the part of the Mapterhorn tile it covers. */
function resample({ zoom, x: tileX, y: tileY, heights }: Tile, x: number, y: number, level: number): Float32Array {
  const parts = 2 ** (level - zoom)
  const size = PIXELS / parts
  const left = (x - tileX * parts) * size
  const top = (y - tileY * parts) * size
  const step = size / (POINTS - 1)
  /**
   * The value of a pixel is that of its centre, so the edge of a tile is half a pixel further than the last one:
   * the slope is carried on up to there. Neighbouring tiles then nearly meet, even on steep ground.
   */
  const before = (position: number) => Math.min(PIXELS - 2, Math.max(0, Math.floor(position)))

  const result = new Float32Array(POINTS * POINTS)
  for (let row = 0; row < POINTS; row++) {
    const v = top + row * step - 0.5
    const above = before(v)
    const down = v - above
    for (let column = 0; column < POINTS; column++) {
      const u = left + column * step - 0.5
      const west = before(u)
      const right = u - west
      const corner = above * PIXELS + west
      const upper = heights[corner] * (1 - right) + heights[corner + 1] * right
      const lower = heights[corner + PIXELS] * (1 - right) + heights[corner + PIXELS + 1] * right
      result[row * POINTS + column] = upper * (1 - down) + lower * down
    }
  }
  return result
}
