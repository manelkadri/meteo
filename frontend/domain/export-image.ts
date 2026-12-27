import { MAP_CREDITS } from './tiles'

/** Assembles the drawn layers of the map and a caption, then downloads the result as PNG. */
export async function downloadMapImage(layers: HTMLCanvasElement[], caption: string, name: string) {
  const [base] = layers
  const scale = base.width / Math.max(1, base.clientWidth)
  const footer = Math.round(28 * scale)
  const output = document.createElement('canvas')
  output.width = base.width
  output.height = base.height + footer
  const context = output.getContext('2d')
  if (!context) throw new Error('Canvas indisponible')

  for (const layer of layers) context.drawImage(layer, 0, 0, base.width, base.height)
  context.fillStyle = '#f5f5f7'
  context.fillRect(0, base.height, output.width, footer)
  context.textBaseline = 'middle'
  const middle = base.height + footer / 2
  context.fillStyle = '#1d1d1f'
  context.font = `600 ${12 * scale}px system-ui, sans-serif`
  context.fillText(caption, 12 * scale, middle)
  const used = context.measureText(caption).width + 36 * scale
  context.fillStyle = '#55555c'
  context.font = `${11 * scale}px system-ui, sans-serif`
  context.textAlign = 'right'
  context.fillText(MAP_CREDITS, output.width - 12 * scale, middle, output.width - used)

  const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image vide')
  downloadBlob(blob, name)
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
