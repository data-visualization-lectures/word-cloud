import { getCanvasSize } from '../../constants/aspectRatios'
import { CANVAS_BACKGROUND_COLORS } from '../../constants/colors'
import { getFontOption } from '../../constants/fonts'
import type { ViewMode, WordCloudSettings, WordFrequency } from '../../types'
import { createWordColorScale, getCanvasTextColors, labelColorOn } from '../color'
import { getCanvasFrame, type FrameText } from '../layout/frame'
import type { LayoutWord } from '../layout/types'
import { getValueExtent } from '../scales'
import { buildLegend, type LegendLabels } from './legend'
import type { Scene, SceneText, SceneWord } from './types'

export type { LegendLabels } from './legend'

export interface SceneInput {
  /** 配置済みの語 */
  layoutWords: LayoutWord[]
  /** 配置できなかった語も含む全語（頻度の最小・最大の算出に使う） */
  words: WordFrequency[]
  settings: WordCloudSettings
  viewMode: ViewMode
  legendLabels: LegendLabels
}

const toSceneText = (text: FrameText, fill: string): SceneText => ({
  text: text.text,
  x: text.x,
  y: text.y,
  fontSize: text.fontSize,
  fontWeight: text.fontWeight,
  fill,
  anchor: text.anchor,
  baseline: 'alphabetic',
})

/** 図に描く内容を、色・座標まで確定させた Scene にまとめる（純粋関数） */
export const buildScene = ({ layoutWords, words, settings, viewMode, legendLabels }: SceneInput): Scene => {
  const size = getCanvasSize(settings.aspectRatio)
  const frame = getCanvasFrame(settings, size)
  const textColors = getCanvasTextColors(settings.canvasBackground)
  const [minValue, maxValue] = getValueExtent(words.length ? words : layoutWords)
  const colorScale = createWordColorScale(settings, words.length ? words : layoutWords, minValue, maxValue)
  const isBubble = viewMode === 'bubble'

  const sceneWords: SceneWord[] = layoutWords.map((word) => {
    const color = colorScale(word)
    const hasLabel = word.showLabel && word.fontSize > 0
    return {
      key: word.text,
      data: word,
      x: word.x,
      y: word.y,
      rotate: word.rotate,
      circle: isBubble && word.radius > 0 ? { r: word.radius, fill: color } : null,
      label: hasLabel
        ? {
          text: word.text,
          fontSize: word.fontSize,
          fontWeight: word.fontWeight,
          fill: isBubble ? labelColorOn(color) : color,
        }
        : null,
      box: { width: word.width, height: word.height },
    }
  })

  const legend = frame.legend
    ? buildLegend({
      rect: frame.legend,
      settings,
      viewMode,
      layoutWords,
      colorScale,
      minValue,
      maxValue,
      labels: legendLabels,
    })
    : []

  return {
    width: size.width,
    height: size.height,
    background: CANVAS_BACKGROUND_COLORS[settings.canvasBackground],
    fontFamily: getFontOption(settings.fontFamilyId).cssStack,
    title: frame.title ? toSceneText(frame.title, textColors.primary) : null,
    source: frame.source ? toSceneText(frame.source, textColors.muted) : null,
    words: sceneWords,
    legend,
  }
}
