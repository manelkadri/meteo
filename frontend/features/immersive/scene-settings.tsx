'use client'

import {
  CLOUD_LEVEL_ALTITUDES,
  DEFAULT_ATMOSPHERE,
  DEFAULT_CLOUDS,
  DEFAULT_LIGHTING,
  QUALITIES,
  type AtmosphereSettings,
  type CloudSettings,
  type LightingSettings,
  type QualityMode,
} from '@/frontend/domain/immersion'
import { formatNumber } from '@/frontend/domain/format'
import { ExaggerationSlider } from '@/frontend/features/layers/exaggeration-slider'
import { PanelSection } from '@/frontend/ui/panel-section'
import { Segmented } from '@/frontend/ui/segmented'
import { Slider } from '@/frontend/ui/slider'
import { Switch } from '@/frontend/ui/switch'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

const QUALITY_SEGMENTS = (Object.keys(QUALITIES) as QualityMode[]).map((id) => ({ id, label: QUALITIES[id].label }))

/** Sidebar sections that only concern the globe. */
export function SceneSettings() {
  const { scene, setScene } = useWorkspace()
  const { atmosphere, lighting, clouds, quality } = scene
  const setAtmosphere = (patch: Partial<AtmosphereSettings>) => setScene({ atmosphere: { ...atmosphere, ...patch } })
  const setLighting = (patch: Partial<LightingSettings>) => setScene({ lighting: { ...lighting, ...patch } })
  const setClouds = (patch: Partial<CloudSettings>) => setScene({ clouds: { ...clouds, ...patch } })

  return (
    <>
      <PanelSection title="Nuages en volume" collapsible>
        <div className="space-y-2">
          <Factor label="Taille" value={clouds.scale} min={0.5} max={2} onChange={(scale) => setClouds({ scale })} />
          <Factor label="Densité" value={clouds.density} min={0.4} max={1.6} onChange={(density) => setClouds({ density })} />
          <Slider
            label="Dérive avec le vent"
            min={0}
            max={1}
            step={0.05}
            value={clouds.drift}
            valueText={clouds.drift === 0 ? 'Arrêtée' : `${Math.round(clouds.drift * 100)} %`}
            onChange={(drift) => setClouds({ drift })}
          />
          <Note>
            Altitudes schématiques : {kilometres(CLOUD_LEVEL_ALTITUDES.low)}, {kilometres(CLOUD_LEVEL_ALTITUDES.mid)} et{' '}
            {kilometres(CLOUD_LEVEL_ALTITUDES.high)} km. La dérive suit le vent à 10 m, elle est indicative.
          </Note>
          <Reset current={clouds} defaults={DEFAULT_CLOUDS} onReset={() => setClouds(DEFAULT_CLOUDS)} />
        </div>
      </PanelSection>

      <PanelSection title="Relief" collapsible>
        <Switch
          label="Terrain en 3D"
          checked={scene.terrainEnabled}
          onChange={(terrainEnabled) => setScene({ terrainEnabled })}
        />
        <ExaggerationSlider disabled={!scene.terrainEnabled} />
      </PanelSection>

      <PanelSection title="Lumière" collapsible>
        <Switch label="Soleil visible" checked={scene.sunEnabled} onChange={(sunEnabled) => setScene({ sunEnabled })} />
        <Switch label="Lune visible" checked={scene.moonEnabled} onChange={(moonEnabled) => setScene({ moonEnabled })} />
        <Switch
          label="Clair de lune"
          hint="Simulation, la nuit seulement"
          checked={scene.moonLightEnabled}
          onChange={(moonLightEnabled) => setScene({ moonLightEnabled })}
        />
        <Switch
          label="Ombres portées du relief"
          hint="Demande une bonne carte graphique"
          checked={lighting.shadows}
          onChange={(shadows) => setLighting({ shadows })}
        />
        <div className="mt-1.5 space-y-2">
          <Factor label="Soleil" value={lighting.sunIntensity} onChange={(sunIntensity) => setLighting({ sunIntensity })} />
          <Factor
            label="Lune"
            min={0}
            value={lighting.moonIntensity}
            onChange={(moonIntensity) => setLighting({ moonIntensity })}
            disabled={!scene.moonLightEnabled}
          />
          <Factor label="Lumière ambiante" value={lighting.ambient} onChange={(ambient) => setLighting({ ambient })} />
          <Factor
            label="Contraste jour et nuit"
            min={0.4}
            value={lighting.contrast}
            onChange={(contrast) => setLighting({ contrast })}
          />
          <Reset current={lighting} defaults={DEFAULT_LIGHTING} onReset={() => setLighting(DEFAULT_LIGHTING)} />
        </div>
      </PanelSection>

      <PanelSection title="Atmosphère" collapsible defaultOpen={false}>
        <Switch
          label="Ciel et horizon"
          checked={atmosphere.enabled}
          onChange={(enabled) => setAtmosphere({ enabled })}
        />
        <div className="mt-1.5 space-y-2">
          <Factor
            label="Luminosité du ciel"
            value={atmosphere.intensity}
            onChange={(intensity) => setAtmosphere({ intensity })}
            disabled={!atmosphere.enabled}
          />
          <Factor
            label="Brume"
            min={0.3}
            max={2.5}
            value={atmosphere.haze}
            onChange={(haze) => setAtmosphere({ haze })}
            disabled={!atmosphere.enabled}
          />
          <Factor
            label="Halo à l’horizon"
            min={0}
            value={atmosphere.horizon}
            onChange={(horizon) => setAtmosphere({ horizon })}
            disabled={!atmosphere.enabled}
          />
          <Slider
            label="Teinte du ciel"
            min={-0.5}
            max={0.5}
            step={0.05}
            value={atmosphere.hue}
            valueText={atmosphere.hue === 0 ? 'Naturelle' : `${atmosphere.hue > 0 ? '+' : ''}${formatNumber(atmosphere.hue, 2)}`}
            onChange={(hue) => setAtmosphere({ hue })}
            disabled={!atmosphere.enabled}
          />
          <Reset current={atmosphere} defaults={DEFAULT_ATMOSPHERE} onReset={() => setAtmosphere(DEFAULT_ATMOSPHERE)} />
        </div>
      </PanelSection>

      <PanelSection title="Rotation" collapsible defaultOpen={false}>
        <Switch
          label="Rotation automatique"
          checked={scene.autoRotate}
          onChange={(autoRotate) => setScene({ autoRotate })}
        />
        <Factor
          label="Vitesse"
          min={0.1}
          step={0.1}
          value={scene.rotationSpeed}
          onChange={(rotationSpeed) => setScene({ rotationSpeed })}
          disabled={!scene.autoRotate}
        />
        <Note className="mt-1.5">Les nuages de la nouvelle zone se chargent à l’arrêt de la rotation.</Note>
      </PanelSection>

      <PanelSection title="Qualité d’affichage" collapsible>
        <Segmented
          label="Qualité d’affichage"
          segments={QUALITY_SEGMENTS}
          value={quality}
          onChange={(next) => setScene({ quality: next })}
          stretch
        />
        <Note className="mt-1.5">{QUALITIES[quality].hint}</Note>
      </PanelSection>
    </>
  )
}

const kilometres = (meters: number) => formatNumber(meters / 1000, meters % 1000 === 0 ? 0 : 1)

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
  return <Slider min={min} max={max} step={step} value={value} valueText={`${Math.round(value * 100)} %`} {...props} />
}

/** Only shown once a value differs from its default. */
function Reset<T extends object>({ current, defaults, onReset }: { current: T; defaults: T; onReset: () => void }) {
  const changed = (Object.keys(defaults) as (keyof T)[]).some((key) => current[key] !== defaults[key])
  if (!changed) return null
  return (
    <button type="button" onClick={onReset} className="rounded text-xs text-accent hover:underline">
      Valeurs par défaut
    </button>
  )
}
