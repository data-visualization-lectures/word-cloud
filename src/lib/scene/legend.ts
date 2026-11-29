import type { TranslationKey } from '../../i18n'
import { POS_LABEL_KEYS } from '../../constants/pos'
import type { PosType, ViewMode, WordCloudSettings } from '../../types'
import { POS_OPTIONS } from '../../types'
import { createFrequencyRamp, getCanvasTextColors, type WordColorScale } from '../color'
import type { Rect } from '../layout/frame'
import type { LayoutWord } from '../layout/types'
import { scaledUnit } from '../scales'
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
  /** 既知の品詞（名詞・動詞・形容詞・副詞）以外をまとめた項目名（例「その他」） */
  other: string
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
  other: t('legend.other'),
})

export interface LegendInput {
  rect: Rect
  settings: Pick<WordCloudSettings, 'colorRule' | 'colorSchemeId' | 'canvasBackground' | 'sizeScale'>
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
const MIN_BAR_WIDTH = 24
const BAR_HEIGHT = 10
const SWATCH = 12
const MIN_SWATCH = 8
/**
 * 頻度の色の帯の段数（色の止まりの数）。sqrt や log では最小値の近くで色が急に変わるので、
 * 帯の幅（約140px）に対して1段が2px前後になるよう細かくとる。
 */
const GRADIENT_STOPS = 65
/** 縮小率の下限。これでも収まらなければ後ろの項目を省く */
const MIN_FACTOR = 0.5
const FACTOR_STEP = 0.05
const ELLIPSIS = '…'

/**
 * テキスト幅の概算。描画フォントに依らず、実際より確実に大きく見積もる
 * （全角は 1em、半角は 0.75em を下限とする）。凡例の割り付けに使う。
 */
export const estimateTextWidth = (text: string, fontSize: number, fontWeight = 400): number => {
  let em = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 0x1f000) em += 1.3
    else if (code >= 0x2e80 || (code >= 0x1100 && code <= 0x11ff)) em += 1
    else if (char === 'm' || char === 'w' || char === 'M' || char === 'W' || char === '@') em += 0.95
    else em += 0.75
  }
  return em * fontSize * (fontWeight >= 600 ? 1.06 : 1)
}

const formatValue = (value: number) => (
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)
)

type Item =
  | { type: 'text'; text: string; size: number; weight: number; muted: boolean; gapAfter: number }
  | { type: 'bar'; width: number; fill: string | { gradient: string[] }; gapAfter: number }
  | { type: 'swatch'; fill: string; gapAfter: number }

/** 後ろの単位から省いてよい、ひとかたまりの要素（品詞の「色見本＋名前」など） */
type Unit = Item[]

const fontSizeFor = (size: number, factor: number) => Math.max(MIN_FONT_SIZE, Math.round(size * factor))
const swatchFor = (factor: number) => Math.max(MIN_SWATCH, Math.round(SWATCH * factor))
const barWidthFor = (width: number, factor: number) => Math.max(MIN_BAR_WIDTH, width * factor)

const itemWidth = (item: Item, factor: number) => {
  if (item.type === 'text') {
    return estimateTextWidth(item.text, fontSizeFor(item.size, factor), item.weight)
  }
  if (item.type === 'bar') return barWidthFor(item.width, factor)
  return swatchFor(factor)
}

const rowWidth = (items: Item[], factor: number) => items.reduce(
  (sum, item, index) => sum + itemWidth(item, factor) + (index < items.length - 1 ? item.gapAfter * factor : 0),
  0,
)

/** 縮小率の候補（大きい順）。 */
const FACTORS = Array.from(
  { length: Math.round((1 - MIN_FACTOR) / FACTOR_STEP) + 1 },
  (_, i) => Math.round((1 - i * FACTOR_STEP) * 100) / 100,
)

/** 先頭の文字要素を「…」で切り詰めて、最小の縮小率でも収まるようにする。収まらなければ null */
const truncateFirstText = (items: Item[], width: number): Item[] | null => {
  const first = items[0]
  if (!first || first.type !== 'text') return null
  const chars = [...first.text]
  for (let n = chars.length - 1; n >= 0; n -= 1) {
    const candidate = [{ ...first, text: chars.slice(0, n).join('') + ELLIPSIS }, ...items.slice(1)]
    if (rowWidth(candidate, MIN_FACTOR) <= width) return candidate
  }
  return null
}

/**
 * 1行ぶんの要素を左から並べる。幅が足りなければ文字・色見本・帯・間隔を縮め、
 * それでも足りなければ後ろの単位から省き、最後は先頭の文字を切り詰める。
 * 返す図形は必ず rect の幅に収まる。
 */
