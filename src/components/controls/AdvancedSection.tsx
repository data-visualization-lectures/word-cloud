import {
  CUSTOM_ROTATION_OPTION,
  ROTATION_OPTIONS,
  ROTATION_PRESETS,
  SIZE_BASELINE_OPTIONS,
  SIZE_SCALE_OPTIONS,
  SPIRAL_OPTIONS,
  findRotationPreset,
  type RotationSelectValue,
} from '../../constants/controls'
import { useI18n } from '../../i18n'
import { AccordionSection } from './AccordionSection'
import { FontSizeField } from './FontSizeField'
import { MaxWordsField } from './MaxWordsField'
import { PaddingField } from './PaddingField'
import { SelectField } from './SelectField'
import type { AccordionProps, SettingsProps } from './types'

interface AdvancedSectionProps extends AccordionProps, SettingsProps {
  showBoundingBoxes: boolean
  onShowBoundingBoxesChange: (value: boolean) => void
}

export const AdvancedSection = ({
  open,
  onToggle,
  settings,
  onSettingsChange,
  showBoundingBoxes,
  onShowBoundingBoxesChange,
}: AdvancedSectionProps) => {
  const { t } = useI18n()

  // どのプリセットとも一致しない設定のときだけ「カスタム」を選択肢に加える
  const matchedPreset = findRotationPreset(settings.rotationAngles)
  const rotationValue: RotationSelectValue = matchedPreset?.id ?? CUSTOM_ROTATION_OPTION.value
  const rotationOptions = matchedPreset ? ROTATION_OPTIONS : [...ROTATION_OPTIONS, CUSTOM_ROTATION_OPTION]

  const handleRotationChange = (id: RotationSelectValue) => {
    const preset = ROTATION_PRESETS.find((candidate) => candidate.id === id)
    if (preset) onSettingsChange({ rotationAngles: [...preset.angles] })
  }

  return (
    <AccordionSection
      title={t('controls.advancedSettings')}
      panelId="advanced-settings-panel"
      open={open}
      onToggle={onToggle}
    >
      <div className="form-grid">
        <MaxWordsField value={settings.maxWords} onChange={(maxWords) => onSettingsChange({ maxWords })} />

        <FontSizeField
          value={settings.fontSizeRange}
          onChange={(fontSizeRange) => onSettingsChange({ fontSizeRange })}
        />

        <label className="field-label" htmlFor="size-scale">{t('controls.sizeScale')}</label>
        <SelectField
          id="size-scale"
          value={settings.sizeScale}
          options={SIZE_SCALE_OPTIONS}
          onChange={(sizeScale) => onSettingsChange({ sizeScale })}
        />

        <label className="field-label" htmlFor="size-baseline">{t('controls.sizeBaseline')}</label>
        <SelectField
          id="size-baseline"
          value={settings.sizeBaseline}
          options={SIZE_BASELINE_OPTIONS}
          onChange={(sizeBaseline) => onSettingsChange({ sizeBaseline })}
        />
        <p className="field-hint">{t('controls.sizeBaselineHint')}</p>

        <label className="field-label" htmlFor="spiral">{t('controls.layout')}</label>
        <SelectField
          id="spiral"
          value={settings.spiral}
          options={SPIRAL_OPTIONS}
          onChange={(spiral) => onSettingsChange({ spiral })}
        />

        <label className="field-label" htmlFor="rotation">{t('controls.rotation')}</label>
        <SelectField
          id="rotation"
          value={rotationValue}
          options={rotationOptions}
          onChange={handleRotationChange}
        />

        <PaddingField value={settings.padding} onChange={(padding) => onSettingsChange({ padding })} />

        <label className="checkbox-field">
          <input
            id="debug-bounding-boxes"
            type="checkbox"
            checked={showBoundingBoxes}
            onChange={(event) => onShowBoundingBoxesChange(event.target.checked)}
          />
          {t('controls.boundingBoxes')}
        </label>
      </div>
    </AccordionSection>
  )
}
