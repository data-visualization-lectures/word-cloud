import { describe, expect, it } from 'vitest'
import { getCanvasSize } from '../../constants/aspectRatios'
import { DEFAULT_SETTINGS } from '../../constants/settings'
import type { AspectRatio, WordCloudSettings, WordFrequency } from '../../types'
import { MIN_BUBBLE_LABEL_SIZE, computeBubbleLayout } from './bubble'
import { getCanvasFrame } from './frame'
import type { LayoutInput, LayoutWord } from './types'

const EPS = 1e-6

const makeWords = (count: number, seed = 7): WordFrequency[] => {
  // Zipf 風の頻度分布（同じ頻度の語も含む）
  const words: WordFrequency[] = []
  for (let i = 0; i < count; i += 1) {
    words.push({ text: `語${i}${'あいうえお'.slice(0, (i * seed) % 5)}`, value: Math.max(1, Math.round(240 / (i + 1))) })
  }
  return words
}

const makeInput = (
  words: WordFrequency[],
  overrides: Partial<WordCloudSettings> = {},
  aspectRatio: AspectRatio = 'landscape',
): LayoutInput => {
  const settings = { ...DEFAULT_SETTINGS, aspectRatio, ...overrides }
  const canvas = getCanvasSize(aspectRatio)
  const frame = getCanvasFrame(settings, canvas)
  return { words, settings, canvas, plot: frame.plot }
}

const expectNoOverlap = (laid: LayoutWord[], gap: number) => {
  for (let i = 0; i < laid.length; i += 1) {
    for (let j = i + 1; j < laid.length; j += 1) {
      const d = Math.hypot(laid[i].x - laid[j].x, laid[i].y - laid[j].y)
      expect(d).toBeGreaterThanOrEqual(laid[i].radius + laid[j].radius + gap - EPS)
    }
  }
}

const expectInsidePlot = (laid: LayoutWord[], input: LayoutInput) => {
  const { plot } = input
  for (const w of laid) {
    expect(w.x - w.radius).toBeGreaterThanOrEqual(plot.x - EPS)
    expect(w.y - w.radius).toBeGreaterThanOrEqual(plot.y - EPS)
    expect(w.x + w.radius).toBeLessThanOrEqual(plot.x + plot.width + EPS)
    expect(w.y + w.radius).toBeLessThanOrEqual(plot.y + plot.height + EPS)
  }
}

const expectAreaProportional = (laid: LayoutWord[]) => {
  const k = (laid[0].radius * laid[0].radius) / laid[0].value
  for (const w of laid) {
    expect((w.radius * w.radius) / w.value).toBeCloseTo(k, 6)
  }
}

const expectContract = (laid: LayoutWord[], settings: WordCloudSettings) => {
  for (const w of laid) {
    expect(w.rotate).toBe(0)
    expect(w.width).toBeCloseTo(w.radius * 2, 9)
    expect(w.height).toBeCloseTo(w.radius * 2, 9)
    if (w.showLabel) {
      expect(w.fontSize).toBeGreaterThanOrEqual(MIN_BUBBLE_LABEL_SIZE)
      expect(w.fontSize).toBeLessThanOrEqual(settings.fontSizeRange[1])
      // node では measureTextWidth が 文字数 × 0.9 × fontSize を返す
      const textWidth = w.text.length * 0.9 * w.fontSize
      expect(Math.hypot(textWidth / 2, w.fontSize / 2)).toBeLessThanOrEqual(w.radius + EPS)
    } else {
      expect(w.fontSize).toBe(0)
    }
  }
}

/** 円の外接矩形が plot の幅・高さのどちらかを使い切っているか */
const extent = (laid: LayoutWord[]) => {
  const minX = Math.min(...laid.map((w) => w.x - w.radius))
  const maxX = Math.max(...laid.map((w) => w.x + w.radius))
  const minY = Math.min(...laid.map((w) => w.y - w.radius))
  const maxY = Math.max(...laid.map((w) => w.y + w.radius))
  return { width: maxX - minX, height: maxY - minY }
}

