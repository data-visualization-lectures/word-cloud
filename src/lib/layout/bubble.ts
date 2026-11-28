import { hierarchy, pack } from 'd3-hierarchy'
import type { WordFrequency } from '../../types'
import {
  TEXT_HEIGHT_RATIO,
  fontWeightForValue,
  getValueExtent,
  measureTextWidth,
  mulberry32,
} from '../scales'
import type { LayoutInput, LayoutResult } from './types'

export const computeBubbleLayout = ({ words, settings, plot }: LayoutInput): LayoutResult => {
  const [minValue, maxValue] = getValueExtent(words)
  const innerWidth = plot.width
  const innerHeight = plot.height
  const rng = mulberry32(settings.layoutSeed || 1)
  const ordered = [...words].sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value
    return rng() - 0.5
  })

  const root = hierarchy<{ children?: WordFrequency[]; text?: string; value?: number; pos?: string }>({
    children: ordered,
  }).sum((node) => node.value ?? 0)

  const packed = pack<typeof root.data>()
    .size([innerWidth, innerHeight])
    .padding(Math.max(1, settings.padding))(root)

  const laidOut = packed.leaves().flatMap((node) => {
    const text = node.data.text
    const value = node.data.value
    if (!text || value == null) return []
    const word: WordFrequency = { text, value, pos: node.data.pos }
    const fontWeight = fontWeightForValue(word.value, minValue, maxValue, settings)
    const maxWidth = node.r * 2 * 0.86
    let fontSize = Math.min(node.r * 0.42, settings.fontSizeRange[1])
    let textWidth = measureTextWidth(word.text, fontSize, settings, fontWeight)
    while (fontSize > 8 && (textWidth > maxWidth || fontSize * TEXT_HEIGHT_RATIO > node.r * 1.15)) {
      fontSize -= 1
      textWidth = measureTextWidth(word.text, fontSize, settings, fontWeight)
    }
    const showLabel = textWidth <= maxWidth && fontSize >= 8
    return [{
      text: word.text,
      value: word.value,
      pos: word.pos,
      fontSize: showLabel ? fontSize : 0,
      fontWeight,
      radius: node.r,
      x: node.x + plot.x,
      y: node.y + plot.y,
      rotate: 0,
      width: node.r * 2,
      height: node.r * 2,
      showLabel,
    }]
  })

  return { words: laidOut, unplaced: [] }
}
