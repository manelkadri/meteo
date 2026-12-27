import { getMoonIllumination, getMoonPosition, getMoonTimes, getPosition, getTimes } from 'suncalc'
import { localIsoToDate, timeZoneOffsetMinutes } from './time'

/**
 * SunCalc v2 returns all angles in degrees with azimuth measured clockwise from north
 * (0 = N, 90 = E, 180 = S, 270 = W); dates in and out are UTC instants.
 */
export interface BodyPosition {
  azimuthDeg: number
  altitudeDeg: number
  isAboveHorizon: boolean
}

export interface SunInfo {
  position: BodyPosition
  sunrise: Date | null
  sunset: Date | null
  dayLengthMinutes: number | null
  civilDawn: Date | null
  civilDusk: Date | null
  nauticalDawn: Date | null
  nauticalDusk: Date | null
  astronomicalDawn: Date | null
  astronomicalDusk: Date | null
}

export interface MoonInfo {
  position: BodyPosition
  /** Illuminated fraction of the disc (0 to 1). */
  fraction: number
  /** Phase from 0 to 1: 0 = new moon, 0.25 = first quarter, 0.5 = full moon, 0.75 = last quarter. */
  phase: number
  phaseName: string
  ageDays: number
  waxing: boolean
  rise: Date | null
  set: Date | null
  alwaysUp: boolean
  alwaysDown: boolean
}

export interface AstronomyInfo {
  sun: SunInfo
  moon: MoonInfo
}

const SYNODIC_MONTH_DAYS = 29.530588853
const MOON_PHASE_NAMES = [
  'Nouvelle lune',
  'Premier croissant',
  'Premier quartier',
  'Gibbeuse croissante',
  'Pleine lune',
  'Gibbeuse décroissante',
  'Dernier quartier',
  'Dernier croissant',
]

function validDate(value: Date | null | undefined): Date | null {
  return value instanceof Date && Number.isFinite(value.getTime()) ? value : null
}

function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360
}

export function moonPhaseName(phase: number): string {
  const wrapped = ((phase % 1) + 1) % 1
  const index = Math.floor(wrapped * 8 + 0.5) % 8
  return MOON_PHASE_NAMES[index]
}

const astronomyCache = new Map<string, AstronomyInfo>()
const ASTRONOMY_CACHE_MAX = 240

/** Sun and moon at a place, for a wall-clock hour of its time zone. Cached: renders never recompute. */
export function computeAstronomy(
  localIso: string,
  lat: number,
  lng: number,
  timeZone: string,
): AstronomyInfo {
  const key = `${localIso}|${lat.toFixed(4)}|${lng.toFixed(4)}|${timeZone}`
  const cached = astronomyCache.get(key)
  if (cached) return cached

  const instant = localIsoToDate(localIso, timeZone)
  const dateStr = localIso.slice(0, 10)
  const noon = localIsoToDate(`${dateStr}T12:00`, timeZone)
  // SunCalc v2 computes the civil day of the given UTC offset (minutes east of UTC).
  const utcOffsetMinutes = timeZoneOffsetMinutes(noon, timeZone)

  // Sun: position at the selected instant + rise/set/twilight times for the local civil day.
  const sunPos = getPosition(instant, lat, lng)
  const dayTimes = getTimes(noon, lat, lng, undefined, utcOffsetMinutes)
  const sunrise = validDate(dayTimes.sunrise)
  const sunset = validDate(dayTimes.sunset)
  const sun: SunInfo = {
    position: {
      azimuthDeg: normalizeDegrees(sunPos.azimuth),
      altitudeDeg: sunPos.altitude,
      isAboveHorizon: sunPos.altitude > 0,
    },
    sunrise,
    sunset,
    dayLengthMinutes: sunrise && sunset ? (sunset.getTime() - sunrise.getTime()) / 60_000 : null,
    civilDawn: validDate(dayTimes.dawn),
    civilDusk: validDate(dayTimes.dusk),
    nauticalDawn: validDate(dayTimes.nauticalDawn),
    nauticalDusk: validDate(dayTimes.nauticalDusk),
    astronomicalDawn: validDate(dayTimes.nightEnd),
    astronomicalDusk: validDate(dayTimes.night),
  }

  // Moon: position, illumination, phase and rise/set for the day.
  const moonPos = getMoonPosition(instant, lat, lng)
  const illumination = getMoonIllumination(instant)
  const phase = ((illumination.phase % 1) + 1) % 1
  const moonTimes = getMoonTimes(noon, lat, lng, utcOffsetMinutes)
  const moon: MoonInfo = {
    position: {
      azimuthDeg: normalizeDegrees(moonPos.azimuth),
      altitudeDeg: moonPos.altitude,
      isAboveHorizon: moonPos.altitude > 0,
    },
    fraction: Math.max(0, Math.min(1, illumination.fraction)),
    phase,
    phaseName: moonPhaseName(phase),
    ageDays: phase * SYNODIC_MONTH_DAYS,
    waxing: typeof illumination.waxing === 'boolean' ? illumination.waxing : phase < 0.5,
    rise: validDate(moonTimes.rise),
    set: validDate(moonTimes.set),
    alwaysUp: Boolean(moonTimes.alwaysUp),
    alwaysDown: Boolean(moonTimes.alwaysDown),
  }

  const info: AstronomyInfo = { sun, moon }
  if (astronomyCache.size >= ASTRONOMY_CACHE_MAX) astronomyCache.clear()
  astronomyCache.set(key, info)
  return info
}

