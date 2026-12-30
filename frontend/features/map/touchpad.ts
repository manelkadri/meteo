import type { Map as MapLibreMap } from 'maplibre-gl'

/** Turn of the camera for one pixel of slide. */
const DEGREES_PER_PIXEL = 0.15
/** Longer than this between two events, a new gesture starts. */
const PAUSE_MS = 250
/** Short enough to follow the fingers, long enough to hide the steps. */
const FOLLOW_MS = 120

/** A notch of a mouse wheel, as the browsers write it. Chrome on macOS has its own number, which MapLibre knows too. */
const NOTCH = 120
const MACOS_NOTCH = 4.000244140625

/** The browser does not say what the event comes from: a wheel turns by whole notches, fingers slide freely. */
function isMouseWheel(event: WheelEvent) {
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true
  const { wheelDeltaY = 0 } = event as WheelEvent & { wheelDeltaY?: number }
  if (event.deltaX !== 0 || event.deltaY === 0) return false
  return (wheelDeltaY !== 0 && wheelDeltaY % NOTCH === 0) || event.deltaY % MACOS_NOTCH === 0
}

/**
 * Two fingers sliding on a touchpad tilt the camera (up and down) and turn it (sideways). MapLibre would zoom: the event
 * is taken before it gets there. A pinch and a mouse wheel still zoom. Returns the function that stops it.
 */
export function tiltWithTouchpad(map: MapLibreMap): () => void {
  const element = map.getContainer()
  const camera = { pitch: 0, bearing: 0 }
  let last = Number.NEGATIVE_INFINITY
  let mouse = false

  function slide(event: WheelEvent) {
    // A pinch reaches the page as a wheel with Ctrl held.
    if (event.ctrlKey) return
    if (event.timeStamp - last > PAUSE_MS) {
      mouse = isMouseWheel(event)
      camera.pitch = map.getPitch()
      camera.bearing = map.getBearing()
    }
    last = event.timeStamp
    if (mouse) return

    event.preventDefault()
    event.stopPropagation()
    // One direction at a time: fingers never slide quite straight.
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) camera.bearing -= event.deltaX * DEGREES_PER_PIXEL
    else {
      const pitch = camera.pitch + event.deltaY * DEGREES_PER_PIXEL
      camera.pitch = Math.max(map.getMinPitch(), Math.min(map.getMaxPitch(), pitch))
    }
    map.easeTo({ ...camera, duration: FOLLOW_MS, easing: (t) => t, easeId: 'touchpad', essential: true })
  }

  element.addEventListener('wheel', slide, { capture: true, passive: false })
  return () => element.removeEventListener('wheel', slide, { capture: true })
}
