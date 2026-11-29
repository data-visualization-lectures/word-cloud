import type { WordFrequency } from '../../types'
import { useI18n } from '../../i18n'
import { WordListPanel } from '../WordListPanel'
import { AccordionSection } from './AccordionSection'
import type { AccordionProps } from './types'

interface WordListSectionProps extends AccordionProps {
  words: WordFrequency[]
  onExcludeWord: (text: string) => void
  onMergeWords: (texts: string[]) => void
}

export const WordListSection = ({
  open,
  onToggle,
  words,
  onExcludeWord,
  onMergeWords,
}: WordListSectionProps) => {
  const { t } = useI18n()

  return (
    <AccordionSection title={t('controls.wordList')} panelId="word-list-panel" open={open} onToggle={onToggle}>
      <WordListPanel words={words} onExclude={onExcludeWord} onMerge={onMergeWords} />
    </AccordionSection>
  )
}
