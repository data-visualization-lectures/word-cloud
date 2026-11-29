import { getFontOption } from '../constants/fonts'
import type { FontFamilyId } from '../types'

const FONT_LOAD_TIMEOUT_MS = 4000

/**
 * 指定フォントの、指定ウェイト・指定文字の Web フォントを読み込み終えるまで待つ。
 * 日本語フォントは文字ごとに分割配信されるため、実際に描く文字を sampleText に渡す。
 * 読み込みに失敗・時間切れになっても reject せず、代替フォントのまま続行する。
 */
export const ensureFontsLoaded = async (
  fontFamilyId: FontFamilyId,
  weights: number[],
  sampleText: string,
): Promise<void> => {
  if (typeof document === 'undefined' || !document.fonts) return
  const { family } = getFontOption(fontFamilyId)
  const text = Array.from(new Set(sampleText)).join('') || 'あA'
  const uniqueWeights = Array.from(new Set(weights))
  const loading = Promise.all(
    uniqueWeights.map((weight) => document.fonts.load(`${weight} 32px "${family}"`, text)),
  )
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, FONT_LOAD_TIMEOUT_MS) })
  try {
    await Promise.race([loading, timeout])
  } catch {
    // 代替フォントで続行する
  } finally {
    clearTimeout(timer)
  }
}
