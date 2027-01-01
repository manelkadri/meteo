import 'server-only'
import { readBlock, type Cell, type Slice } from '../files/open-file'
import { WAVES } from './file-models'

const { folder, grid, cellAt } = WAVES

/** Height of the cells of sea in the file of the relief. */
const SEA = -999

const sliceAround = (values: number[], margin: number, size: number): Slice => ({
  start: Math.max(0, Math.min(...values) - margin),
  end: Math.min(size, Math.max(...values) + margin + 1),
})

/**
 * Nearest cell of sea to each place, up to `reach` degrees away, or null. The points of the map are far from each
 * other: without this, a point on land would leave a hole along the whole coast.
 */
export async function seaCells(positions: [lat: number, lng: number][], reach: number): Promise<(Cell | null)[]> {
  const places = positions.map(([lat, lng]) => cellAt(lat, lng))
  const known = places.filter((place) => place !== null)
  const margin = Math.ceil(reach / grid.step)
  const rows = sliceAround(known.map(({ row }) => row), margin, grid.rows)
  const columns = sliceAround(known.map(({ column }) => column), margin, grid.columns)
  const relief = known.length > 0 ? await readBlock(`${folder}/static/HSURF.om`, rows, columns) : null
  if (!relief) return places.map(() => null)
  const width = columns.end - columns.start

  const isSea = ({ row, column }: Cell) =>
    row >= rows.start &&
    row < rows.end &&
    column >= columns.start &&
    column < columns.end &&
    relief[(row - rows.start) * width + column - columns.start] <= SEA

  return places.map((place) => {
    let nearest: Cell | null = null
    let best = (margin + 1) ** 2
    // Ring after ring. The corners of a ring are further than the middle of the next ones.
    for (let ring = 0; place && ring ** 2 < best && ring <= margin; ring++) {
      for (let along = -ring; along <= ring; along++) {
        const distance = ring ** 2 + along ** 2
        if (distance >= best) continue
        const { row, column } = place
        const found = [
          { row: row + ring, column: column + along },
          { row: row - ring, column: column + along },
          { row: row + along, column: column + ring },
          { row: row + along, column: column - ring },
        ].find(isSea)
        if (found) [nearest, best] = [found, distance]
      }
    }
    return nearest
  })
}
