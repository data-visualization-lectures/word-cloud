import { getCanvasSize } from '../../constants/aspectRatios'
import { DEFAULT_SETTINGS } from '../../constants/settings'
import { translate } from '../../i18n/translate'
import type { Locale } from '../../i18n/translations'
import type { ViewMode, WordCloudSettings, WordFrequency } from '../../types'
import { getCanvasFrame, type Rect } from '../layout/frame'
import type { LayoutWord } from '../layout/types'
import { buildScene } from './buildScene'
import { createLegendLabels, type LegendLabels } from './legend'
import type { Scene, SceneShape } from './types'

/** 実際の翻訳から作った凡例のラベル */
export const labelsFor = (locale: Locale): LegendLabels => (
  createLegendLabels((key) => translate(locale, key))
)

export const settingsWith = (overrides: Partial<WordCloudSettings>): WordCloudSettings => ({
  ...DEFAULT_SETTINGS,
  ...overrides,
})

/** 語を適当に並べた LayoutWord にする（凡例の検査には位置は関係しない） */
export const toLayoutWords = (words: WordFrequency[], viewMode: ViewMode): LayoutWord[] => words.map((word, index) => ({
  ...word,
  x: 200 + index * 20,
  y: 300,
  rotate: 0,
  fontSize: 20,
  fontWeight: 700,
  radius: viewMode === 'bubble' ? 40 : 0,
  width: 100,
  height: 40,
  showLabel: true,
}))

export const sceneFor = (
  words: WordFrequency[],
  overrides: Partial<WordCloudSettings>,
  viewMode: ViewMode = 'cloud',
  legendLabels: LegendLabels = labelsFor('ja'),
): { scene: Scene; frame: ReturnType<typeof getCanvasFrame>; settings: WordCloudSettings } => {
  const settings = settingsWith(overrides)
  const scene = buildScene({ layoutWords: toLayoutWords(words, viewMode), words, settings, viewMode, legendLabels })
  const frame = getCanvasFrame(settings, getCanvasSize(settings.aspectRatio))
  return { scene, frame, settings }
}

/**
 * 実装の estimateTextWidth とは独立した、テキスト幅の上限の見積もり。
 * 全角（CJK・かな・ハングル・全角形・絵文字など）は 1em、半角は 0.75em として合計する。
 * 実際のフォントの幅より確実に大きい。
 */
export const upperBoundTextWidth = (text: string, fontSize: number): number => {
  let em = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    em += code >= 0x2e80 || (code >= 0x1100 && code <= 0x11ff) || (code >= 0xff00 && code <= 0xffef) ? 1 : 0.75
  }
  return em * fontSize
}

export const shapeBounds = (shape: SceneShape): Rect => {
  if (shape.kind === 'rect') return { x: shape.x, y: shape.y, width: shape.width, height: shape.height }
  if (shape.kind === 'circle') return { x: shape.cx - shape.r, y: shape.cy - shape.r, width: shape.r * 2, height: shape.r * 2 }
  const width = upperBoundTextWidth(shape.text, shape.fontSize)
  const left = shape.anchor === 'start' ? shape.x : shape.anchor === 'end' ? shape.x - width : shape.x - width / 2
  const top = shape.baseline === 'middle' ? shape.y - shape.fontSize / 2 : shape.y - shape.fontSize
  return { x: left, y: top, width, height: shape.fontSize }
}

export const textShapes = (scene: Scene) => scene.legend
  .filter((shape): shape is Extract<SceneShape, { kind: 'text' }> => shape.kind === 'text')

export const legendTexts = (scene: Scene) => textShapes(scene).map((shape) => shape.text)

export const isInside = (shapes: SceneShape[], rect: Rect): boolean => shapes.every((shape) => {
  const b = shapeBounds(shape)
  return b.x >= rect.x - 0.5
    && b.y >= rect.y - 0.5
    && b.x + b.width <= rect.x + rect.width + 0.5
    && b.y + b.height <= rect.y + rect.height + 0.5
})
