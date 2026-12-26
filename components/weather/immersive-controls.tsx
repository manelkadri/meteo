'use client'

import type { CSSProperties, ReactNode } from 'react'
import { Eye, Moon, Mountain, RotateCw, Sun } from 'lucide-react'
import {
  CLOUD_LEVEL_ALTITUDES,
  DEFAULT_CLOUDS,
  DEFAULT_LIGHTING,
  EXAGGERATION_MAX,
  EXAGGERATION_MIN,
  EXAGGERATION_PRESETS,
  EXAGGERATION_STEP,
  QUALITY_HINTS,
  QUALITY_LABELS,
  type CloudSettings,
  type ImmersionSettings,
  type LightingSettings,
  type QualityMode,
} from '@/lib/weather/immersion'
import { cn } from '@/lib/utils'

interface ImmersiveControlsProps {
  immersion: ImmersionSettings
  onImmersionChange: (patch: Partial<ImmersionSettings>) => void
  exaggeration: number
  onExaggeration: (value: number) => void
}

function ToggleRow({
  label,
  checked,
  onChange,
  icon,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  icon?: ReactNode
  hint?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      className="flex w-full items-center gap-2 rounded-[5px] px-1.5 py-1 text-left transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal"
    >
      {icon}
      <span className={cn('flex-1 truncate text-[11.5px]', checked ? 'text-foreground/90' : 'text-muted-foreground')}>
        {label}
      </span>
      <span
        className={cn(
          'relative h-4 w-7 shrink-0 rounded-full border transition-colors',
          checked ? 'border-signal/70 bg-signal/30' : 'border-hairline bg-raised',
        )}
        aria-hidden
      >
        <span
          className={cn(
            'absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full transition-all',
            checked ? 'left-[13px] bg-signal' : 'left-[2px] bg-muted-foreground',
          )}
        />
      </span>
    </button>
  )
}

function MiniSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  disabled,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const fill = `${Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100))}%`
  return (
    <div className="px-1.5 pt-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="truncate text-[10.5px] text-foreground/80">
          {label}
        </label>
        <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={display}
        className="mc-range mc-range--sm mt-0.5"
        style={{ '--fill': fill } as CSSProperties}
      />
    </div>
  )
}

function SectionHeading({ children, tag }: { children: ReactNode; tag?: string }) {
  return (
    <div className="mt-2 flex items-center justify-between border-t border-hairline/70 pt-2">
      <h3 className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">{children}</h3>
      {tag && <span className="font-mono text-[9px] text-muted-foreground/70">{tag}</span>}
    </div>
  )
}