const layoutRow = (
  units: Unit[],
  rect: Rect,
  centerY: number,
  colors: { primary: string; muted: string },
): SceneShape[] => {
  let items: Item[] | null = null
  let factor = 1
  search:
  for (let count = units.length; count >= 1; count -= 1) {
    const candidate = units.slice(0, count).flat()
    for (const f of FACTORS) {
      if (rowWidth(candidate, f) <= rect.width) {
        items = candidate
        factor = f
        break search
      }
    }
  }
  if (!items) {
    items = truncateFirstText(units[0] ?? [], rect.width)
    factor = MIN_FACTOR
    if (!items) return []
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
        fill: item.fill,
        radius: 2,
      })
    } else {
      shapes.push({
        kind: 'rect',
        x,
        y: centerY - width / 2,
        width,
        height: width,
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

const isKnownPos = (key: string): key is PosType => (POS_OPTIONS as string[]).includes(key)

/**
 * 図に現れる品詞を POS_OPTIONS の順に並べ、既知の4品詞以外はすべて1つの「その他」にまとめて最後に置く。
 * 品詞名が自由記述でも項目数は最大5になる。
 */
const collectPosEntries = (
  layoutWords: LayoutWord[],
  colorScale: WordColorScale,
  labels: LegendLabels,
): { label: string; fill: string }[] => {
  const known = new Map<PosType, LayoutWord>()
  let firstOther: LayoutWord | null = null
  for (const word of layoutWords) {
    const key = word.pos ?? '名詞'
    if (isKnownPos(key)) {
      if (!known.has(key)) known.set(key, word)
    } else if (!firstOther) {
      firstOther = word
    }
  }
  const entries = POS_OPTIONS.filter((pos) => known.has(pos)).map((pos) => ({
    label: labels.pos[pos],
    fill: colorScale(known.get(pos)!),
  }))
  if (firstOther) entries.push({ label: labels.other, fill: colorScale(firstOther) })
  return entries
}

/**
 * 頻度の色の帯のグラデーション。位置 p（0〜1）の色は、値 min + p × (max − min) の語が取る色。
 * 語の色（createWordColorScale）と同じ式で求めるので、sizeScale が sqrt / log でも対応が崩れない。
 */
export const buildFrequencyGradient = (
  settings: Pick<WordCloudSettings, 'colorSchemeId' | 'canvasBackground' | 'sizeScale'>,
  minValue: number,
  maxValue: number,
  stops = GRADIENT_STOPS,
): string[] => {
  const ramp = createFrequencyRamp(settings)
  return Array.from({ length: stops }, (_, i) => {
    const p = i / (stops - 1)
    const value = i === stops - 1 ? maxValue : minValue + p * (maxValue - minValue)
    return ramp(scaledUnit(value, minValue, maxValue, settings.sizeScale))
  })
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

  let row1: Unit[]
  let row2: Unit[]

  if (settings.colorRule === 'frequency') {
    if (minValue === maxValue) {
      // 全語が同じ頻度。語はすべて同じ色なので、その1色と値のラベル1つで表す
      const wordColor = createFrequencyRamp(settings)(scaledUnit(maxValue, minValue, maxValue, settings.sizeScale))
      row1 = [[
        heading(labels.frequency),
        { type: 'bar', width: BAR_WIDTH, fill: wordColor, gapAfter: 6 },
        text(formatValue(maxValue)),
      ]]
    } else {
      row1 = [[
        heading(labels.frequency),
        text(formatValue(minValue), { gapAfter: 6 }),
        { type: 'bar', width: BAR_WIDTH, fill: { gradient: buildFrequencyGradient(settings, minValue, maxValue) }, gapAfter: 6 },
        text(formatValue(maxValue)),
      ]]
    }
    row2 = [[text(sizeNote)]]
  } else if (settings.colorRule === 'pos') {
    row1 = [[heading(labels.partOfSpeech)]]
    for (const entry of collectPosEntries(layoutWords, colorScale, labels)) {
      row1.push([
        { type: 'swatch', fill: entry.fill, gapAfter: 5 },
        text(entry.label, { muted: false, gapAfter: 14 }),
      ])
    }
    row2 = [
      [text(labels.frequency, { muted: false, weight: 700 })],
      [text(range, { gapAfter: 14 })],
      [text(sizeNote)],
    ]
  } else {
    row1 = [
      [heading(labels.frequency)],
      [text(range, { muted: false, gapAfter: 14 })],
      [text(sizeNote)],
    ]
    row2 = [[text(labels.colorNotMeaningful)]]
  }

  return [
    ...layoutRow(row1, rect, row1Y, colors),
    ...layoutRow(row2, rect, row2Y, colors),
  ]
}
