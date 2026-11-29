import type { LayoutWord } from '../layout/types'

/**
 * シーン: 1枚の図に描くものすべてを、色・座標まで確定させたデータ。
 * 画面の SVG、書き出し SVG、PNG（Canvas）はすべて同じシーンから描く。
 * 座標は論理キャンバスの px。
 */
export interface Scene {
  width: number
  height: number
  /** 背景色。透明なら null */
  background: string | null
  /** CSS の font-family。シーン内の全テキストに使う */
  fontFamily: string
  title: SceneText | null
  source: SceneText | null
  words: SceneWord[]
  /** 凡例を構成する図形。凡例を出さないときは空 */
  legend: SceneShape[]
}

export interface SceneText {
  text: string
  x: number
  y: number
  fontSize: number
  fontWeight: number
  fill: string
  anchor: 'start' | 'middle' | 'end'
  /** y が指す位置。alphabetic: ベースライン / middle: 文字の高さの中央 */
  baseline: 'alphabetic' | 'middle'
}

export interface SceneRect {
  x: number
  y: number
  width: number
  height: number
  /** 単色、または左から右へ等間隔に並ぶグラデーションの色 */
  fill: string | { gradient: string[] }
  /** 角丸の半径 */
  radius?: number
}

export interface SceneCircle {
  cx: number
  cy: number
  r: number
  fill: string
}

export type SceneShape =
  | ({ kind: 'text' } & SceneText)
  | ({ kind: 'rect' } & SceneRect)
  | ({ kind: 'circle' } & SceneCircle)

/** 1語ぶんの描画内容。(x, y) を中心に rotate 度（時計回り）回して描く */
export interface SceneWord {
  /** 語のテキスト。要素のキーに使う */
  key: string
  /** ツールチップなどに使う元データ */
  data: LayoutWord
  x: number
  y: number
  rotate: number
  /** バブルの円。クラウドでは null */
  circle: { r: number; fill: string } | null
  /** ラベル。(x, y) を中心に置く。出さないときは null */
  label: { text: string; fontSize: number; fontWeight: number; fill: string } | null
  /** 回転前の外接矩形の大きさ（デバッグ表示用） */
  box: { width: number; height: number }
}
