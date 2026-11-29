import type { StylePresetId } from '../../types'
import type { TranslationKey } from '../../i18n'
import { useI18n } from '../../i18n'

const PRESETS: { id: StylePresetId; labelKey: TranslationKey }[] = [
  { id: 'report', labelKey: 'controls.presetReport' },
  { id: 'presentation', labelKey: 'controls.presetPresentation' },
  { id: 'dark', labelKey: 'controls.presetDark' },
]

interface PresetRowProps {
  onApplyPreset: (presetId: StylePresetId) => void
}

export const PresetRow = ({ onApplyPreset }: PresetRowProps) => {
  const { t } = useI18n()

  return (
    <div className="preset-row" role="group" aria-label={t('controls.preset')}>
      {PRESETS.map(({ id, labelKey }) => (
        <button key={id} type="button" className="preset-button" onClick={() => onApplyPreset(id)}>
          {t(labelKey)}
        </button>
      ))}
    </div>
  )
}
