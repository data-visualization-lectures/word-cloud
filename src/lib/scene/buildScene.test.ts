import { color as parseColor } from 'd3-color'
import { describe, expect, it } from 'vitest'
import { getCanvasSize } from '../../constants/aspectRatios'
import { DEFAULT_SETTINGS } from '../../constants/settings'
import type { ColorRule, ViewMode, WordCloudSettings, WordFrequency } from '../../types'
import { getCanvasFrame } from '../layout/frame'
import type { LayoutWord } from '../layout/types'
import { buildScene } from './buildScene'
import type { LegendLabels } from './legend'
import type { SceneShape } from './types'
import { legendTexts } from './testKit'

const JA_LABELS: LegendLabels = {
  frequency: '出現回数',
  partOfSpeech: '品詞',
  range: '{min}〜{max}',
  sizeCloud: '文字が大きいほど出現回数が多い',
  sizeBubble: '円の面積は出現回数に比例',
  colorNotMeaningful: '色は語を見分けるためのもので、値は表しません',
  pos: { 名詞: '名詞', 動詞: '動詞', 形容詞: '形容詞', 副詞: '副詞' },
  other: 'その他',
}

const WORDS: WordFrequency[] = [
  { text: '可視化', value: 1250, pos: '名詞' },
  { text: '見る', value: 40, pos: '動詞' },
  { text: '美しい', value: 12, pos: '形容詞' },
  { text: 'とても', value: 3, pos: '副詞' },
  { text: '未配置', value: 1, pos: '名詞' },
]

const layoutFor = (viewMode: ViewMode): LayoutWord[] => WORDS.slice(0, 4).map((word, index) => ({
  ...word,
  x: 200 + index * 150,
  y: 300,
  rotate: index === 1 ? 90 : 0,
  fontSize: index === 3 && viewMode === 'bubble' ? 0 : 40 - index * 5,
  fontWeight: 700,
  radius: viewMode === 'bubble' ? 60 - index * 10 : 0,
  width: 100,
  height: 40,
  showLabel: !(index === 3 && viewMode === 'bubble'),
}))

const settingsWith = (overrides: Partial<WordCloudSettings>): WordCloudSettings => ({
  ...DEFAULT_SETTINGS,
  ...overrides,
})

const make = (overrides: Partial<WordCloudSettings>, viewMode: ViewMode = 'cloud', labels = JA_LABELS) => {
  const settings = settingsWith(overrides)
  const scene = buildScene({ layoutWords: layoutFor(viewMode), words: WORDS, settings, viewMode, legendLabels: labels })
  const frame = getCanvasFrame(settings, getCanvasSize(settings.aspectRatio))
  return { scene, frame, settings }
}

const COLOR_RULES: ColorRule[] = ['frequency', 'pos', 'scheme']

