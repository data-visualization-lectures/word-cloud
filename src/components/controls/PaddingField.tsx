import { PipsMode } from 'nouislider'
import { SETTING_LIMITS } from '../../constants/settings'
import { useNoUiSlider, type SliderConfig } from '../../hooks/useNoUiSlider'
import { useI18n } from '../../i18n'
import { NumberField } from './NumberField'

const { min, max } = SETTING_LIMITS.padding

const SLIDER: SliderConfig = {
  min,
  max,
  step: 1,
  connect: [true, false],
  pips: { mode: PipsMode.Values, values: [0, 5, 10, 15, 20], density: 4 },
}

interface PaddingFieldProps {
  value: number
  onChange: (value: number) => void
}

export const PaddingField = ({ value, onChange }: PaddingFieldProps) => {
  const { t } = useI18n()
  const sliderRef = useNoUiSlider({
    config: SLIDER,
    value: [value],
    onChange: ([next]) => onChange(next),
  })

  return (
    <>
      <label className="field-label" htmlFor="padding">{t('controls.wordSpacing')}</label>
      <div className="input-with-slider">
        <div className="nouislider-control" ref={sliderRef} />
        <NumberField id="padding" value={value} min={min} max={max} onCommit={onChange} />
      </div>
      <p className="field-hint">{t('controls.wordSpacingHint', { min, max })}</p>
    </>
  )
}
