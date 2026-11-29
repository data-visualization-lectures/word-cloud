import type { InputMode, StylePresetId, WordCloudSettings, WordFrequency } from '../types'
import { useI18n } from '../i18n'
import { AdvancedSection } from './controls/AdvancedSection'
import { AnalysisSection } from './controls/AnalysisSection'
import { PresetRow } from './controls/PresetRow'
import { StopwordsSection } from './controls/StopwordsSection'
import { StyleSection } from './controls/StyleSection'
import { TextInputSection } from './controls/TextInputSection'
import { WordListSection } from './controls/WordListSection'
import { useAccordionState } from './controls/useAccordionState'
import './controls/controls.css'

interface ControlsPanelProps {
  text: string
  onTextChange: (value: string) => void
  stopwordsText: string
  onStopwordsChange: (value: string) => void
  settings: WordCloudSettings
  onSettingsChange: (patch: Partial<WordCloudSettings>) => void
  onApplyPreset: (presetId: StylePresetId) => void
  tokenCount: number
  words: WordFrequency[]
  inputMode: InputMode
  onInputModeChange: (mode: InputMode) => void
  onGenerate: () => void
  hasGenerated: boolean
  showBoundingBoxes: boolean
  onShowBoundingBoxesChange: (value: boolean) => void
  onExcludeWord: (text: string) => void
  onMergeWords: (texts: string[]) => void
}

export const ControlsPanel = ({
  text,
  onTextChange,
  stopwordsText,
  onStopwordsChange,
  settings,
  onSettingsChange,
  onApplyPreset,
  tokenCount,
  words,
  inputMode,
  onInputModeChange,
  onGenerate,
  hasGenerated,
  showBoundingBoxes,
  onShowBoundingBoxesChange,
  onExcludeWord,
  onMergeWords,
}: ControlsPanelProps) => {
  const { t } = useI18n()
  const accordion = useAccordionState(hasGenerated)

  const handleGenerate = () => {
    // 初回生成は hasGenerated の切り替わりで開閉が整う。生成済みからの再生成はここで整える
    if (hasGenerated) accordion.showGeneratedLayout()
    onGenerate()
  }

  return (
    <section className="controls-panel">
      <h1>Word Cloud</h1>
      <p className="panel-description">{t('controls.description')}</p>

      <PresetRow onApplyPreset={onApplyPreset} />

      <TextInputSection
        open={accordion.open.text}
        onToggle={() => accordion.toggle('text')}
        text={text}
        onTextChange={onTextChange}
        inputMode={inputMode}
        onInputModeChange={onInputModeChange}
        tokenCount={tokenCount}
        onGenerate={handleGenerate}
      />
      <WordListSection
        open={accordion.open.wordList}
        onToggle={() => accordion.toggle('wordList')}
        words={words}
        onExcludeWord={onExcludeWord}
        onMergeWords={onMergeWords}
      />
      <AnalysisSection
        open={accordion.open.analysis}
        onToggle={() => accordion.toggle('analysis')}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
      <StyleSection
        open={accordion.open.style}
        onToggle={() => accordion.toggle('style')}
        settings={settings}
        onSettingsChange={onSettingsChange}
      />
      <StopwordsSection
        open={accordion.open.stopwords}
        onToggle={() => accordion.toggle('stopwords')}
        stopwordsText={stopwordsText}
        onStopwordsChange={onStopwordsChange}
      />
      <AdvancedSection
        open={accordion.open.advanced}
        onToggle={() => accordion.toggle('advanced')}
        settings={settings}
        onSettingsChange={onSettingsChange}
        showBoundingBoxes={showBoundingBoxes}
        onShowBoundingBoxesChange={onShowBoundingBoxesChange}
      />
    </section>
  )
}
