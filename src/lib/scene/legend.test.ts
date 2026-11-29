import { describe, expect, it } from 'vitest'
import type { Locale } from '../../i18n/translations'
import type { AspectRatio, ColorRule, SizeScale, ViewMode, WordFrequency } from '../../types'
import { createFrequencyRamp, createWordColorScale } from '../color'
import type { Rect } from '../layout/frame'
import { scaledUnit } from '../scales'
import { buildLegend } from './legend'
import type { SceneShape } from './types'
import {
  isInside,
  labelsFor,
  legendTexts,
  sceneFor,
  settingsWith,
  textShapes,
  toLayoutWords,
} from './testKit'

type RectShape = Extract<SceneShape, { kind: 'rect' }>

const COLOR_RULES: ColorRule[] = ['frequency', 'pos', 'scheme']
const VIEW_MODES: ViewMode[] = ['cloud', 'bubble']
const ASPECTS: AspectRatio[] = ['landscape', 'square', 'portrait']
const LOCALES: Locale[] = ['ja', 'en']
const SIZE_SCALES: SizeScale[] = ['linear', 'sqrt', 'log']

/** 頻度表（CSV）入力のように、品詞に任意の文字列が入った語 */
const FREE_POS = [
  '名詞', '動詞', '形容詞', '副詞',
  '助詞', '固有名詞（人名）', 'proper noun', 'Adjective phrase', 'ＷＷＷ全角品詞', 'とても長い品詞の名前をそのまま入れた場合の項目',
  '', 'constructor', '🙂',
]
const FREE_POS_WORDS: WordFrequency[] = FREE_POS.map((pos, index) => ({
  text: `語${index}`,
  value: 1000 - index * 70,
  pos: pos as WordFrequency['pos'],
}))

const SOURCE = '出典: 講義アンケート 2026 / Survey of 1,234 respondents'

const freeFormWords = (count: number): WordFrequency[] => FREE_POS_WORDS.slice(0, count)

const legendRects = (shapes: SceneShape[]) => shapes.filter((shape): shape is RectShape => shape.kind === 'rect')
const swatchesOf = (shapes: SceneShape[]) => legendRects(shapes).filter((shape) => typeof shape.fill === 'string')
const barOf = (shapes: SceneShape[]) => legendRects(shapes).filter((shape) => typeof shape.fill !== 'string')

describe('凡例: 矩形内に収まる', () => {
  for (const colorRule of COLOR_RULES) {
    for (const viewMode of VIEW_MODES) {
      for (const aspectRatio of ASPECTS) {
        for (const locale of LOCALES) {
          for (const chartSource of ['', SOURCE]) {
            for (const count of [4, 8, FREE_POS_WORDS.length]) {
              it(`${colorRule} / ${viewMode} / ${aspectRatio} / ${locale} / 出典${chartSource ? 'あり' : 'なし'} / 品詞${count}語`, () => {
                const { scene, frame } = sceneFor(
                  freeFormWords(count),
                  { colorRule, aspectRatio, chartSource, chartTitle: 'タイトル' },
                  viewMode,
                  labelsFor(locale),
                )
                expect(frame.legend).not.toBeNull()
                expect(scene.legend.length).toBeGreaterThan(0)
                expect(isInside(scene.legend, frame.legend!)).toBe(true)
                for (const shape of textShapes(scene)) {
                  expect(shape.fontSize).toBeGreaterThanOrEqual(11)
                  expect(shape.fontSize).toBeLessThanOrEqual(15)
                }
              })
            }
          }
        }
      }
    }
  }

  it('縦長・出典あり・品詞8種類の自由記述（レビューで溢れた入力）でも収まり、「その他」を含む', () => {
    const { scene, frame } = sceneFor(
      freeFormWords(8),
      { colorRule: 'pos', aspectRatio: 'portrait', chartSource: SOURCE },
      'cloud',
      labelsFor('ja'),
    )
    expect(isInside(scene.legend, frame.legend!)).toBe(true)
    expect(legendTexts(scene)).toContain('その他')
  })

  it('矩形が狭い・極端に狭くても、図形は矩形をはみ出さない（後ろの項目を省く）', () => {
    const words = freeFormWords(8)
    const settings = settingsWith({ colorRule: 'pos' })
    const labels = labelsFor('en')
    const layoutWords = toLayoutWords(words, 'cloud')
    const colorScale = createWordColorScale(settings, words, 1, 1000)
    let previousCount = Infinity
    for (const width of [600, 400, 300, 220, 160, 100, 60, 30, 10]) {
      const rect: Rect = { x: 24, y: 600, width, height: 48 }
      const shapes = buildLegend({
        rect, settings, viewMode: 'cloud', layoutWords, colorScale, minValue: 1, maxValue: 1000, labels,
      })
      expect(isInside(shapes, rect)).toBe(true)
      // 狭くなるほど、品詞の項目（色見本）は減る一方で、先頭の見出しは残る
      const swatches = swatchesOf(shapes).length
      expect(swatches).toBeLessThanOrEqual(previousCount)
      previousCount = swatches
    }
  })

  it('ラベルが極端に長くても（翻訳が長い場合など）矩形内に収まる', () => {
    const labels = {
      ...labelsFor('ja'),
      frequency: '出現回数'.repeat(30),
      partOfSpeech: 'Part of speech '.repeat(20),
      sizeCloud: 'x'.repeat(300),
      colorNotMeaningful: '色'.repeat(200),
    }
    for (const colorRule of COLOR_RULES) {
      for (const aspectRatio of ASPECTS) {
        const { scene, frame } = sceneFor(freeFormWords(8), { colorRule, aspectRatio, chartSource: SOURCE }, 'cloud', labels)
        expect(isInside(scene.legend, frame.legend!)).toBe(true)
      }
    }
  })
})

