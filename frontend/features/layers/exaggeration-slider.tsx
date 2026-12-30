'use client'

import { EXAGGERATION_MAX, EXAGGERATION_MIN, EXAGGERATION_STEP } from '@/frontend/domain/immersion'
import { useLanguage } from '@/frontend/language/language-context'
import { Slider } from '@/frontend/ui/slider'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Shared by the relief and by the globe. */
export function ExaggerationSlider({ disabled }: { disabled?: boolean }) {
  const { exaggeration, setExaggeration } = useWorkspace()
  const { text, formatNumber } = useLanguage()
  return (
    <Slider
      label={text.panel.exaggeration}
      info={text.panel.exaggerationInfo}
      min={EXAGGERATION_MIN}
      max={EXAGGERATION_MAX}
      step={EXAGGERATION_STEP}
      value={exaggeration}
      valueText={exaggeration === 1 ? text.panel.actualHeight : `× ${formatNumber(exaggeration, 2)}`}
      onChange={setExaggeration}
      disabled={disabled}
    />
  )
}
