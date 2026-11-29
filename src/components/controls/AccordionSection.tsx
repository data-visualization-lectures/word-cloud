import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'

interface AccordionSectionProps {
  /** 見出しの文字列。開閉ボタンの読み上げ名にも使う */
  title: string
  /** 開いたときの本体の id。開閉ボタンの aria-controls が指す */
  panelId: string
  /** 見出しを label にして関連付ける入力欄の id */
  labelFor?: string
  open: boolean
  onToggle: () => void
  sectionClassName?: string
  panelClassName?: string
  children: ReactNode
}

export const AccordionSection = ({
  title,
  panelId,
  labelFor,
  open,
  onToggle,
  sectionClassName,
  panelClassName,
  children,
}: AccordionSectionProps) => {
  const { t } = useI18n()

  return (
    <div className={sectionClassName ? `form-section ${sectionClassName}` : 'form-section'}>
      <div className="field-label-row">
        {labelFor ? (
          <label className="field-label" htmlFor={labelFor}>{title}</label>
        ) : (
          <span className="field-label">{title}</span>
        )}
        <button
          type="button"
          className="accordion-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={t('controls.accordionToggle', { name: title })}
          onClick={onToggle}
        >
          <span aria-hidden="true">{open ? 'ー' : '＋'}</span>
        </button>
      </div>
      {open && (
        <div
          id={panelId}
          className={panelClassName ? `accordion-panel ${panelClassName}` : 'accordion-panel'}
        >
          {children}
        </div>
      )}
    </div>
  )
}