export function ImmersiveControls({
  immersion,
  onImmersionChange,
  exaggeration,
  onExaggeration,
}: ImmersiveControlsProps) {
  const atmosphere = immersion.atmosphere
  const lighting = immersion.lighting
  const clouds = immersion.clouds

  function patchAtmosphere(patch: Partial<ImmersionSettings['atmosphere']>) {
    onImmersionChange({ atmosphere: { ...atmosphere, ...patch } })
  }
  function patchLighting(patch: Partial<LightingSettings>) {
    onImmersionChange({ lighting: { ...lighting, ...patch } })
  }
  function patchClouds(patch: Partial<CloudSettings>) {
    onImmersionChange({ clouds: { ...clouds, ...patch } })
  }

  function applyQuality(mode: QualityMode) {
    // Each preset really changes terrain detail and cloud density (see CesiumViewer effects).
    if (mode === 'performance') onImmersionChange({ quality: mode, clouds: { ...clouds, density: 0.75 } })
    else if (mode === 'scientific') onImmersionChange({ quality: mode, clouds: { ...clouds, density: 1.15 } })
    else onImmersionChange({ quality: mode, clouds: { ...clouds, density: 1 } })
  }

  return (
    <section aria-label="Contrôles de la vue immersive" className="border-b border-hairline px-3 pb-3 pt-2">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Vue immersive</h2>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-signal/80">Cesium</span>
      </div>

      <div className="mt-1.5 space-y-0.5">
        <ToggleRow
          label="Terrain 3D (ArcGIS World Elevation)"
          checked={immersion.terrainEnabled}
          onChange={(value) => onImmersionChange({ terrainEnabled: value })}
          icon={<Mountain className="size-3.5 text-signal/80" aria-hidden />}
          hint="MNT ArcGIS World Elevation 3D ; désactivé : ellipsoïde plat"
        />
        {immersion.terrainEnabled ? (
          <div className="px-1.5 pb-1 pt-0.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor="immersion-exaggeration" className="text-[11px] text-foreground/85">
                Exagération verticale
              </label>
              <span className="font-mono text-[10px] tabular-nums text-signal">×{exaggeration.toFixed(2)}</span>
            </div>
            <input
              id="immersion-exaggeration"
              type="range"
              min={EXAGGERATION_MIN}
              max={EXAGGERATION_MAX}
              step={EXAGGERATION_STEP}
              value={exaggeration}
              onChange={(event) => onExaggeration(Number(event.target.value))}
              aria-valuetext={`×${exaggeration.toFixed(2)}`}
              className="mc-range mc-range--sm mt-1"
              style={
                {
                  '--fill': `${((exaggeration - EXAGGERATION_MIN) / (EXAGGERATION_MAX - EXAGGERATION_MIN)) * 100}%`,
                } as CSSProperties
              }
            />
            <div className="mt-0.5 flex flex-wrap gap-1">
              {EXAGGERATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onExaggeration(preset)}
                  aria-pressed={Math.abs(exaggeration - preset) < 0.001}
                  className={cn(
                    'h-[21px] rounded-[4px] border px-1.5 font-mono text-[9px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                    Math.abs(exaggeration - preset) < 0.001
                      ? 'border-signal/70 bg-signal/15 text-signal'
                      : 'border-hairline text-muted-foreground hover:border-border hover:text-foreground',
                  )}
                >
                  {preset}×
                </button>
              ))}
            </div>
            <p className="mt-1 font-mono text-[9px] leading-snug text-muted-foreground/75">
              ×1 = altitudes réelles. Seule l’échelle visuelle change, les altitudes affichées restent celles du MNT.
            </p>
          </div>
        ) : (
          <p className="px-1.5 pb-1 font-mono text-[9px] leading-snug text-muted-foreground/75">
            Terrain désactivé : relief plat (ellipsoïde), exagération sans effet.
          </p>
        )}
      </div>

      <SectionHeading>Atmosphère</SectionHeading>
      <ToggleRow
        label="Atmosphère (ciel et horizon)"
        checked={atmosphere.enabled}
        onChange={(value) => patchAtmosphere({ enabled: value })}
        icon={<Eye className="size-3.5 text-muted-foreground" aria-hidden />}
        hint="Active/désactive skyAtmosphere et l’atmosphère au sol de Cesium"
      />
      <MiniSlider
        id="atmo-intensity"
        label="Intensité atmosphérique"
        value={atmosphere.intensity}
        min={0.2}
        max={2}
        step={0.05}
        display={`×${atmosphere.intensity.toFixed(2)}`}
        onChange={(value) => patchAtmosphere({ intensity: value })}
        disabled={!atmosphere.enabled}
      />
      <MiniSlider
        id="atmo-haze"
        label="Diffusion (Rayleigh / Mie)"
        value={atmosphere.haze}
        min={0.3}
        max={2.5}
        step={0.05}
        display={`×${atmosphere.haze.toFixed(2)}`}
        onChange={(value) => patchAtmosphere({ haze: value })}
        disabled={!atmosphere.enabled}
      />
      <MiniSlider
        id="atmo-hue"
        label="Teinte du ciel"
        value={atmosphere.hue}
        min={-0.5}
        max={0.5}
        step={0.05}
        display={`${atmosphere.hue > 0 ? '+' : ''}${atmosphere.hue.toFixed(2)}`}
        onChange={(value) => patchAtmosphere({ hue: value })}
        disabled={!atmosphere.enabled}
      />
      <MiniSlider
        id="atmo-horizon"
        label="Effet d’horizon (atmosphère au sol)"
        value={atmosphere.horizon}
        min={0}
        max={2}
        step={0.05}
        display={`×${atmosphere.horizon.toFixed(2)}`}
        onChange={(value) => patchAtmosphere({ horizon: value })}
        disabled={!atmosphere.enabled}
      />

      <SectionHeading>Éclairage</SectionHeading>
      <ToggleRow
        label="Soleil"
        checked={immersion.sunEnabled}
        onChange={(value) => onImmersionChange({ sunEnabled: value })}
        icon={<Sun className="size-3.5 text-signal/80" aria-hidden />}
      />
      <ToggleRow
        label="Lune"
        checked={immersion.moonEnabled}
        onChange={(value) => onImmersionChange({ moonEnabled: value })}
        icon={<Moon className="size-3.5 text-chart-3" aria-hidden />}
      />
      <ToggleRow
        label="Clair de lune (simulation)"
        checked={immersion.moonLightEnabled}
        onChange={(value) => onImmersionChange({ moonLightEnabled: value })}
        icon={<Moon className="size-3.5 text-muted-foreground" aria-hidden />}
        hint="Lumière directionnelle simulée : fraction éclairée × hauteur de la lune, la nuit"
      />
      <MiniSlider
        id="light-sun"
        label="Intensité solaire"
        value={lighting.sunIntensity}
        min={0.2}
        max={2}
        step={0.05}
        display={`×${lighting.sunIntensity.toFixed(2)}`}
        onChange={(value) => patchLighting({ sunIntensity: value })}
      />
      <MiniSlider
        id="light-moon"
        label="Intensité lunaire"
        value={lighting.moonIntensity}
        min={0}
        max={2}
        step={0.05}
        display={`×${lighting.moonIntensity.toFixed(2)}`}
        onChange={(value) => patchLighting({ moonIntensity: value })}
      />
      <MiniSlider
        id="light-ambient"
        label="Intensité ambiante (diffus)"
        value={lighting.ambient}
        min={0.2}
        max={2}
        step={0.05}
        display={`×${lighting.ambient.toFixed(2)}`}
        onChange={(value) => patchLighting({ ambient: value })}
      />
      <MiniSlider
        id="light-contrast"
        label="Contraste jour / nuit"
        value={lighting.contrast}
        min={0.4}
        max={2}
        step={0.05}
        display={`×${lighting.contrast.toFixed(2)}`}
        onChange={(value) => patchLighting({ contrast: value })}
      />
      <ToggleRow
        label="Ombres portées du relief (shadow maps)"
        checked={lighting.shadows}
        onChange={(value) => patchLighting({ shadows: value })}
        icon={<Mountain className="size-3.5 text-muted-foreground" aria-hidden />}
        hint="Ombres natives Cesium : le relief projette son ombre selon l’azimut et l’élévation du soleil (coûteux en GPU)"
      />
      <p className="px-1.5 font-mono text-[9px] leading-snug text-muted-foreground/75">
        Éclairage calculé à partir de la position réelle du soleil et de la lune (SunCalc) ; le clair de lune reste une
        simulation visuelle (pas de mesure radiométrique).
      </p>
      {(lighting.sunIntensity !== DEFAULT_LIGHTING.sunIntensity ||
        lighting.moonIntensity !== DEFAULT_LIGHTING.moonIntensity ||
        lighting.ambient !== DEFAULT_LIGHTING.ambient ||
        lighting.contrast !== DEFAULT_LIGHTING.contrast ||
        lighting.shadows !== DEFAULT_LIGHTING.shadows) && (
        <button
          type="button"
          onClick={() => patchLighting(DEFAULT_LIGHTING)}
          className="mt-1 ml-1.5 rounded-[4px] border border-hairline px-2 py-[3px] font-mono text-[9px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
        >
          Réinitialiser l’éclairage
        </button>
      )}

      <SectionHeading>Nuages 3D</SectionHeading>
      <p className="px-1.5 pb-0.5 font-mono text-[9px] leading-snug text-muted-foreground/75">
        Altitudes schématiques bas {(CLOUD_LEVEL_ALTITUDES.low / 1000).toLocaleString('fr-FR')} km · moyens{' '}
        {(CLOUD_LEVEL_ALTITUDES.mid / 1000).toLocaleString('fr-FR')} km · hauts{' '}
        {(CLOUD_LEVEL_ALTITUDES.high / 1000).toLocaleString('fr-FR')} km (couverture Open-Meteo, pas une mesure
        d’altitude). Les interrupteurs « Nuages bas / moyens / hauts » du panneau pilotent chaque étage.
      </p>
      <MiniSlider
        id="cloud-scale"
        label="Échelle des nuages"
        value={clouds.scale}
        min={0.5}
        max={2}
        step={0.05}
        display={`×${clouds.scale.toFixed(2)}`}
        onChange={(value) => patchClouds({ scale: value })}
      />
      <MiniSlider
        id="cloud-density"
        label="Densité visuelle"
        value={clouds.density}
        min={0.4}
        max={1.6}
        step={0.05}
        display={`×${clouds.density.toFixed(2)}`}
        onChange={(value) => patchClouds({ density: value })}
      />
      <MiniSlider
        id="cloud-drift"
        label="Dérive (vent 10 m, indicative)"
        value={clouds.drift}
        min={0}
        max={1}
        step={0.05}
        display={clouds.drift === 0 ? 'arrêt' : `×${clouds.drift.toFixed(2)}`}
        onChange={(value) => patchClouds({ drift: value })}
      />
      <p className="px-1.5 font-mono text-[9px] leading-snug text-muted-foreground/75">
        La dérive anime les volumes le long du vent de surface de la grille (approximation : un nuage se déplace avec
        un vent d’altitude, non mesuré ici). À 0, aucun déplacement n’est inventé.
      </p>
      {(clouds.scale !== DEFAULT_CLOUDS.scale ||
        clouds.density !== DEFAULT_CLOUDS.density ||
        clouds.drift !== DEFAULT_CLOUDS.drift) && (
        <button
          type="button"
          onClick={() => patchClouds(DEFAULT_CLOUDS)}
          className="mt-1 ml-1.5 rounded-[4px] border border-hairline px-2 py-[3px] font-mono text-[9px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
        >
          Réinitialiser les nuages
        </button>
      )}

      <SectionHeading>Caméra</SectionHeading>
      <ToggleRow
        label="Rotation automatique"
        checked={immersion.autoRotate}
        onChange={(value) => onImmersionChange({ autoRotate: value })}
        icon={<RotateCw className="size-3.5 text-muted-foreground" aria-hidden />}
      />
      {immersion.autoRotate && (
        <MiniSlider
          id="immersion-rotation-speed"
          label="Vitesse de rotation"
          value={immersion.rotationSpeed}
          min={0.1}
          max={2}
          step={0.1}
          display={`×${immersion.rotationSpeed.toFixed(1)}`}
          onChange={(value) => onImmersionChange({ rotationSpeed: value })}
        />
      )}

      <SectionHeading>Qualité graphique</SectionHeading>
      <div className="mt-1 grid grid-cols-3 gap-1 px-1" role="group" aria-label="Qualité graphique de la vue immersive">
        {(Object.keys(QUALITY_LABELS) as QualityMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={immersion.quality === mode}
            title={QUALITY_HINTS[mode]}
            onClick={() => applyQuality(mode)}
            className={cn(
              'h-[24px] rounded-[4px] border px-1 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
              immersion.quality === mode
                ? 'border-signal/70 bg-signal/15 text-signal'
                : 'border-hairline text-muted-foreground hover:border-border hover:text-foreground',
            )}
          >
            {QUALITY_LABELS[mode]}
          </button>
        ))}
      </div>
      <p className="mt-1 px-1.5 font-mono text-[9px] leading-snug text-muted-foreground/75">
        {QUALITY_HINTS[immersion.quality]}. Réglage réel : détail du terrain (maximumScreenSpaceError) et densité des
        nuages.
      </p>
    </section>
  )
}
