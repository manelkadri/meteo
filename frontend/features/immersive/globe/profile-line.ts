import type { Entity } from 'cesium'
import type { LngLat, ProfilePoint } from '@/frontend/domain/topographic-profile'
import type { Globe } from './create-globe'

const LINE_COLOR = '#0071e3'
/** How close the pointer must be to the line, in pixels. */
const REACH_PX = 14

/** Drawing of the profile on the globe: line, vertices and the point being read. */
export class ProfileLine {
  private line: Entity[] = []
  private focus: Entity | null = null
  private points: ProfilePoint[] = []

  constructor(private readonly globe: Globe) {}

  draw(vertices: LngLat[]) {
    const { library, widget } = this.globe
    const { entities } = widget
    const color = library.Color.fromCssColorString(LINE_COLOR)
    const positions = vertices.map(({ lng, lat }) => library.Cartesian3.fromDegrees(lng, lat))
    for (const entity of this.line) entities.remove(entity)
    this.line = positions.map((position) =>
      entities.add({
        position,
        point: {
          pixelSize: 9,
          color,
          outlineColor: library.Color.WHITE,
          outlineWidth: 2,
          heightReference: library.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      }),
    )
    if (positions.length > 1) {
      this.line.push(entities.add({ polyline: { positions, width: 4, material: color, clampToGround: true } }))
    }
    widget.scene.requestRender()
  }

  /** Points that can be read by moving the pointer along the line. */
  setPoints(points: ProfilePoint[]) {
    this.points = points
  }

  highlight(index: number | null) {
    const { library, widget } = this.globe
    if (this.focus) widget.entities.remove(this.focus)
    this.focus = null
    const point = index === null ? undefined : this.points[index]
    if (point) {
      this.focus = widget.entities.add({
        position: library.Cartesian3.fromDegrees(point.lng, point.lat),
        point: {
          pixelSize: 11,
          color: library.Color.WHITE,
          outlineColor: library.Color.fromCssColorString(LINE_COLOR),
          outlineWidth: 3,
          heightReference: library.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      })
    }
    widget.scene.requestRender()
  }

  /** Point of the profile under the pointer, or null when the line is out of reach. */
  indexAt(pixel: { x: number; y: number }): number | null {
    const { library, widget } = this.globe
    const { scene } = widget
    let nearest: number | null = null
    let reach = REACH_PX
    this.points.forEach(({ lng, lat, altitude }, index) => {
      const height = (altitude ?? 0) * scene.verticalExaggeration
      const position = library.Cartesian3.fromDegrees(lng, lat, height)
      const drawn = library.SceneTransforms.worldToWindowCoordinates(scene, position)
      if (!drawn) return
      const distance = Math.hypot(drawn.x - pixel.x, drawn.y - pixel.y)
      if (distance < reach) {
        reach = distance
        nearest = index
      }
    })
    return nearest
  }
}