describe('computeBubbleLayout', () => {
  it('円が重ならず、すべて plot の内側にあり、面積が頻度に比例する', () => {
    for (const aspect of ['landscape', 'square', 'portrait'] as const) {
      const input = makeInput(makeWords(120), {}, aspect)
      const { words: laid, unplaced } = computeBubbleLayout(input)
      expect(laid).toHaveLength(120)
      expect(unplaced).toHaveLength(0)
      expectNoOverlap(laid, input.settings.padding)
      expectInsidePlot(laid, input)
      expectAreaProportional(laid)
      expectContract(laid, input.settings)
    }
  })

  it('padding を円どうしの間隔に反映する', () => {
    const input = makeInput(makeWords(80), { padding: 12 })
    const { words: laid } = computeBubbleLayout(input)
    expectNoOverlap(laid, 12)
    expectInsidePlot(laid, input)
  })

  it('円の集まりが plot の縦横比に沿って広がり、領域を使い切る', () => {
    for (const aspect of ['landscape', 'square', 'portrait'] as const) {
      const input = makeInput(makeWords(120), {}, aspect)
      const { words: laid } = computeBubbleLayout(input)
      const { width, height } = extent(laid)
      const fillsWidth = width / input.plot.width
      const fillsHeight = height / input.plot.height
      // 等倍率で拡大しているので一方は必ず使い切り、もう一方も 9 割以上を使う
      expect(Math.max(fillsWidth, fillsHeight)).toBeCloseTo(1, 6)
      expect(Math.min(fillsWidth, fillsHeight)).toBeGreaterThan(0.9)
      // 円の総面積が plot の半分以上を占める（円形パッキングでは横長で 3 割程度）
      const area = laid.reduce((sum, w) => sum + Math.PI * w.radius * w.radius, 0)
      expect(area / (input.plot.width * input.plot.height)).toBeGreaterThan(0.5)
    }
  })

  it('頻度の高い円ほど中央寄りに置く', () => {
    const input = makeInput(makeWords(150))
    const { words: laid } = computeBubbleLayout(input)
    const cx = input.plot.x + input.plot.width / 2
    const cy = input.plot.y + input.plot.height / 2
    // 縦横比で正規化した中心からの距離
    const dist = (w: LayoutWord) => Math.hypot((w.x - cx) / input.plot.width, (w.y - cy) / input.plot.height)
    const top = laid.slice(0, 10).reduce((s, w) => s + dist(w), 0) / 10
    const bottom = laid.slice(-50).reduce((s, w) => s + dist(w), 0) / 50
    expect(top).toBeLessThan(bottom * 0.6)
    expect(dist(laid[0])).toBeLessThan(0.2)
  })

  it('同じシードなら同じ配置、違うシードなら違う配置になる', () => {
    const words = makeWords(100)
    const a = computeBubbleLayout(makeInput(words, { layoutSeed: 3 }))
    const b = computeBubbleLayout(makeInput(words, { layoutSeed: 3 }))
    const c = computeBubbleLayout(makeInput(words, { layoutSeed: 4 }))
    expect(b).toEqual(a)
    expect(c.words.map((w) => [w.x, w.y])).not.toEqual(a.words.map((w) => [w.x, w.y]))
  })

  it('1 語だけなら plot に内接する円を中央に置く', () => {
    const input = makeInput([{ text: '学習', value: 5 }])
    const { words: laid } = computeBubbleLayout(input)
    expect(laid).toHaveLength(1)
    const [w] = laid
    expect(w.radius).toBeCloseTo(Math.min(input.plot.width, input.plot.height) / 2, 3)
    expect(w.x).toBeCloseTo(input.plot.x + input.plot.width / 2, 6)
    expect(w.y).toBeCloseTo(input.plot.y + input.plot.height / 2, 6)
    expect(w.showLabel).toBe(true)
    expect(w.fontSize).toBe(input.settings.fontSizeRange[1])
    expectInsidePlot(laid, input)
  })

  it('全語が同じ頻度なら全円が同じ半径になり、重ならない', () => {
    const words = Array.from({ length: 60 }, (_, i) => ({ text: `語${i}`, value: 4 }))
    const input = makeInput(words)
    const { words: laid } = computeBubbleLayout(input)
    expect(laid).toHaveLength(60)
    for (const w of laid) expect(w.radius).toBeCloseTo(laid[0].radius, 9)
    expectNoOverlap(laid, input.settings.padding)
    expectInsidePlot(laid, input)
    expectContract(laid, input.settings)
  })

  it('400 語でも契約を満たし、短時間で終わる', () => {
    for (const aspect of ['landscape', 'portrait'] as const) {
      const input = makeInput(makeWords(400), {}, aspect)
      const start = performance.now()
      const { words: laid } = computeBubbleLayout(input)
      const elapsed = performance.now() - start
      expect(laid).toHaveLength(400)
      expectNoOverlap(laid, input.settings.padding)
      expectInsidePlot(laid, input)
      expectAreaProportional(laid)
      expectContract(laid, input.settings)
      // 目標は 300ms 程度。CI の揺れを見込んで余裕を持たせる
      expect(elapsed).toBeLessThan(1000)
    }
  })

  it('小さすぎてラベルが入らない円はラベルなしにする', () => {
    const { words: laid } = computeBubbleLayout(makeInput(makeWords(400)))
    expect(laid.some((w) => !w.showLabel)).toBe(true)
    expect(laid[0].showLabel).toBe(true)
  })

  it('語がない・頻度が 0 以下の語は配置しない', () => {
    expect(computeBubbleLayout(makeInput([]))).toEqual({ words: [], unplaced: [] })
    const result = computeBubbleLayout(makeInput([{ text: 'a', value: 3 }, { text: 'b', value: 0 }]))
    expect(result.words.map((w) => w.text)).toEqual(['a'])
    expect(result.unplaced.map((w) => w.text)).toEqual(['b'])
  })
})