describe('凡例: 品詞', () => {
  it('既知の4品詞以外は、図に現れていれば1つの「その他」にまとまる（最後に置く）', () => {
    const { scene } = sceneFor(freeFormWords(FREE_POS_WORDS.length), { colorRule: 'pos' }, 'cloud', labelsFor('ja'))
    const texts = legendTexts(scene)
    expect(texts.filter((text) => text === 'その他')).toHaveLength(1)
    for (const free of ['助詞', '固有名詞（人名）', 'proper noun', 'constructor', '🙂']) {
      expect(texts).not.toContain(free)
    }
    // 色見本は 名詞・動詞・形容詞・副詞・その他 の5つ
    expect(swatchesOf(scene.legend)).toHaveLength(5)
    // 「その他」は品詞の並びの最後（2行目の出現回数の見出しより前）
    const names = texts.slice(0, texts.indexOf('出現回数'))
    expect(names).toEqual(['品詞', '名詞', '動詞', '形容詞', '副詞', 'その他'])
  })

  it('「その他」の色見本は、未知の品詞の語の色と同じ', () => {
    const words: WordFrequency[] = [
      { text: 'a', value: 5, pos: '名詞' },
      { text: 'b', value: 4, pos: '助詞' },
      { text: 'c', value: 3, pos: '記号' },
    ]
    const { scene, settings } = sceneFor(words, { colorRule: 'pos' })
    const colorScale = createWordColorScale(settings, words, 3, 5)
    const swatches = swatchesOf(scene.legend)
    expect(swatches).toHaveLength(2)
    expect((swatches[1].fill as string)).toBe(colorScale(words[1]))
    expect(colorScale(words[1])).toBe(colorScale(words[2]))
  })

  it('既知の品詞だけなら「その他」は出ない。英語でも "Other"', () => {
    const known = sceneFor(freeFormWords(4), { colorRule: 'pos' })
    expect(legendTexts(known.scene)).not.toContain('その他')
    expect(swatchesOf(known.scene.legend)).toHaveLength(4)
    const en = sceneFor(freeFormWords(6), { colorRule: 'pos' }, 'cloud', labelsFor('en'))
    expect(legendTexts(en.scene)).toContain('Other')
    expect(swatchesOf(en.scene.legend)).toHaveLength(5)
  })

  it('品詞が未指定の語は名詞として数える', () => {
    const words: WordFrequency[] = [{ text: 'a', value: 2 }, { text: 'b', value: 1, pos: '動詞' }]
    const { scene } = sceneFor(words, { colorRule: 'pos' })
    const texts = legendTexts(scene)
    expect(texts).toContain('名詞')
    expect(texts).not.toContain('その他')
  })
})

