import { scaleLinear, scaleOrdinal } from 'd3-scale'
import { contrastTextColor, getColorScheme, getSequentialRange } from '../constants/colors'
import type { CanvasBackground, PosType, WordCloudSettings, WordFrequency } from '../types'
import { POS_OPTIONS } from '../types'
import { scaledUnit } from './scales'

export type WordColorScale = (word: WordFrequency) => string

const FALLBACK_POS_COLOR = '#6b7280'

export type ColorSettings = Pick<
  WordCloudSettings,
  'colorRule' | 'colorSchemeId' | 'canvasBackground' | 'sizeScale'
>

/** タイトル・出典・凡例など、キャンバス上の補助テキストの色 */
export const getCanvasTextColors = (background: CanvasBackground): { primary: string; muted: string } => {
  return background === 'dark'
    ? { primary: '#f8fafc', muted: '#94a3b8' }
    : { primary: '#0f172a', muted: '#64748b' }
}

/** 品詞 → 色の対応（凡例と描画で同じものを使う） */
export const getPosColors = (
  schemeId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _background: CanvasBackground,
): Record<PosType, string> => {
  const { colors } = getColorScheme(schemeId)
  return Object.fromEntries(
    POS_OPTIONS.map((pos, index) => [pos, colors[index] ?? colors[0]]),
  ) as Record<PosType, string>
}

/**
 * 頻度の連続配色。0（最小頻度）〜1（最大頻度）を色に写す。
 * 語の色と凡例の色の帯で同じものを使う。
 */
export const createFrequencyRamp = (
  settings: Pick<ColorSettings, 'colorSchemeId' | 'canvasBackground'>,
): ((unit: number) => string) => {
  const range = getSequentialRange(settings.colorSchemeId, settings.canvasBackground)
  return scaleLinear<string>().domain([0, 1]).range(range).clamp(true)
}

export const createWordColorScale = (
  settings: ColorSettings,
  words: WordFrequency[],
  minValue: number,
  maxValue: number,
): WordColorScale => {
  if (settings.colorRule === 'pos') {
    const posColors: Record<string, string> = getPosColors(settings.colorSchemeId, settings.canvasBackground)
    return (word) => posColors[word.pos ?? '名詞'] ?? FALLBACK_POS_COLOR
  }

  if (settings.colorRule === 'frequency') {
    const ramp = createFrequencyRamp(settings)
    return (word) => ramp(scaledUnit(word.value, minValue, maxValue, settings.sizeScale))
  }

  const scheme = getColorScheme(settings.colorSchemeId)
  const schemeColorScale = scaleOrdinal<string, string>()
    .domain(words.map((word) => word.text))
    .range(scheme.colors)
  return (word) => schemeColorScale(word.text)
}

/** 塗り色の上に載せるラベルの色 */
export const labelColorOn = (fill: string) => contrastTextColor(fill)
