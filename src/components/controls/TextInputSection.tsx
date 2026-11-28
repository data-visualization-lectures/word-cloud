import type { ChangeEvent } from 'react'
import type { InputMode } from '../../types'
import { useI18n } from '../../i18n'
import { looksLikeFrequencyTable } from '../../lib/textProcessing'
import { AccordionSection } from './AccordionSection'
import type { AccordionProps } from './types'

interface TextInputSectionProps extends AccordionProps {
  text: string
  onTextChange: (value: string) => void
  inputMode: InputMode
  onInputModeChange: (mode: InputMode) => void
  tokenCount: number
  onGenerate: () => void
}

export const TextInputSection = ({
  open,
  onToggle,
  text,
  onTextChange,
  inputMode,
  onInputModeChange,
  tokenCount,
  onGenerate,
}: TextInputSectionProps) => {
  const { t } = useI18n()

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result
      if (typeof content === 'string') {
        onTextChange(content)
        if (file.name.endsWith('.csv') || looksLikeFrequencyTable(content)) {
          onInputModeChange('frequency')
        } else {
          onInputModeChange('text')
        }
      }
    }
    reader.onerror = () => {
      alert(t('controls.fileReadError'))
    }
    reader.readAsText(file, 'UTF-8')
    event.target.value = ''
  }

  return (
    <AccordionSection
      title={t('controls.textInput')}
      labelFor="text-input"
      panelId="text-accordion-panel"
      sectionClassName="text-input-section"
      open={open}
      onToggle={onToggle}
    >
      <div className="segmented">
        <button
          type="button"
          className={inputMode === 'text' ? 'segmented-active' : ''}
          onClick={() => onInputModeChange('text')}
        >
          {t('controls.inputModeText')}
        </button>
        <button
          type="button"
          className={inputMode === 'frequency' ? 'segmented-active' : ''}
          onClick={() => onInputModeChange('frequency')}
        >
          {t('controls.inputModeCsv')}
        </button>
      </div>
      <div className="file-row">
        <label htmlFor="file-upload" className="file-upload-label">{t('controls.selectFile')}</label>
        <input
          id="file-upload"
          type="file"
          accept=".txt,.csv"
          onChange={handleFileUpload}
          style={{ display: 'none' }}
        />
      </div>
      <textarea
        id="text-input"
        className="textarea"
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        placeholder={inputMode === 'frequency' ? t('controls.csvPlaceholder') : t('controls.placeholder')}
        rows={inputMode === 'frequency' ? 8 : 10}
      />
      {inputMode === 'frequency' && <p className="field-hint">{t('controls.csvHint')}</p>}
      <div className="input-actions">
        <p className="field-hint">
          {t('controls.wordCount')}: <strong>{tokenCount}</strong>
        </p>
        <button type="button" className="generate-button" onClick={onGenerate}>
          {t('controls.generate')}
        </button>
      </div>
    </AccordionSection>
  )
}
