import {
  ASPECT_RATIO_OPTIONS,
  CANVAS_BACKGROUND_OPTIONS,
  COLOR_RULE_OPTIONS,
  COLOR_SCHEME_OPTIONS,
  FONT_FAMILY_OPTIONS,
  FONT_WEIGHT_OPTIONS,
} from '../../constants/controls'
import { useI18n } from '../../i18n'
import { AccordionSection } from './AccordionSection'
import { SelectField } from './SelectField'
import type { AccordionProps, SettingsProps } from './types'

export const StyleSection = ({
  open,
  onToggle,
  settings,
  onSettingsChange,
}: AccordionProps & SettingsProps) => {
  const { t } = useI18n()

  return (
    <AccordionSection
      title={t('controls.style')}
      panelId="style-panel"
      panelClassName="form-grid"
      open={open}
      onToggle={onToggle}
    >
      <label className="field-label" htmlFor="font-family">{t('controls.fontFamily')}</label>
      <SelectField
        id="font-family"
        value={settings.fontFamilyId}
        options={FONT_FAMILY_OPTIONS}
        onChange={(fontFamilyId) => onSettingsChange({ fontFamilyId })}
      />
      <label className="field-label" htmlFor="font-weight">{t('controls.fontWeight')}</label>
      <SelectField
        id="font-weight"
        value={settings.fontWeight}
        options={FONT_WEIGHT_OPTIONS}
        onChange={(fontWeight) => onSettingsChange({ fontWeight })}
      />
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.weightByFrequency}
          onChange={(event) => onSettingsChange({ weightByFrequency: event.target.checked })}
        />
        {t('controls.weightByFrequency')}
      </label>
      <label className="field-label" htmlFor="color-scheme">{t('controls.colorScheme')}</label>
      <SelectField
        id="color-scheme"
        value={settings.colorSchemeId}
        options={COLOR_SCHEME_OPTIONS}
        onChange={(colorSchemeId) => onSettingsChange({ colorSchemeId })}
      />
      <label className="field-label" htmlFor="color-rule">{t('controls.colorRule')}</label>
      <SelectField
        id="color-rule"
        value={settings.colorRule}
        options={COLOR_RULE_OPTIONS}
        onChange={(colorRule) => onSettingsChange({ colorRule })}
      />
      <label className="field-label" htmlFor="canvas-bg">{t('controls.canvasBackground')}</label>
      <SelectField
        id="canvas-bg"
        value={settings.canvasBackground}
        options={CANVAS_BACKGROUND_OPTIONS}
        onChange={(canvasBackground) => onSettingsChange({ canvasBackground })}
      />
      <label className="field-label" htmlFor="aspect-ratio">{t('controls.aspectRatio')}</label>
      <SelectField
        id="aspect-ratio"
        value={settings.aspectRatio}
        options={ASPECT_RATIO_OPTIONS}
        onChange={(aspectRatio) => onSettingsChange({ aspectRatio })}
      />
      <label className="checkbox-field">
        <input
          id="show-legend"
          type="checkbox"
          checked={settings.showLegend}
          onChange={(event) => onSettingsChange({ showLegend: event.target.checked })}
        />
        {t('controls.showLegend')}
      </label>
      <label className="field-label" htmlFor="chart-title">{t('controls.chartTitle')}</label>
      <input
        id="chart-title"
        type="text"
        value={settings.chartTitle}
        placeholder={t('controls.titlePlaceholder')}
        onChange={(event) => onSettingsChange({ chartTitle: event.target.value })}
      />
      <label className="field-label" htmlFor="chart-source">{t('controls.chartSource')}</label>
      <input
        id="chart-source"
        type="text"
        value={settings.chartSource}
        placeholder={t('controls.titlePlaceholder')}
        onChange={(event) => onSettingsChange({ chartSource: event.target.value })}
      />
    </AccordionSection>
  )
}