/** Direction of the sun seen from the centre of the Earth: towards 0° N 0° E, 0° N 90° E, and the north pole. */
export function sunDirection(instant: number): [x: number, y: number, z: number] {
  const { azimuth, altitude } = getPosition(new Date(instant), 0, 0)
  const [height, bearing] = [(altitude * Math.PI) / 180, (azimuth * Math.PI) / 180]
  return [Math.sin(height), Math.cos(height) * Math.sin(bearing), Math.cos(height) * Math.cos(bearing)]
}

export interface MoonlightEstimate {
  active: boolean
  /** Schematic moonlight intensity factor (0 to 1). Adjusts the simulated directional light, not a physical irradiance. */
  intensity: number
  /** Direction (ECEF unit vector) pointing from the surface toward the moon. */
  toMoon: [number, number, number]
}

/**
 * Simulation of moonlight: combines illuminated fraction, moon altitude and night-time.
 * This drives the optional directional light in Cesium and is labelled as a simulation.
 */
export function estimateMoonlight(astronomy: AstronomyInfo, lat: number, lng: number): MoonlightEstimate {
  const sunBelow = astronomy.sun.position.altitudeDeg < -0.5
  const moonUp = astronomy.moon.position.isAboveHorizon
  const moonAltRad = (astronomy.moon.position.altitudeDeg * Math.PI) / 180
  const altFactor = Math.max(0, Math.sin(moonAltRad))
  const intensity = Math.max(0, Math.min(1, astronomy.moon.fraction * altFactor))
  const active = sunBelow && moonUp && intensity > 0.01

  // Local east-north-up to ECEF rotation of the direction toward the moon (compass azimuth).
  const az = (astronomy.moon.position.azimuthDeg * Math.PI) / 180
  const cosAlt = Math.cos(moonAltRad)
  const east = Math.sin(az) * cosAlt
  const north = Math.cos(az) * cosAlt
  const up = Math.sin(moonAltRad)
  const phi = (lat * Math.PI) / 180
  const lambda = (lng * Math.PI) / 180
  const sinPhi = Math.sin(phi)
  const cosPhi = Math.cos(phi)
  const sinLambda = Math.sin(lambda)
  const cosLambda = Math.cos(lambda)
  const x = -sinLambda * east - sinPhi * cosLambda * north + cosPhi * cosLambda * up
  const y = cosLambda * east - sinPhi * sinLambda * north + cosPhi * sinLambda * up
  const z = cosPhi * north + sinPhi * up

  return { active, intensity, toMoon: [x, y, z] }
}

/** Daylight periods covered by a list of hours, in epoch milliseconds. */
export function daylightPeriods(times: string[], lat: number, lng: number, timeZone: string): [number, number][] {
  const days = [...new Set(times.map((time) => time.slice(0, 10)))]
  return days.flatMap((day): [number, number][] => {
    const { sun } = computeAstronomy(`${day}T12:00`, lat, lng, timeZone)
    if (sun.sunrise && sun.sunset) return [[sun.sunrise.getTime(), sun.sunset.getTime()]]
    if (!sun.position.isAboveHorizon) return []
    // Midnight sun: the whole day.
    const start = localIsoToDate(`${day}T00:00`, timeZone).getTime()
    return [[start, start + 24 * 3_600_000]]
  })
}
