import 'server-only'
import { readBlock } from '../files/open-file'
import type { FileModel, ModelCell } from './file-models'

/** Cells of sea carry a code far below zero in the files of the relief. */
const SEA = -999
/** Metres of altitude between a place and its cell that are not worth looking for a better one. */
const CLOSE_ENOUGH = 100
/** A cell one kilometre further must be that much closer in altitude, in metres. */
const METRES_PER_KM = 30
/** Beyond, no cell around looks like the place. */
const TOO_DIFFERENT = 1500
const KM_PER_DEGREE = 111

export interface PlaceCell {
  cell: ModelCell
  /** Altitude of the cell, or null when it is not known. */
  height: number | null
}

/**
 * Cell of a model for a clicked place. In the mountains, the nearest one can be a summit while the place is in the
 * valley: among its neighbours, the one at the right altitude says more. Same rule as in the API.
 */
export async function placeCell(model: FileModel, lat: number, lng: number, elevation: number | null): Promise<PlaceCell | null> {
  const centre = model.cellAt(lat, lng)
  if (!centre) return null
  if (elevation === null) return { cell: centre, height: null }

  const around = [0, -1, 1].flatMap((up) =>
    [0, -1, 1].map((right) => model.cellAt(centre.lat + up * model.cellSize, centre.lng + right * model.cellSize)),
  )
  const cells = [...new Map(around.flatMap((cell) => (cell ? [[`${cell.row},${cell.column}`, cell]] : []))).values()]
  const heights = await Promise.all(
    cells.map(async ({ row, column }) => {
      const block = await readBlock(
        `${model.folder}/static/HSURF.om`,
        { start: row, end: row + 1 },
        { start: column, end: column + 1 },
      )
      return block?.[0] ?? NaN
    }),
  )
  if (Number.isNaN(heights[0])) return { cell: centre, height: null }

  let best = { cell: centre, height: Math.max(0, heights[0]) }
  let gap = Math.abs(heights[0] - elevation)
  if (gap > CLOSE_ENOUGH) {
    gap = TOO_DIFFERENT
    cells.forEach((cell, index) => {
      const height = heights[index]
      if (Number.isNaN(height) || height <= SEA) return
      const distance = Math.hypot(cell.lat - lat, cell.lng - lng) * KM_PER_DEGREE
      const own = Math.abs(height - elevation) + distance * METRES_PER_KM
      if (own < gap) [best, gap] = [{ cell, height }, own]
    })
  }
  return best
}
