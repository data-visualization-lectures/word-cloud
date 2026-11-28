import { POS_LABEL_KEYS } from '../../constants/pos'
import { COMPOUND_MAX_OPTIONS, TOKEN_FORM_OPTIONS } from '../../constants/controls'
import { SETTING_LIMITS } from '../../constants/settings'
import { useI18n } from '../../i18n'
import type { PosType } from '../../types'
import { POS_OPTIONS } from '../../types'
import { AccordionSection } from './AccordionSection'
import { NumberField } from './NumberField'
import { SelectField } from './SelectField'
import type { AccordionProps, SettingsProps } from './types'

export const AnalysisSection = ({
  open,
  onToggle,
  settings,
  onSettingsChange,
}: AccordionProps & SettingsProps) => {
  const { t } = useI18n()

  const togglePos = (pos: PosType) => {
    const enabled = new Set(settings.enabledPos)
    if (enabled.has(pos)) {
      enabled.delete(pos)
    } else {
      enabled.add(pos)
    }
    if (enabled.size === 0) enabled.add('名詞')
    onSettingsChange({ enabledPos: POS_OPTIONS.filter((item) => enabled.has(item)) })
  }

  return (
    <AccordionSection
      title={t('controls.analysis')}
      panelId="analysis-panel"
      panelClassName="form-grid"
      open={open}
      onToggle={onToggle}
    >
      <span className="field-label">{t('controls.posFilter')}</span>
      <div className="chip-row">
        {POS_OPTIONS.map((pos) => (
          <label key={pos} className="chip">
            <input
              type="checkbox"
              checked={settings.enabledPos.includes(pos)}
              onChange={() => togglePos(pos)}
            />
            {t(POS_LABEL_KEYS[pos])}
          </label>
        ))}
      </div>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.excludeNoisePos}
          onChange={(event) => onSettingsChange({ excludeNoisePos: event.target.checked })}
        />
        {t('controls.excludeNoise')}
      </label>
      <p className="field-hint">{t('controls.excludeNoiseHint')}</p>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.compoundNouns}
          onChange={(event) => onSettingsChange({ compoundNouns: event.target.checked })}
        />
        {t('controls.compoundNouns')}
      </label>
      <label className="field-label" htmlFor="compound-max">{t('controls.compoundMax')}</label>
      <SelectField
        id="compound-max"
        value={settings.compoundMaxLength}
        options={COMPOUND_MAX_OPTIONS}
        disabled={!settings.compoundNouns}
        onChange={(compoundMaxLength) => onSettingsChange({ compoundMaxLength })}
      />
      <label className="field-label" htmlFor="token-form">{t('controls.tokenForm')}</label>
      <SelectField
        id="token-form"
        value={settings.tokenForm}
        options={TOKEN_FORM_OPTIONS}
        onChange={(tokenForm) => onSettingsChange({ tokenForm })}
      />
      <label className="field-label" htmlFor="min-frequency">{t('controls.minFrequency')}</label>
      <NumberField
        id="min-frequency"
        value={settings.minFrequency}
        min={SETTING_LIMITS.minFrequency.min}
        max={SETTING_LIMITS.minFrequency.max}
        onCommit={(minFrequency) => onSettingsChange({ minFrequency })}
      />
    </AccordionSection>
  )
}
