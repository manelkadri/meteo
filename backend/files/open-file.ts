import 'server-only'
import type { IncomingMessage } from 'node:http'
import { Agent, get } from 'node:https'
import { OmDataType, OmFileReader, type OmFileReaderBackend } from '@openmeteo/file-reader'
import { ApiError } from '@/shared/errors'

/**
 * Open files of Open-Meteo: the forecasts behind its API, without a key or a quota. Some weigh gigabytes, so only the
 * kilobytes that a zone needs are read. Data: CC BY 4.0.
 */
const SITE = 'https://openmeteo.s3.amazonaws.com/data'
const TIMEOUT_MS = 20_000
const ATTEMPTS = 3
/** A view takes hundreds of small reads from another continent: what counts is how many travel at the same time. */
const MAX_REQUESTS = 256
/** Connections stay open. `fetch` closes them after a few seconds, and is seven times slower on a thousand reads. */
const agent = new Agent({ keepAlive: true, maxSockets: MAX_REQUESTS, maxFreeSockets: MAX_REQUESTS, scheduling: 'lifo' })
/** The table of contents of a file is at its very end, and smaller than this. */
const TAIL_BYTES = 512
/** Cells that nobody asked for are read anyway when they weigh less than another request would take. */
const MAX_GAP_BYTES = 32_000
/** Blocks that follow each other come in a single request, up to half a megabyte. */
const READ_OPTIONS = {
  type: OmDataType.FloatArray,
  ioSizeMerge: BigInt(16 * 1024),
  ioSizeMax: BigInt(512 * 1024),
  prefetch: false,
} as const
const MAX_OPEN_FILES = 300

/** There is no such file: the model does not go that far. */
class MissingFile extends Error {}
/** A new forecast has just replaced the file. */
class ReplacedFile extends Error {}

let running = 0
const waiting: (() => void)[] = []

async function inTurn<T>(task: () => Promise<T>): Promise<T> {
  // A task that ends gives its turn to the next one.
  if (running >= MAX_REQUESTS) await new Promise<void>((resolve) => waiting.push(resolve))
  else running++
  try {
    return await task()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running--
  }
}

interface Answer {
  status: number
  headers: IncomingMessage['headers']
  bytes: Uint8Array
}

const request = (url: string, headers: Record<string, string>) =>
  new Promise<Answer>((resolve, reject) => {
    get(url, { agent, headers, signal: AbortSignal.timeout(TIMEOUT_MS) }, (response) => {
      const parts: Buffer[] = []
      response.on('data', (part: Buffer) => parts.push(part))
      response.on('error', reject)
      response.on('end', () =>
        resolve({ status: response.statusCode ?? 0, headers: response.headers, bytes: new Uint8Array(Buffer.concat(parts)) }),
      )
    }).on('error', reject)
  })

async function fetchOnce(url: string, headers: Record<string, string>): Promise<Answer> {
  const answer = await request(url, headers)
  if (answer.status === 404) throw new MissingFile()
  if (answer.status === 412) throw new ReplacedFile()
  if (answer.status !== 206) throw new ApiError('http', `La source a répondu par une erreur (${answer.status}).`)
  return answer
}

async function fetchBytes(url: string, range: string, version?: string) {
  const headers = { Range: `bytes=${range}`, ...(version && { 'If-Match': version }) }
  for (let attempt = 1; ; attempt++) {
    try {
      return await inTurn(() => fetchOnce(url, headers))
    } catch (error) {
      if (error instanceof MissingFile || error instanceof ReplacedFile) throw error
      if (attempt === ATTEMPTS) {
        if (error instanceof ApiError) throw error
        throw new ApiError('network', 'La source de données est injoignable.')
      }
      await new Promise((resolve) => setTimeout(resolve, 200 * attempt))
    }
  }
}

interface OpenFile {
  reader: OmFileReader
  size: number
}

