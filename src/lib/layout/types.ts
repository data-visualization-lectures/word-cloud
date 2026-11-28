import type { WordFrequency } from '../../types'

/**
 * レイアウト計算の結果。位置と大きさだけを持ち、色は描画側で決める。
 * 座標はキャンバス（幅×高さ）の左上を原点とし、(x, y) は語・円の中心。
 */
export interface LayoutWord extends WordFrequency {
  x: number
  y: number
  /** 度。時計回りが正 */
  rotate: number
  fontSize: number
  fontWeight: number
  /** バブルの半径。クラウドでは 0 */
  radius: number
  /** 回転前の語の外接矩形 */
  width: number
  height: number
  /** バブルで円に収まらない語は false */
  showLabel: boolean
}
