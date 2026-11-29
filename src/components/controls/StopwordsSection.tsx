import { useI18n } from '../../i18n'
import { AccordionSection } from './AccordionSection'
import type { AccordionProps } from './types'

interface StopwordsSectionProps extends AccordionProps {
  stopwordsText: string
  onStopwordsChange: (value: string) => void
}

export const StopwordsSection = ({
  open,
  onToggle,
  stopwordsText,
  onStopwordsChange,
}: StopwordsSectionProps) => {
  const { t } = useI18n()

  return (
    <AccordionSection
      title={t('controls.stopwords')}
      labelFor="stopwords"
      panelId="stopwords-accordion-panel"
      open={open}
      onToggle={onToggle}
    >
      <textarea
        id="stopwords"
        className="textarea small"
        value={stopwordsText}
        onChange={(event) => onStopwordsChange(event.target.value)}
        rows={8}
      />
      <p className="field-hint">{t('controls.stopwordsHint')}</p>
    </AccordionSection>
  )
}