/** The file stays where it is: the decoder asks for the pieces it needs, all from the same version of the file. */
async function openRemote(url: string): Promise<OpenFile> {
  const { bytes: tail, headers } = await fetchBytes(url, `-${TAIL_BYTES}`)
  const size = Number(headers['content-range']?.split('/')[1])
  const version = headers.etag
  if (!Number.isFinite(size)) throw new ApiError('parse', 'Fichier de prévision illisible.')
  const tailStart = size - tail.length
  const backend: OmFileReaderBackend = {
    count: async () => size,
    getBytes: async (offset, length) => {
      if (offset >= tailStart) return tail.slice(offset - tailStart, offset - tailStart + length)
      return (await fetchBytes(url, `${offset}-${offset + length - 1}`, version)).bytes
    },
    close: async () => {},
  }
  return { reader: await OmFileReader.create(backend), size }
}

/** Files already open, the last used at the end. */
const files = new Map<string, Promise<OpenFile>>()

function openFile(path: string): Promise<OpenFile> {
  const file = files.get(path) ?? openRemote(`${SITE}/${path}`)
  files.delete(path)
  files.set(path, file)
  for (const oldest of files.keys()) {
    if (files.size <= MAX_OPEN_FILES) break
    files.delete(oldest)
  }
  return file
}

/** Place of a point in a file. */
export interface Cell {
  row: number
  column: number
}

export interface Slice {
  start: number
  /** Not included. */
  end: number
}

interface Span {
  row: number
  from: number
  to: number
  /** Positions in the list of the cells asked. */
  members: number[]
}

/** Neighbours are read together: one request brings a whole row of the map. */
function spansOf(cells: Cell[], maxGap: number): Span[] {
  const order = cells.map((_, index) => index).sort((a, b) => cells[a].row - cells[b].row || cells[a].column - cells[b].column)
  const spans: Span[] = []
  for (const index of order) {
    const { row, column } = cells[index]
    const last = spans.at(-1)
    if (last && last.row === row && column - last.to <= maxGap) {
      last.to = column
      last.members.push(index)
    } else {
      spans.push({ row, from: column, to: column, members: [index] })
    }
  }
  return spans
}

async function readSpans({ reader, size }: OpenFile, cells: Cell[], steps: Slice): Promise<Float32Array[]> {
  const [rows, columns] = reader.getDimensions().map(Number)
  const bytesPerCell = size / (rows * columns)
  const length = steps.end - steps.start
  const series = new Array<Float32Array>(cells.length)
  await Promise.all(
    spansOf(cells, MAX_GAP_BYTES / bytesPerCell).map(async ({ row, from, to, members }) => {
      const values = await reader.read({
        ...READ_OPTIONS,
        ranges: [{ start: row, end: row + 1 }, { start: from, end: to + 1 }, steps],
      })
      for (const index of members) {
        const start = (cells[index].column - from) * length
        series[index] = values.slice(start, start + length)
      }
    }),
  )
  return series
}

/** Opens a file and reads it, again if a new forecast replaces it meanwhile. Null when there is no such file. */
async function readFile<T>(path: string, read: (file: OpenFile) => Promise<T>): Promise<T | null> {
  for (let attempt = 1; ; attempt++) {
    const file = openFile(path)
    try {
      return await read(await file)
    } catch (error) {
      if (files.get(path) === file) files.delete(path)
      if (error instanceof MissingFile) return null
      if (!(error instanceof ReplacedFile) || attempt === ATTEMPTS) throw error
    }
  }
}

/** Values of several cells over a few steps of time, one series for each cell. */
export const readCells = (path: string, cells: Cell[], steps: Slice) =>
  readFile(path, (file) => readSpans(file, cells, steps))

/** Part of a map that does not change, such as the relief, row after row. */
export const readBlock = (path: string, rows: Slice, columns: Slice) =>
  readFile(path, ({ reader }) => reader.read({ ...READ_OPTIONS, ranges: [rows, columns] }))