describe('buildScene: 語', () => {
  it('クラウドでは色付きのラベルだけを持ち、円を持たない', () => {
    const { scene } = make({ colorRule: 'frequency' }, 'cloud')
    expect(scene.words).toHaveLength(4)
    for (const word of scene.words) {
      expect(word.circle).toBeNull()
      expect(word.label).not.toBeNull()
      expect(word.label!.fill).toMatch(/^(#|rgb)/)
    }
    expect(scene.words[1].rotate).toBe(90)
    expect(scene.words[0].key).toBe('可視化')
    expect(scene.words[0].box).toEqual({ width: 100, height: 40 })
  })

  it('バブルでは円と、円の色に対して読みやすい色のラベルを持つ。収まらない語はラベルなし', () => {
    const { scene } = make({ colorRule: 'scheme' }, 'bubble')
    for (const word of scene.words) {
      expect(word.circle).not.toBeNull()
      expect(word.circle!.r).toBe(word.data.radius)
    }
    expect(scene.words[3].label).toBeNull()
    for (const word of scene.words.slice(0, 3)) {
      expect(['#0f172a', '#ffffff']).toContain(word.label!.fill)
      expect(word.label!.fill).not.toBe(word.circle!.fill)
    }
  })

  it('バブルのラベルは、暗い円には明色（#ffffff）、明るい円には濃色（#0f172a）', () => {
    // mono の頻度配色は、最小頻度が明るい灰色、最大頻度がほぼ黒。両方の組み合わせが現れる
    const { scene } = make({ colorRule: 'frequency', colorSchemeId: 'mono', sizeScale: 'linear' }, 'bubble')
    const luminance = (css: string) => {
      const { r, g, b } = parseColor(css)!.rgb()
      const lin = (c: number) => ((c / 255) <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    }
    const withLabels = scene.words.filter((word) => word.label)
    const fills = withLabels.map((word) => word.label!.fill)
    expect(fills).toContain('#ffffff')
    expect(fills).toContain('#0f172a')
    for (const word of withLabels) {
      const dark = luminance(word.circle!.fill) < 0.18
      expect(word.label!.fill).toBe(dark ? '#ffffff' : '#0f172a')
    }
    // 最大頻度（ほぼ黒の円）は明色、最小頻度（明るい灰色の円）は濃色
    expect(scene.words.find((word) => word.key === '可視化')!.label!.fill).toBe('#ffffff')
    expect(scene.words.find((word) => word.key === '美しい')!.label!.fill).toBe('#0f172a')
  })

  it('背景とフォントを設定から決める', () => {
    expect(make({ canvasBackground: 'white' }).scene.background).toBe('#ffffff')
    expect(make({ canvasBackground: 'dark' }).scene.background).toBe('#0f172a')
    expect(make({ canvasBackground: 'transparent' }).scene.background).toBeNull()
    expect(make({ fontFamilyId: 'serif' }).scene.fontFamily).toContain('Noto Serif JP')
    const { scene } = make({ aspectRatio: 'portrait' })
    expect([scene.width, scene.height]).toEqual([960, 1280])
  })
})

describe('buildScene: タイトル・出典', () => {
  it('あるときは frame の位置に置き、ないときは null', () => {
    const withText = make({ chartTitle: '講義の感想', chartSource: '出典: アンケート', canvasBackground: 'dark' })
    expect(withText.scene.title).toMatchObject({
      text: '講義の感想', x: withText.frame.title!.x, y: withText.frame.title!.y, anchor: 'start', baseline: 'alphabetic', fill: '#f8fafc',
    })
    expect(withText.scene.source).toMatchObject({ text: '出典: アンケート', anchor: 'end', fill: '#94a3b8' })

    const without = make({ chartTitle: ' ', chartSource: '' })
    expect(without.scene.title).toBeNull()
    expect(without.scene.source).toBeNull()
  })
})

describe('buildScene: 凡例', () => {
  it('showLegend が false なら空', () => {
    expect(make({ showLegend: false }).scene.legend).toEqual([])
  })

  it('frequency: 見出し、最小・最大のラベル、グラデーションの帯、大きさの注記', () => {
    const { scene } = make({ colorRule: 'frequency' })
    const texts = legendTexts(scene)
    expect(texts).toEqual(expect.arrayContaining(['出現回数', '1', '1,250', JA_LABELS.sizeCloud]))
    const bars = scene.legend.filter((shape) => shape.kind === 'rect' && typeof shape.fill !== 'string')
    expect(bars).toHaveLength(1)
    const bar = bars[0] as Extract<SceneShape, { kind: 'rect' }>
    expect((bar.fill as { gradient: string[] }).gradient.length).toBeGreaterThanOrEqual(5)
    // 最小値のラベルは帯の左、最大値のラベルは帯の右
    const min = scene.legend.find((shape) => shape.kind === 'text' && shape.text === '1') as Extract<SceneShape, { kind: 'text' }>
    const max = scene.legend.find((shape) => shape.kind === 'text' && shape.text === '1,250') as Extract<SceneShape, { kind: 'text' }>
    expect(min.x).toBeLessThan(bar.x)
    expect(max.x).toBeGreaterThan(bar.x + bar.width)
  })

  it('バブルでは大きさの注記が面積の文言になる', () => {
    const texts = legendTexts(make({ colorRule: 'frequency' }, 'bubble').scene)
    expect(texts).toContain(JA_LABELS.sizeBubble)
    expect(texts).not.toContain(JA_LABELS.sizeCloud)
  })

  it('pos: 図に現れる品詞の色見本とラベル、出現回数の範囲、大きさの注記', () => {
    const settings = settingsWith({ colorRule: 'pos' })
    const layoutWords = layoutFor('cloud').filter((word) => word.pos !== '副詞')
    const scene = buildScene({ layoutWords, words: WORDS, settings, viewMode: 'cloud', legendLabels: JA_LABELS })
    const texts = legendTexts(scene)
    expect(texts).toEqual(expect.arrayContaining(['品詞', '名詞', '動詞', '形容詞', '1〜1,250', JA_LABELS.sizeCloud]))
    expect(texts).not.toContain('副詞')
    const swatches = scene.legend.filter((shape) => shape.kind === 'rect' && typeof shape.fill === 'string')
    expect(swatches).toHaveLength(3)
    // 色見本の色は語の色と一致する
    const nounColor = scene.words.find((word) => word.key === '可視化')!.label!.fill
    expect(swatches.map((shape) => (shape as { fill: string }).fill)).toContain(nounColor)
  })

  it('scheme: 出現回数の範囲、大きさの注記、色に意味がない旨の注記。色の帯や色見本はない', () => {
    const { scene } = make({ colorRule: 'scheme' })
    const texts = legendTexts(scene)
    expect(texts).toEqual(expect.arrayContaining(['出現回数', '1〜1,250', JA_LABELS.sizeCloud, JA_LABELS.colorNotMeaningful]))
    expect(scene.legend.filter((shape) => shape.kind !== 'text')).toHaveLength(0)
  })

  it('凡例の文字は 11〜15px', () => {
    for (const colorRule of COLOR_RULES) {
      for (const shape of make({ colorRule }).scene.legend) {
        if (shape.kind !== 'text') continue
        expect(shape.fontSize).toBeGreaterThanOrEqual(11)
        expect(shape.fontSize).toBeLessThanOrEqual(15)
      }
    }
  })
})
