/** Same number between 0 and 1 for the same lattice point: the pattern never changes between visits. */
function hash(x: number, y: number, seed: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
  return value - Math.floor(value)
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Smooth noise that repeats after each period, so that the image can be tiled. */
function valueNoise(x: number, y: number, periodX: number, periodY: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = smooth(x - x0)
  const ty = smooth(y - y0)
  const at = (dx: number, dy: number) => hash((x0 + dx) % periodX, (y0 + dy) % periodY, seed)
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * tx
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * tx
  return top + (bottom - top) * ty
}

/**
 * Tileable cloud pattern, `size` × `size`, values from 0 to 1. Values are spread evenly: keeping
 * those above 1 − c covers exactly the share c of the image. `stretch` draws out the shapes.
 */
export function cloudNoise(size: number, stretch: number, seed: number): Float32Array {
  const raw = new Float32Array(size * size)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let amplitude = 1
      for (let octave = 0; octave < 6; octave++) {
        const periodY = 4 * 2 ** octave
        const periodX = Math.max(1, Math.round(periodY / stretch))
        const x = (px / size) * periodX
        const y = (py / size) * periodY
        raw[py * size + px] += amplitude * valueNoise(x, y, periodX, periodY, seed + octave)
        amplitude *= 0.52
      }
    }
  }
  const ranks = Uint32Array.from(raw.keys()).sort((a, b) => raw[a] - raw[b])
  const even = new Float32Array(raw.length)
  ranks.forEach((pixel, rank) => (even[pixel] = rank / (raw.length - 1)))
  return even
}
