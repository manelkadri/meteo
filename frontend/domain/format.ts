/** Shown wherever the source has no value. */
export const NO_VALUE = '–'

const formatters = new Map<number, Intl.NumberFormat>()

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return NO_VALUE
  let formatter = formatters.get(digits)
  if (!formatter) {
    formatter = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      // 1023 hPa, but 10 000 m.
      useGrouping: 'min2',
    })
    formatters.set(digits, formatter)
  }
  return formatter.format(value)
}

/** Value followed by its unit, or the "no value" mark alone. */
export function formatQuantity(value: number | null | undefined, unit: string, digits = 0): string {
  const text = formatNumber(value, digits)
  return text === NO_VALUE ? text : `${text}\u00a0${unit}`
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']

export function cardinal(degrees: number | null | undefined): string {
  if (degrees == null || !Number.isFinite(degrees)) return NO_VALUE
  return CARDINALS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}

export function formatCoordinates(lng: number, lat: number, digits = 4): string {
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
  const northSouth = lat >= 0 ? 'N' : 'S'
  const eastWest = wrapped >= 0 ? 'E' : 'O'
  return `${formatNumber(Math.abs(lat), digits)}° ${northSouth}, ${formatNumber(Math.abs(wrapped), digits)}° ${eastWest}`
}
