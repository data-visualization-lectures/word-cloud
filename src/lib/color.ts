import { color as parseColor } from 'd3-color'
import { interpolateLab } from 'd3-interpolate'
import { scaleOrdinal } from 'd3-scale'
import {
  CANVAS_BACKGROUND_COLORS,
  POS_COLORS,
  POS_COLORS_ON_DARK,
  getSchemeColors,
  getSequentialRange,
} from '../constants/colors'
import type { CanvasBackground, PosType, WordCloudSettings, WordFrequency } from '../types'
import { scaledUnit } from './scales'

export type WordColorScale = (word: WordFrequency) => string

const FALLBACK_POS_COLOR = '#6b7280'
const LABEL_DARK = '#0f172a'
const LABEL_LIGHT = '#ffffff'

export type ColorSettings = Pick<
  WordCloudSettings,
  'colorRule' | 'colorSchemeId' | 'canvasBackground' | 'sizeScale'
>

const toLinear = (channel: number) => {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** WCAG の相対輝度。解析できない色は null */
const relativeLuminance = (css: string): number | null => {
  const parsed = parseColor(css)
  if (!parsed) return null
  const { r, g, b } = parsed.rgb()
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/**
 * WCAG のコントラスト比（1〜21）。hex / `rgb(...)` など d3-color が解く色文字列を受け付ける。
 * 不透明な色を前提とし、解析できない色が含まれるときは 1 を返す。
 */
export const contrastRatio = (a: string, b: string): number => {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  if (la === null || lb === null) return 1
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** タイトル・出典・凡例など、キャンバス上の補助テキストの色 */
export const getCanvasTextColors = (background: CanvasBackground): { primary: string; muted: string } => {
  return background === 'dark'
    ? { primary: '#f8fafc', muted: '#94a3b8' }
    : { primary: '#0f172a', muted: '#64748b' }
}

/** 品詞 → 色の対応（凡例と描画で同じものを使う）。配色テーマとは独立 */
export const getPosColors = (background: CanvasBackground): Record<PosType, string> => {
  return background === 'dark' ? { ...POS_COLORS_ON_DARK } : { ...POS_COLORS }
}

/**
 * 頻度の連続配色。0（最小頻度）〜1（最大頻度）を色に写す。
 * 語の色と凡例の色の帯で同じものを使う。範囲上のどの色も背景とのコントラストが 3:1 以上で、
 * 頻度が高いほどコントラストが大きくなる。
 */
export const createFrequencyRamp = (
  settings: Pick<ColorSettings, 'colorSchemeId' | 'canvasBackground'>,
): ((unit: number) => string) => {
  const [low, high] = getSequentialRange(settings.colorSchemeId, settings.canvasBackground)
  const interpolate = interpolateLab(low, high)
  return (unit) => interpolate(Number.isNaN(unit) ? 1 : Math.min(1, Math.max(0, unit)))
}

export const createWordColorScale = (
  settings: ColorSettings,
  words: WordFrequency[],
  minValue: number,
  maxValue: number,
): WordColorScale => {
  if (settings.colorRule === 'pos') {
    const posColors: Record<string, string> = getPosColors(settings.canvasBackground)
    // 頻度表では品詞に任意の文字列が入るので、自身のキーだけを引く
    return (word) => {
      const pos = word.pos ?? '名詞'
      return Object.hasOwn(posColors, pos) ? posColors[pos] : FALLBACK_POS_COLOR
    }
  }

  if (settings.colorRule === 'frequency') {
    const ramp = createFrequencyRamp(settings)
    return (word) => ramp(scaledUnit(word.value, minValue, maxValue, settings.sizeScale))
  }

  const schemeColorScale = scaleOrdinal<string, string>()
    .domain(words.map((word) => word.text))
    .range(getSchemeColors(settings.colorSchemeId, settings.canvasBackground))
  return (word) => schemeColorScale(word.text)
}

/** 塗り色の上に載せるラベルの色（濃色と明色のうちコントラスト比が大きいほう） */
export const labelColorOn = (fill: string): string => {
  return contrastRatio(fill, LABEL_DARK) >= contrastRatio(fill, LABEL_LIGHT) ? LABEL_DARK : LABEL_LIGHT
}

/** 背景設定に対応するキャンバス色（透明は白とみなす）。コントラスト検査や凡例で使う */
export const resolveBackgroundColor = (background: CanvasBackground): string => {
  return CANVAS_BACKGROUND_COLORS[background] ?? '#ffffff'
}
