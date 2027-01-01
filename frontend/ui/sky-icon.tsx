import clsx from 'clsx'
import {
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudMoonRain,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudSunRain,
  Cloudy,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import type { SkyState } from '@/frontend/domain/sky'
import { useLanguage } from '@/frontend/language/language-context'

const SUN = 'text-[#d97706] dark:text-[#f6b44b]'
const MOON = 'text-[#4f5bb5] dark:text-[#a9b4ff]'
const CLOUD = 'text-ink-3'
const RAIN = 'text-link'
const SNOW = 'text-[#0e86b5] dark:text-[#6fcdf2]'
const STORM = 'text-[#8b3fc7] dark:text-[#cf9bff]'

interface Look {
  day: LucideIcon
  night?: LucideIcon
  color: string
  nightColor?: string
}

const LOOKS: Record<SkyState, Look> = {
  clear: { day: Sun, night: Moon, color: SUN, nightColor: MOON },
  mostlyClear: { day: CloudSun, night: CloudMoon, color: SUN, nightColor: MOON },
  partlyCloudy: { day: CloudSun, night: CloudMoon, color: SUN, nightColor: MOON },
  overcast: { day: Cloudy, color: CLOUD },
  fog: { day: CloudFog, color: CLOUD },
  drizzle: { day: CloudDrizzle, color: RAIN },
  rain: { day: CloudRain, color: RAIN },
  freezingRain: { day: CloudHail, color: SNOW },
  showers: { day: CloudSunRain, night: CloudMoonRain, color: RAIN },
  snow: { day: CloudSnow, color: SNOW },
  snowShowers: { day: CloudSnow, color: SNOW },
  thunderstorm: { day: CloudLightning, color: STORM },
  hail: { day: CloudHail, color: STORM },
}

interface SkyIconProps {
  state: SkyState
  night: boolean
  className?: string
}

/** The weather of one hour in a drawing: the sun by day, the moon by night. */
export function SkyIcon({ state, night, className }: SkyIconProps) {
  const { text } = useLanguage()
  const { day, night: atNight = day, color, nightColor = color } = LOOKS[state]
  const Icon = night ? atNight : day
  return <Icon role="img" aria-label={text.sky[state]} className={clsx(night ? nightColor : color, className)} />
}
