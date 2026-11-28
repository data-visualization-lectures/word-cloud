import { getFontOption } from '../constants/fonts'
import type { WordCloudSettings, WordFrequency } from '../types'

export const TEXT_HEIGHT_RATIO = 0.75

/** シード付き擬似乱数（同じシードなら同じ配置を再現するため） */
export const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const getValueExtent = (words: WordFrequency[]): [number, number] => {
  if (!words.length) return [0, 1]
  let min = Infinity
  let max = -Infinity
  for (const word of words) {
    if (word.value < min) min = word.value
    if (word.value > max) max = word.value
  }
  return [min, max]
}

const transformValue = (value: number, scale: WordCloudSettings['sizeScale']) => {
  if (scale === 'log') return Math.log1p(Math.max(0, value))
  if (scale === 'sqrt') return Math.sqrt(Math.max(0, value))
  return value
}

/** 頻度を最小〜最大の範囲で 0〜1 に正規化する（全語が同じ頻度なら 1）。色とウェイトに使う */
export const scaledUnit = (
  value: number,
  minValue: number,
  maxValue: number,
  scale: WordCloudSettings['sizeScale'],
) => {
  const tMin = transformValue(minValue, scale)
  const tMax = transformValue(maxValue, scale)
  const span = tMax - tMin
  if (span <= 0) return 1
  return (transformValue(value, scale) - tMin) / span
}

export const fontSizeForValue = (
  value: number,
  minValue: number,
  maxValue: number,
  settings: WordCloudSettings,
) => {
  const [minSize, maxSize] = settings.fontSizeRange
  if (settings.sizeBaseline === 'zero') {
    // 頻度0をサイズ0とみなす。最小サイズは可読性のための下限としてだけ使う
    const tMax = transformValue(maxValue, settings.sizeScale)
    const unit = tMax > 0 ? transformValue(value, settings.sizeScale) / tMax : 1
    return Math.max(minSize, unit * maxSize)
  }
  const unit = scaledUnit(value, minValue, maxValue, settings.sizeScale)
  return minSize + unit * (maxSize - minSize)
}

export const fontWeightForValue = (
  value: number,
  minValue: number,
  maxValue: number,
  settings: WordCloudSettings,
) => {
  if (!settings.weightByFrequency) return settings.fontWeight
  const unit = scaledUnit(value, minValue, maxValue, settings.sizeScale)
  const minWeight = Math.min(500, settings.fontWeight)
  const weight = minWeight + unit * (settings.fontWeight - minWeight)
  return Math.round(weight / 100) * 100
}

let measureContext: CanvasRenderingContext2D | null = null

export const measureTextWidth = (
  text: string,
  fontSize: number,
  settings: WordCloudSettings,
  fontWeight = settings.fontWeight,
) => {
  if (typeof document === 'undefined') return text.length * fontSize * 0.9
  if (!measureContext) {
    measureContext = document.createElement('canvas').getContext('2d')
  }
  if (!measureContext) return text.length * fontSize * 0.9
  const font = getFontOption(settings.fontFamilyId)
  measureContext.font = `${fontWeight} ${fontSize}px ${font.cssStack}`
  return measureContext.measureText(text).width
}
