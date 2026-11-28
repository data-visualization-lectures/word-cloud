/** 数値入力欄に入力中の文字列を、範囲に丸める前に検査した結果 */
export type NumberDraftProblem = 'empty' | 'notNumber' | 'outOfRange'

export const parseNumberDraft = (draft: string): number | null => {
  if (draft.trim() === '') return null
  const numeric = Number(draft)
  return Number.isFinite(numeric) ? numeric : null
}

export const checkNumberDraft = (
  draft: string,
  min: number,
  max: number,
): NumberDraftProblem | null => {
  if (draft.trim() === '') return 'empty'
  const numeric = parseNumberDraft(draft)
  if (numeric === null) return 'notNumber'
  return numeric < min || numeric > max ? 'outOfRange' : null
}

export const clampToRange = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))
