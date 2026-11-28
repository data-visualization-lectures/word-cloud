import { scaleLinear, scaleOrdinal } from 'd3-scale'
import { contrastTextColor, getColorScheme, getSequentialRange } from '../constants/colors'
import type { PosType, WordCloudSettings, WordFrequency } from '../types'
import { POS_OPTIONS } from '../types'

export type WordColorScale = (word: WordFrequency) => string

const FALLBACK_POS_COLOR = '#6b7280'

/** 品詞 → 色の対応（凡例と描画で同じものを使う） */
export const getPosColors = (schemeId: string): Record<PosType, string> => {
  const { colors } = getColorScheme(schemeId)
  return Object.fromEntries(
    POS_OPTIONS.map((pos, index) => [pos, colors[index] ?? colors[0]]),
  ) as Record<PosType, string>
}

export const createWordColorScale = (
  settings: WordCloudSettings,
  words: WordFrequency[],
  minValue: number,
  maxValue: number,
): WordColorScale => {
  if (settings.colorRule === 'pos') {
    const posColors: Record<string, string> = getPosColors(settings.colorSchemeId)
    return (word) => posColors[word.pos ?? '名詞'] ?? FALLBACK_POS_COLOR
  }

  if (settings.colorRule === 'frequency') {
    const range = getSequentialRange(settings.colorSchemeId, settings.canvasBackground)
    if (minValue === maxValue) {
      return () => range[1]
    }
    const frequencyColorScale = scaleLinear<string>().domain([minValue, maxValue]).range(range)
    return (word) => frequencyColorScale(word.value)
  }

  const scheme = getColorScheme(settings.colorSchemeId)
  const schemeColorScale = scaleOrdinal<string, string>()
    .domain(words.map((word) => word.text))
    .range(scheme.colors)
  return (word) => schemeColorScale(word.text)
}

/** 塗り色の上に載せるラベルの色 */
export const labelColorOn = (fill: string) => contrastTextColor(fill)
