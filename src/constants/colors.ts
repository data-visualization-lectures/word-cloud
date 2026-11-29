import type { TranslationKey } from '../i18n'
import type { CanvasBackground, PosType } from '../types'

/**
 * 配色テーマ。
 *
 * 色はすべて、対応する背景（白 / 濃色 #0f172a）に対して WCAG のコントラスト比 3:1 以上になるよう選んでいる。
 * 透明背景は白背景と同じ色を使う（資料に貼る前提で明るい面に載ることが多いため）。
 * 値を変えたら color.test.ts が全組み合わせを検査する。
 */
export interface ColorScheme {
  id: string
  labelKey: TranslationKey
  /** `scheme` ルール用の色（白・透明背景用）。4 色以上 */
  colors: string[]
  /** `scheme` ルール用の色（濃色背景用）。4 色以上 */
  colorsOnDark: string[]
  /** 頻度の連続配色の範囲 [最小頻度, 最大頻度]（白・透明背景用）。背景とのコントラストは高頻度ほど大きい */
  sequential: [string, string]
  /** 頻度の連続配色の範囲 [最小頻度, 最大頻度]（濃色背景用） */
  sequentialOnDark: [string, string]
}

export const COLOR_SCHEMES: ColorScheme[] = [
  {
    id: 'vivid',
    labelKey: 'color.vivid',
    colors: ['#e0434a', '#df6a10', '#b8860b', '#4f9d1c', '#1982c4', '#6a4c93'],
    colorsOnDark: ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#4aa3df', '#a98bd6'],
    sequential: ['#ec5e5c', '#7f1d1d'],
    sequentialOnDark: ['#d94846', '#ffe4e4'],
  },
  {
    id: 'sunset',
    labelKey: 'color.sunset',
    colors: ['#182844', '#355070', '#6d597a', '#b04e65', '#d4524f', '#b87333'],
    colorsOnDark: ['#7b9bd1', '#a78bb8', '#c38aa0', '#e56b6f', '#eaac8b', '#f6d5b8'],
    sequential: ['#b273a8', '#182844'],
    sequentialOnDark: ['#8573cf', '#ffe3d3'],
  },
  {
    id: 'forest',
    labelKey: 'color.forest',
    colors: ['#0f4c5c', '#2c7a7b', '#2f9461', '#5b8a1e', '#8a7d00', '#3d6b4f'],
    colorsOnDark: ['#52b788', '#74c69d', '#b7e4c7', '#d9ed92', '#ffef9f', '#4fb3bf'],
    sequential: ['#2a9d6a', '#0b3d4a'],
    sequentialOnDark: ['#2f8f68', '#e4fbd8'],
  },
  {
    id: 'mono',
    labelKey: 'color.mono',
    colors: ['#111827', '#1f2937', '#4b5563', '#6b7280', '#7a7f87'],
    colorsOnDark: ['#f8fafc', '#e2e8f0', '#cbd5e1', '#94a3b8', '#7c8aa0'],
    sequential: ['#909090', '#0a0a0a'],
    sequentialOnDark: ['#808080', '#ffffff'],
  },
]

export const DEFAULT_COLOR_SCHEME_ID = 'vivid'

export const CANVAS_BACKGROUND_COLORS: Record<CanvasBackground, string | null> = {
  white: '#ffffff',
  dark: '#0f172a',
  transparent: null,
}

/** 品詞色（Okabe-Ito の配色から。配色テーマとは独立。白・透明背景用: 青 / 朱 / 青緑 / 赤紫） */
export const POS_COLORS: Record<PosType, string> = {
  名詞: '#0072b2',
  動詞: '#d55e00',
  形容詞: '#009e73',
  副詞: '#cc79a7',
}

/** 品詞色（濃色背景用の明るい組: 空色 / 橙 / 青緑 / 黄） */
export const POS_COLORS_ON_DARK: Record<PosType, string> = {
  名詞: '#56b4e9',
  動詞: '#e69f00',
  形容詞: '#009e73',
  副詞: '#f0e442',
}

export const getColorScheme = (schemeId: string): ColorScheme => {
  return COLOR_SCHEMES.find(({ id }) => id === schemeId) ?? COLOR_SCHEMES[0]
}

export const getSequentialRange = (
  schemeId: string,
  background: CanvasBackground,
): [string, string] => {
  const scheme = getColorScheme(schemeId)
  return background === 'dark' ? scheme.sequentialOnDark : scheme.sequential
}

export const getSchemeColors = (schemeId: string, background: CanvasBackground): string[] => {
  const scheme = getColorScheme(schemeId)
  return background === 'dark' ? scheme.colorsOnDark : scheme.colors
}
