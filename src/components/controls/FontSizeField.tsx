import { PipsMode } from 'nouislider'
import { SETTING_LIMITS } from '../../constants/settings'
import { useNoUiSlider, type SliderConfig } from '../../hooks/useNoUiSlider'
import { useI18n } from '../../i18n'
import { NumberField } from './NumberField'

const { min, max, minGap } = SETTING_LIMITS.fontSize

const SLIDER: SliderConfig = {
  min,
  max,
  step: 1,
  margin: minGap,
  connect: [false, true, false],
  behaviour: 'drag',
  pips: { mode: PipsMode.Range, density: 4 },
}

interface FontSizeFieldProps {
  value: [number, number]
  onChange: (value: [number, number]) => void
}

export const FontSizeField = ({ value, onChange }: FontSizeFieldProps) => {
  const { t } = useI18n()
  const [low, high] = value
  const sliderRef = useNoUiSlider({
    config: SLIDER,
    value,
    onChange: ([nextLow, nextHigh]) => onChange([nextLow, nextHigh]),
  })

  return (
    <>
      <span className="field-label">{t('controls.fontSize')}</span>
      <div className="input-with-slider">
        <div className="nouislider-control" ref={sliderRef} />
      </div>
      <div className="range-inputs">
        <NumberField
          aria-label={t('controls.fontSizeMin')}
          value={low}
          min={min}
          max={Math.max(min, high - minGap)}
          onCommit={(next) => onChange([next, high])}
        />
        <span className="range-separator">{t('controls.rangeSeparator')}</span>
        <NumberField
          aria-label={t('controls.fontSizeMax')}
          value={high}
          min={Math.min(max, low + minGap)}
          max={max}
          onCommit={(next) => onChange([low, next])}
        />
      </div>
      <p className="field-hint">{t('controls.fontSizeHint', { min, max })}</p>
    </>
  )
}
