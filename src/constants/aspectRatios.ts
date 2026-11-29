import type { TranslationKey } from '../i18n'
import type { AspectRatio } from '../types'

export interface CanvasSize {
  width: number
  height: number
}

/**
 * 縦横比ごとの論理キャンバスサイズ。
 * 配置はこの固定サイズで計算し、画面では viewBox で拡縮する。
 * 画面幅によらず同じ配置・同じ書き出し結果になる。
 */
export const ASPECT_RATIOS: { id: AspectRatio; labelKey: TranslationKey; size: CanvasSize }[] = [
  { id: 'square', labelKey: 'aspect.square', size: { width: 1080, height: 1080 } },
  { id: 'portrait', labelKey: 'aspect.portrait', size: { width: 960, height: 1280 } },
  { id: 'landscape', labelKey: 'aspect.landscape', size: { width: 1280, height: 720 } },
]

const DEFAULT_CANVAS_SIZE: CanvasSize = { width: 1280, height: 720 }

export const getCanvasSize = (aspectRatio: AspectRatio): CanvasSize => {
  return ASPECT_RATIOS.find(({ id }) => id === aspectRatio)?.size ?? DEFAULT_CANVAS_SIZE
}
