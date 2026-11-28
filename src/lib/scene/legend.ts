import type { TranslationKey } from '../../i18n'
import { POS_LABEL_KEYS } from '../../constants/pos'
import type { PosType, ViewMode, WordCloudSettings } from '../../types'
import { POS_OPTIONS } from '../../types'
import { createFrequencyRamp, getCanvasTextColors, type WordColorScale } from '../color'
import type { Rect } from '../layout/frame'
import type { LayoutWord } from '../layout/types'
import type { SceneShape } from './types'

/** 凡例に出す翻訳済みの文字列 */
export interface LegendLabels {
  /** 頻度の見出し（例「出現回数」） */
  frequency: string
  /** 品詞の見出し（例「品詞」） */
  partOfSpeech: string
  /** 値の範囲。{min} と {max} を置き換える（例「{min}〜{max}」） */
  range: string
  /** クラウドでの大きさの意味（例「文字が大きいほど多い」） */
  sizeCloud: string
  /** バブルでの大きさの意味（例「円の面積は出現回数に比例」） */
  sizeBubble: string
  /** 色に意味がないことの注記（colorRule が scheme のとき） */
  colorNotMeaningful: string
  /** 品詞名 */
  pos: Record<PosType, string>
}

/** 翻訳関数から LegendLabels を作る */
export const createLegendLabels = (t: (key: TranslationKey) => string): LegendLabels => ({
  frequency: t('legend.frequency'),
  partOfSpeech: t('legend.partOfSpeech'),
  range: t('legend.range'),
  sizeCloud: t('legend.sizeCloud'),
  sizeBubble: t('legend.sizeBubble'),
  colorNotMeaningful: t('legend.colorNotMeaningful'),
  pos: Object.fromEntries(POS_OPTIONS.map((pos) => [pos, t(POS_LABEL_KEYS[pos])])) as Record<PosType, string>,
})

export interface LegendInput {
  rect: Rect
  settings: Pick<WordCloudSettings, 'colorRule' | 'colorSchemeId' | 'canvasBackground'>
  viewMode: ViewMode
  /** 図に描かれる語（品詞の色見本の抽出に使う） */
  layoutWords: LayoutWord[]
  colorScale: WordColorScale
  minValue: number
  maxValue: number
  labels: LegendLabels
}

const HEADING_SIZE = 14
const LABEL_SIZE = 13
const MIN_FONT_SIZE = 11
const ROW1_OFFSET = 13
const ROW2_OFFSET = 35
const BAR_WIDTH = 140
const BAR_HEIGHT = 10
const SWATCH = 12
const GRADIENT_STOPS = 7

/**
 * テキスト幅の概算（描画フォントに依らず、やや大きめに見積もる）。
 * 凡例の割り付けと、図形が領域に収まるかの検査に使う。
 */
export const estimateTextWidth = (text: string, fontSize: number, fontWeight = 400): number => {
  let em = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 0x2e80 || (code >= 0x1100 && code <= 0x11ff)) em += 1
    else if (char === ' ') em += 0.3
    else if (/[A-Z]/.test(char) || char === 'm' || char === 'w' || char === 'M' || char === 'W') em += 0.72
    else em += 0.6
  }
  return em * fontSize * (fontWeight >= 600 ? 1.06 : 1)
}

const formatValue = (value: number) => (
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)
)

type Item =
  | { type: 'text'; text: string; size: number; weight: number; muted: boolean; gapAfter: number }
  | { type: 'bar'; width: number; gradient: string[]; gapAfter: number }
  | { type: 'swatch'; fill: string; gapAfter: number }

const fontSizeFor = (size: number, factor: number) => Math.max(MIN_FONT_SIZE, Math.round(size * factor))

const itemWidth = (item: Item, factor: number) => {
  if (item.type === 'text') {
    return estimateTextWidth(item.text, fontSizeFor(item.size, factor), item.weight)
  }
  if (item.type === 'bar') return Math.max(60, item.width * factor)
  return SWATCH
}

const rowWidth = (items: Item[], factor: number) => items.reduce(
  (sum, item, index) => sum + itemWidth(item, factor) + (index < items.length - 1 ? item.gapAfter * factor : 0),
  0,
)

