import type { CanvasSize } from '../../constants/aspectRatios'
import type { WordCloudSettings } from '../../types'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface FrameText {
  text: string
  /** 左揃えなら左端、右揃えなら右端 */
  x: number
  /** ベースライン（alphabetic） */
  y: number
  fontSize: number
  fontWeight: number
  anchor: 'start' | 'end'
}

/**
 * キャンバス内の割り付け。レイアウト計算・画面描画・書き出しが同じ値を使う。
 * 単位は論理キャンバスの px。
 */
export interface CanvasFrame extends CanvasSize {
  title: FrameText | null
  source: FrameText | null
  /** 凡例を描く領域（左下）。凡例を出さないときは null */
  legend: Rect | null
  /** 語・バブルを配置する領域 */
  plot: Rect
}

const MARGIN = 24
const TITLE_FONT_SIZE = 26
const SOURCE_FONT_SIZE = 15
const FOOTER_HEIGHT = 48
const FOOTER_GAP = 12

export const getCanvasFrame = (
  settings: Pick<WordCloudSettings, 'chartTitle' | 'chartSource' | 'showLegend'>,
  size: CanvasSize,
): CanvasFrame => {
  const { width, height } = size
  const titleText = settings.chartTitle.trim()
  const sourceText = settings.chartSource.trim()
  const hasFooter = Boolean(sourceText) || settings.showLegend

  const title: FrameText | null = titleText
    ? { text: titleText, x: MARGIN, y: MARGIN + TITLE_FONT_SIZE, fontSize: TITLE_FONT_SIZE, fontWeight: 700, anchor: 'start' }
    : null
  const source: FrameText | null = sourceText
    ? { text: sourceText, x: width - MARGIN, y: height - MARGIN, fontSize: SOURCE_FONT_SIZE, fontWeight: 500, anchor: 'end' }
    : null
  const legend: Rect | null = settings.showLegend
    ? {
      x: MARGIN,
      y: height - MARGIN - FOOTER_HEIGHT,
      width: Math.round((width - MARGIN * 2) * (sourceText ? 0.6 : 1)),
      height: FOOTER_HEIGHT,
    }
    : null

  const plotTop = title ? title.y + FOOTER_GAP + 4 : MARGIN
  const plotBottom = hasFooter ? height - MARGIN - FOOTER_HEIGHT - FOOTER_GAP : height - MARGIN

  return {
    width,
    height,
    title,
    source,
    legend,
    plot: {
      x: MARGIN,
      y: plotTop,
      width: Math.max(width - MARGIN * 2, 1),
      height: Math.max(plotBottom - plotTop, 1),
    },
  }
}