describe('凡例: 頻度の色の帯', () => {
  const MIN = 10
  const MAX = 110
  const WORDS: WordFrequency[] = [MIN, 35, 60, 85, MAX].map((value, index) => ({ text: `w${index}`, value, pos: '名詞' }))

  for (const sizeScale of SIZE_SCALES) {
    for (const canvasBackground of ['white', 'dark'] as const) {
      it(`帯の位置 p の色は、値 min + p × (max − min) の語の色（${sizeScale} / ${canvasBackground}）`, () => {
        const { scene, settings } = sceneFor(WORDS, { colorRule: 'frequency', sizeScale, canvasBackground })
        const bars = barOf(scene.legend)
        expect(bars).toHaveLength(1)
        const { gradient } = bars[0].fill as { gradient: string[] }
        expect(gradient.length).toBeGreaterThanOrEqual(33)

        const ramp = createFrequencyRamp(settings)
        gradient.forEach((color, index) => {
          const p = index / (gradient.length - 1)
          const value = MIN + p * (MAX - MIN)
          expect(color).toBe(ramp(scaledUnit(value, MIN, MAX, sizeScale)))
        })

        // 実際の語の色との突き合わせ（p = 0, 0.25, 0.5, 0.75, 1 は値 10, 35, 60, 85, 110 の語）
        const wordColors = scene.words.map((word) => word.label!.fill)
        ;[0, 0.25, 0.5, 0.75, 1].forEach((p, i) => {
          expect(gradient[Math.round(p * (gradient.length - 1))]).toBe(wordColors[i])
        })
      })
    }
  }

  it('sizeScale が違えば、帯の途中の色も違う（均等な配色ではない）', () => {
    const middle = (sizeScale: SizeScale) => {
      const { scene } = sceneFor(WORDS, { colorRule: 'frequency', sizeScale })
      const { gradient } = barOf(scene.legend)[0].fill as { gradient: string[] }
      return gradient[Math.floor(gradient.length / 2)]
    }
    expect(new Set([middle('linear'), middle('sqrt'), middle('log')]).size).toBe(3)
  })

  it('最小値のラベルは帯の左、最大値のラベルは帯の右', () => {
    const { scene } = sceneFor(WORDS, { colorRule: 'frequency' })
    const bar = barOf(scene.legend)[0]
    const min = textShapes(scene).find((shape) => shape.text === '10')!
    const max = textShapes(scene).find((shape) => shape.text === '110')!
    expect(min.x).toBeLessThan(bar.x)
    expect(max.x).toBeGreaterThan(bar.x + bar.width)
  })

  it('語の幅が広いログの極端な範囲でも、なめらかに並ぶ（隣り合う段の差が小さい）', () => {
    const words: WordFrequency[] = [{ text: 'a', value: 1, pos: '名詞' }, { text: 'b', value: 1_000_000, pos: '名詞' }]
    const { scene } = sceneFor(words, { colorRule: 'frequency', sizeScale: 'log' })
    const { gradient } = barOf(scene.legend)[0].fill as { gradient: string[] }
    expect(gradient.length).toBeGreaterThanOrEqual(33)
    expect(new Set(gradient).size).toBeGreaterThan(20)
  })
})

describe('凡例: 全語が同じ頻度', () => {
  const SAME: WordFrequency[] = [
    { text: 'a', value: 5, pos: '名詞' },
    { text: 'b', value: 5, pos: '名詞' },
    { text: 'c', value: 5, pos: '名詞' },
  ]

  for (const sizeScale of SIZE_SCALES) {
    it(`帯は語の色1色で、値のラベルは1つだけ（${sizeScale}）`, () => {
      const { scene, settings } = sceneFor(SAME, { colorRule: 'frequency', sizeScale })
      const rects = legendRects(scene.legend)
      expect(rects).toHaveLength(1)
      expect(typeof rects[0].fill).toBe('string')
      const wordColor = createWordColorScale(settings, SAME, 5, 5)(SAME[0])
      expect(rects[0].fill).toBe(wordColor)
      expect(scene.words.map((word) => word.label!.fill)).toEqual([wordColor, wordColor, wordColor])

      const texts = legendTexts(scene)
      expect(texts.filter((text) => text === '5')).toHaveLength(1)
      expect(texts.some((text) => text.includes('〜'))).toBe(false)
    })
  }

  it('矩形内に収まる', () => {
    for (const aspectRatio of ASPECTS) {
      const { scene, frame } = sceneFor(SAME, { colorRule: 'frequency', aspectRatio, chartSource: SOURCE })
      expect(isInside(scene.legend, frame.legend!)).toBe(true)
    }
  })
})
