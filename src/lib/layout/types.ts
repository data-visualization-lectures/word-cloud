import type { CanvasSize } from '../../constants/aspectRatios'
import type { WordCloudSettings, WordFrequency } from '../../types'
import type { Rect } from './frame'

/**
 * レイアウト計算の結果。位置と大きさだけを持ち、色は描画側で決める。
 * 座標は論理キャンバスの左上を原点とし、(x, y) は語・円の中心。
 */
export interface LayoutWord extends WordFrequency {
  x: number
  y: number
  /** 度。時計回りが正。描画側は (x, y) を中心にこの角度だけ回す */
  rotate: number
  /** ラベルの文字サイズ。showLabel が false のときは 0 */
  fontSize: number
  fontWeight: number
  /** バブルの半径。クラウドでは 0 */
  radius: number
  /**
   * 回転前の外接矩形（中心は (x, y)）。
   * クラウドでは描画フォントで実測したテキスト幅 × fontSize。バブルでは直径 × 直径。
   */
  width: number
  height: number
  /** バブルで円に収まらない語は false */
  showLabel: boolean
}

export interface LayoutInput {
  /** 頻度の降順に並んだ語 */
  words: WordFrequency[]
  settings: WordCloudSettings
  canvas: CanvasSize
  /** 語・円を置いてよい領域（getCanvasFrame の plot） */
  plot: Rect
}

export interface LayoutResult {
  words: LayoutWord[]
  /** 領域に収まらず配置できなかった語 */
  unplaced: WordFrequency[]
}
