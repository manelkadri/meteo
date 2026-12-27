'use client'

import { formatNumber } from '@/frontend/domain/format'
import { EXAGGERATION_MAX, EXAGGERATION_MIN, EXAGGERATION_STEP } from '@/frontend/domain/immersion'
import { Slider } from '@/frontend/ui/slider'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Shared by the relief and by the globe. */
export function ExaggerationSlider({ disabled }: { disabled?: boolean }) {
  const { exaggeration, setExaggeration } = useWorkspace()
  return (
    <Slider
      label="Exagération verticale"
      min={EXAGGERATION_MIN}
      max={EXAGGERATION_MAX}
      step={EXAGGERATION_STEP}
      value={exaggeration}
      valueText={exaggeration === 1 ? 'Réelle' : `× ${formatNumber(exaggeration, 2)}`}
      onChange={setExaggeration}
      disabled={disabled}
    />
  )
}
