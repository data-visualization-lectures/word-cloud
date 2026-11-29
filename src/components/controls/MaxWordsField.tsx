import { useState } from 'react'
import { PipsMode } from 'nouislider'
import { SETTING_LIMITS } from '../../constants/settings'
import { useNoUiSlider, type SliderConfig } from '../../hooks/useNoUiSlider'
import { useI18n } from '../../i18n'
import { NumberField } from './NumberField'
import { checkNumberDraft } from './numberDraft'

const { min, max, step } = SETTING_LIMITS.maxWords

const SLIDER: SliderConfig = {
  min,
  max,
  step,
  connect: [true, false],
  pips: { mode: PipsMode.Range, density: 3 },
}

interface MaxWordsFieldProps {
  value: number
  onChange: (value: number) => void
}

interface Draft {
  text: string
  baseValue: number
}

export const MaxWordsField = ({ value, onChange }: MaxWordsFieldProps) => {
  const { t } = useI18n()
  // ドラッグ中だけ数値欄に出す値。設定は離したときに確定する
  const [sliding, setSliding] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const shown = sliding ?? value

  const sliderRef = useNoUiSlider({
    config: SLIDER,
    value: [value],
    onSlide: ([next]) => {
      setSliding(next)
      setDraft(null)
    },
    // 値が元に戻っていても、ドラッグを終えたら数値欄を設定値の表示へ戻す
    onEnd: () => {
      setSliding(null)
      setDraft(null)
    },
    onChange: ([next]) => onChange(next),
  })

  const draftText = draft && draft.baseValue === shown ? draft.text : null
  const problem = draftText === null ? null : checkNumberDraft(draftText, min, max)
  const errorMessage =
    problem === 'empty'
      ? t('controls.enterValue')
      : problem === 'notNumber'
        ? t('controls.enterNumber')
        : problem === 'outOfRange'
          ? t('controls.maxWordsRange', { min, max })
          : null

  return (
    <>
      <label className="field-label" htmlFor="max-words">{t('controls.maxWords')}</label>
      <div className="input-with-slider">
        <div className="nouislider-control" ref={sliderRef} />
        <NumberField
          id="max-words"
          value={shown}
          min={min}
          max={max}
          onCommit={onChange}
          onDraftChange={(text) => setDraft(text === null ? null : { text, baseValue: shown })}
        />
      </div>
      <p className={`field-hint ${errorMessage ? 'error' : ''}`}>
        {errorMessage ?? t('controls.maxWordsHint', { min, max, step })}
      </p>
    </>
  )
}