/** 1行ぶんの要素を左から並べる。幅が足りなければ文字・帯・間隔を縮める */
const layoutRow = (
  items: Item[],
  rect: Rect,
  centerY: number,
  colors: { primary: string; muted: string },
): SceneShape[] => {
  let factor = 1
  for (let i = 0; i < 8 && rowWidth(items, factor) > rect.width; i += 1) {
    factor *= Math.max(0.6, rect.width / rowWidth(items, factor))
  }
  const shapes: SceneShape[] = []
  let x = rect.x
  for (const item of items) {
    const width = itemWidth(item, factor)
    if (item.type === 'text') {
      shapes.push({
        kind: 'text',
        text: item.text,
        x,
        y: centerY,
        fontSize: fontSizeFor(item.size, factor),
        fontWeight: item.weight,
        fill: item.muted ? colors.muted : colors.primary,
        anchor: 'start',
        baseline: 'middle',
      })
    } else if (item.type === 'bar') {
      shapes.push({
        kind: 'rect',
        x,
        y: centerY - BAR_HEIGHT / 2,
        width,
        height: BAR_HEIGHT,
        fill: { gradient: item.gradient },
        radius: 2,
      })
    } else {
      shapes.push({
        kind: 'rect',
        x,
        y: centerY - SWATCH / 2,
        width: SWATCH,
        height: SWATCH,
        fill: item.fill,
        radius: 3,
      })
    }
    x += width + item.gapAfter * factor
  }
  return shapes
}

const text = (value: string, options: Partial<Extract<Item, { type: 'text' }>> = {}): Item => ({
  type: 'text',
  text: value,
  size: LABEL_SIZE,
  weight: 500,
  muted: true,
  gapAfter: 8,
  ...options,
})

const heading = (value: string): Item => text(value, { size: HEADING_SIZE, weight: 700, muted: false, gapAfter: 12 })

/** 図に現れる品詞を POS_OPTIONS の順に、未知の品詞はその後ろに並べる */
const collectPosEntries = (
  layoutWords: LayoutWord[],
  colorScale: WordColorScale,
  labels: LegendLabels,
): { label: string; fill: string }[] => {
  const seen = new Map<string, LayoutWord>()
  for (const word of layoutWords) {
    const key = word.pos ?? '名詞'
    if (!seen.has(key)) seen.set(key, word)
  }
  const known = POS_OPTIONS.filter((pos) => seen.has(pos))
  const unknown = [...seen.keys()].filter((key) => !(POS_OPTIONS as string[]).includes(key))
  return [...known, ...unknown].map((key) => ({
    label: (labels.pos as Record<string, string>)[key] ?? key,
    fill: colorScale(seen.get(key)!),
  }))
}

/**
 * 凡例の図形を組み立てる。すべて rect の中に収める。
 * 1行目に色の意味（頻度の色の帯／品詞の色見本／出現回数の範囲）、2行目に大きさの意味を置く。
 */
export const buildLegend = ({
  rect,
  settings,
  viewMode,
  layoutWords,
  colorScale,
  minValue,
  maxValue,
  labels,
}: LegendInput): SceneShape[] => {
  const colors = getCanvasTextColors(settings.canvasBackground)
  const sizeNote = viewMode === 'bubble' ? labels.sizeBubble : labels.sizeCloud
  const range = labels.range
    .replace('{min}', formatValue(minValue))
    .replace('{max}', formatValue(maxValue))
  const row1Y = rect.y + ROW1_OFFSET
  const row2Y = rect.y + ROW2_OFFSET

  let row1: Item[]
  let row2: Item[]

  if (settings.colorRule === 'frequency') {
    const ramp = createFrequencyRamp(settings)
    const gradient = Array.from({ length: GRADIENT_STOPS }, (_, i) => ramp(i / (GRADIENT_STOPS - 1)))
    row1 = [
      heading(labels.frequency),
      text(formatValue(minValue), { gapAfter: 6 }),
      { type: 'bar', width: BAR_WIDTH, gradient, gapAfter: 6 },
      text(formatValue(maxValue)),
    ]
    row2 = [text(sizeNote)]
  } else if (settings.colorRule === 'pos') {
    row1 = [heading(labels.partOfSpeech)]
    for (const entry of collectPosEntries(layoutWords, colorScale, labels)) {
      row1.push({ type: 'swatch', fill: entry.fill, gapAfter: 5 })
      row1.push(text(entry.label, { muted: false, gapAfter: 14 }))
    }
    row2 = [
      text(labels.frequency, { muted: false, weight: 700 }),
      text(range, { gapAfter: 14 }),
      text(sizeNote),
    ]
  } else {
    row1 = [
      heading(labels.frequency),
      text(range, { muted: false, gapAfter: 14 }),
      text(sizeNote),
    ]
    row2 = [text(labels.colorNotMeaningful)]
  }

  return [
    ...layoutRow(row1, rect, row1Y, colors),
    ...layoutRow(row2, rect, row2Y, colors),
  ]
}
