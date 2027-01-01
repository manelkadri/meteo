import 'server-only'
import type { Hazard } from '@/shared/vigilance'

/**
 * Every service names its warnings in its own words, most often in English, Spanish, French or its own language. The
 * first line that matches wins: "snow storm" is about snow, "cold wave" about the cold, "coastal flood" about the sea.
 */
const WORDS: [Hazard, RegExp][] = [
  ['tsunami', /tsunami|maremoto|цунами/i],
  ['wind', /(storm|hurricane|gale)-force/i],
  ['cyclone', /cyclon|cicl[oó]n|hurricane|huracán|ouragan|typhoon|tifón|tropical (storm|depression)|tormenta tropical/i],
  ['tornado', /tornado|tornade|waterspout|смерч/i],
  ['avalanche', /avalanch|lavin|valanghe|aludes|лавин/i],
  ['landslide', /landslid|mudslid|debris flow|geological|deslizamiento|glissement|frana|оползн/i],
  ['fire', /\bfires?\b|red flag|incendi|feux? de|waldbrand|пожар|kebakaran|حرائق/i],
  ['air', /air (quality|stagnation|pollution)|smoke|ozone|calidad del aire|qualité de l.air/i],
  ['dryness', /dry.?air|air sec/i],
  ['dust', /\bdust|\bsand|polvo|arena|sable|poussière|haboob|пыльн|غبار|رملي/i],
  ['fog', /\bfog|\bmist\b|niebla|neblina|nevoeiro|brouillard|nebbia|nebel|visibil|туман|ضباب|kabut/i],
  ['storm', /thunder|lightning|special marine|\bhail|orage|tormenta|trovoada|granizo|temporal[ei]|tempestade|gewitter|petir|гроз|رعد/i],
  ['snow', /snow|blizzard|\bic(e|y|ing)\b|sleet|glaze|winter (storm|weather)|freezing (rain|drizzle|spray)/i],
  ['snow', /nev(ad|ic|e\b|ou)|nieve|neige|verglas|schnee|glatteis|снег|метел|голол|ثلوج|ثلج/i],
  ['heat', /\bheat|calor|caldo|canicule|chaleur|hitze|high.temperature|altas temperaturas|жар|panas|حر /i],
  ['cold', /\bcold|low.temperature|frost|freez|wind chill|fr[ií]o|helada|froid|gel\b|kälte|мороз|холод|заморозк|صقيع|برد/i],
  ['waves', /coast|costero|marejada|oleaje|\bsurf\b|\bwaves?\b|\bseas\b|\bswell|rip current|beach|storm surge|submersion/i],
  ['waves', /vagues|\btid(e|al)\b|أمواج|волнен/i],
  ['rain', /rain.?flood/i],
  ['flood', /flood|inundaci|inonda|crue|high water|hydrolog|riverine|crecida|alluvion|hochwasser|наводн|павод|banjir|سيول/i],
  ['rain', /rain|lluvia|chuva|pluie|pioggia|regen|precipita|shower|\bwet\b|aguacero|дожд|ливен|осадк|hujan|أمطار|مطر/i],
  ['wind', /wind|gale|gust|small craft|squall|vient|vent[os]?\b|ventos|vendaval|sturm|storm|ветер|ветр|angin|رياح/i],
  ['road', /traffic|\broads?\b|driving/i],
]

/** "Yellow Warning", "Other dangers" or "No text" say nothing of the danger. */
const EMPTY = /^((yellow|amber|orange|red|severe|weather|other|dangers?|warnings?|alerts?|advisory|no text)\b\s*)+$/i

/** Words of a service, or nothing when they do not help. */
export const wordsOf = (event: string | null) => (event ?? '').trim().replace(EMPTY, '')

export function hazardOf(event: string): Hazard {
  return WORDS.find(([, words]) => words.test(event))?.[0] ?? 'other'
}
