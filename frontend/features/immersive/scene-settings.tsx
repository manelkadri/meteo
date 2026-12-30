'use client'

import {
  CLOUD_LEVEL_ALTITUDES,
  QUALITIES,
  type AtmosphereSettings,
  type CloudSettings,
  type LightingSettings,
  type QualityMode,
} from '@/frontend/domain/immersion'
import { ExaggerationSlider } from '@/frontend/features/layers/exaggeration-slider'
import { useLanguage } from '@/frontend/language/language-context'
import { PanelSection } from '@/frontend/ui/panel-section'
import { Segmented } from '@/frontend/ui/segmented'
import { Slider } from '@/frontend/ui/slider'
import { Switch } from '@/frontend/ui/switch'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

const QUALITY_MODES = Object.keys(QUALITIES) as QualityMode[]

/** Sidebar sections that only concern the globe. */
export function SceneSettings() {
  const { scene, setScene, observed } = useWorkspace()
  const { text, formatNumber, formatQuantity, formatShare } = useLanguage()
  const words = text.scene
  const { atmosphere, lighting, clouds, quality } = scene
  const seen = observed.data !== null
  const setAtmosphere = (patch: Partial<AtmosphereSettings>) => setScene({ atmosphere: { ...atmosphere, ...patch } })
  const setLighting = (patch: Partial<LightingSettings>) => setScene({ lighting: { ...lighting, ...patch } })
  const setClouds = (patch: Partial<CloudSettings>) => setScene({ clouds: { ...clouds, ...patch } })
  const altitude = (level: keyof typeof CLOUD_LEVEL_ALTITUDES) => {
    const meters = CLOUD_LEVEL_ALTITUDES[level]
    return formatQuantity(meters / 1000, 'km', meters % 1000 === 0 ? 0 : 1)
  }

  return (
    <>
      <PanelSection title={words.clouds} collapsible>
        <div className="space-y-2">
          <Factor label={words.size} value={clouds.scale} min={0.5} max={2} onChange={(scale) => setClouds({ scale })} disabled={seen} />
          <Slider
            label={words.drift}
            min={0}
            max={1}
            step={0.05}
            value={clouds.drift}
            valueText={clouds.drift === 0 ? words.driftStopped : formatShare(clouds.drift)}
            onChange={(drift) => setClouds({ drift })}
            disabled={seen}
          />
          <Note>
            {seen ? words.cloudsSeen : words.cloudsDrawn(altitude('low'), altitude('mid'), altitude('high'))}
          </Note>
        </div>
      </PanelSection>

      <PanelSection title={words.relief} collapsible>
        <Switch
          label={words.terrain}
          checked={scene.terrainEnabled}
          onChange={(terrainEnabled) => setScene({ terrainEnabled })}
        />
        <ExaggerationSlider disabled={!scene.terrainEnabled} />
      </PanelSection>

      <PanelSection title={words.light} collapsible>
        <Switch label={words.sun} checked={scene.sunEnabled} onChange={(sunEnabled) => setScene({ sunEnabled })} />
        <Switch label={words.moon} checked={scene.moonEnabled} onChange={(moonEnabled) => setScene({ moonEnabled })} />
        <Switch
          label={words.shadows}
          hint={words.shadowsHint}
          checked={lighting.shadows}
          onChange={(shadows) => setLighting({ shadows })}
        />
        <div className="mt-1.5 space-y-2">
          <Factor label={words.sunlight} value={lighting.sunIntensity} onChange={(sunIntensity) => setLighting({ sunIntensity })} />
          <Factor
            label={words.moonlight}
            min={0}
            value={lighting.moonIntensity}
            onChange={(moonIntensity) => setLighting({ moonIntensity })}
          />
          <Factor label={words.ambient} value={lighting.ambient} onChange={(ambient) => setLighting({ ambient })} />
        </div>
      </PanelSection>

      <PanelSection title={words.atmosphere} collapsible defaultOpen={false}>
        <Switch
          label={words.sky}
          checked={atmosphere.enabled}
          onChange={(enabled) => setAtmosphere({ enabled })}
        />
        <div className="mt-1.5 space-y-2">
          <Factor
            label={words.skyBrightness}
            value={atmosphere.intensity}
            onChange={(intensity) => setAtmosphere({ intensity })}
            disabled={!atmosphere.enabled}
          />
          <Factor
            label={words.haze}
            min={0.3}
            max={2.5}
            value={atmosphere.haze}
            onChange={(haze) => setAtmosphere({ haze })}
            disabled={!atmosphere.enabled}
          />
          <Factor
            label={words.halo}
            min={0}
            value={atmosphere.horizon}
            onChange={(horizon) => setAtmosphere({ horizon })}
            disabled={!atmosphere.enabled}
          />
          <Slider
            label={words.hue}
            min={-0.5}
            max={0.5}
            step={0.05}
            value={atmosphere.hue}
            valueText={atmosphere.hue === 0 ? words.naturalHue : `${atmosphere.hue > 0 ? '+' : ''}${formatNumber(atmosphere.hue, 2)}`}
            onChange={(hue) => setAtmosphere({ hue })}
            disabled={!atmosphere.enabled}
          />
        </div>
      </PanelSection>

      <PanelSection title={words.rotation} collapsible defaultOpen={false}>
        <Switch
          label={words.autoRotate}
          checked={scene.autoRotate}
          onChange={(autoRotate) => setScene({ autoRotate })}
        />
        <Factor
          label={words.speed}
          min={0.1}
          step={0.1}
          value={scene.rotationSpeed}
          onChange={(rotationSpeed) => setScene({ rotationSpeed })}
          disabled={!scene.autoRotate}
        />
        <Note className="mt-1.5">{words.rotationNote}</Note>
      </PanelSection>

      <PanelSection title={words.quality} collapsible>
        <Segmented
          label={words.quality}
          segments={QUALITY_MODES.map((id) => ({ id, label: words.qualities[id].label }))}
          value={quality}
          onChange={(next) => setScene({ quality: next })}
          stretch
        />
        <Note className="mt-1.5">{words.qualities[quality].hint}</Note>
      </PanelSection>
    </>
  )
}

function Note({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-2xs text-ink-3 ${className ?? ''}`}>{children}</p>
}

interface FactorProps {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
  disabled?: boolean
}

/** Slider around a normal value of 100 %. */
function Factor({ min = 0.2, max = 2, step = 0.05, value, ...props }: FactorProps) {
  const { formatShare } = useLanguage()
  return <Slider min={min} max={max} step={step} value={value} valueText={formatShare(value)} {...props} />
}
