import { useState } from 'react'
import { clampToRange, parseNumberDraft } from './numberDraft'

interface NumberFieldProps {
  id?: string
  value: number
  min: number
  max: number
  /** フォーカスが外れた・Enter を押したときに、範囲へ丸めた整数で呼ばれる。値が変わらなければ呼ばれない */
  onCommit: (value: number) => void
  /** 入力中の文字列の通知。確定した・値が外から変わったときは null */
  onDraftChange?: (draft: string | null) => void
  'aria-label'?: string
}

interface Draft {
  text: string
  /** この文字列を入力し始めたときの value。value が外から変わったら捨てる */
  baseValue: number
}

/**
 * 入力中は文字列のまま保持し、フォーカスが外れたとき（または Enter）に範囲へ丸めて確定する数値入力欄。
 * 空欄や数値でない入力は、確定時に元の値へ戻す。
 */
export const NumberField = ({
  id,
  value,
  min,
  max,
  onCommit,
  onDraftChange,
  'aria-label': ariaLabel,
}: NumberFieldProps) => {
  const [draft, setDraft] = useState<Draft | null>(null)
  const activeDraft = draft && draft.baseValue === value ? draft.text : null

  const commit = () => {
    if (activeDraft === null) return
    const numeric = parseNumberDraft(activeDraft)
    setDraft(null)
    onDraftChange?.(null)
    if (numeric === null) return
    const next = clampToRange(Math.round(numeric), min, max)
    if (next !== value) onCommit(next)
  }

  return (
    <input
      id={id}
      type="number"
      aria-label={ariaLabel}
      min={min}
      max={max}
      value={activeDraft ?? String(value)}
      onChange={(event) => {
        setDraft({ text: event.target.value, baseValue: value })
        onDraftChange?.(event.target.value)
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
      }}
    />
  )
}
