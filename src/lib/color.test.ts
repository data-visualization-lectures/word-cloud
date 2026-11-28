import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../constants/settings'
import { COLOR_SCHEMES } from '../constants/colors'
import { POS_OPTIONS } from '../types'
import type { CanvasBackground, ColorRule, WordFrequency } from '../types'
import {
  contrastRatio,
  createFrequencyRamp,
  createWordColorScale,
  getCanvasTextColors,
  getPosColors,
  labelColorOn,
  resolveBackgroundColor,
} from './color'

const BACKGROUNDS: CanvasBackground[] = ['white', 'dark', 'transparent']
const MIN_CONTRAST = 3

const settingsFor = (colorSchemeId: string, canvasBackground: CanvasBackground, colorRule: ColorRule) => ({
  colorSchemeId,
  canvasBackground,
  colorRule,
  sizeScale: 'linear' as const,
})

describe('contrastRatio', () => {
  it('黒と白は 21、同色は 1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5)
  })

  it('hex と rgb() で同じ値になり、引数の順序に依らない', () => {
    const a = contrastRatio('#ff8800', '#0f172a')
    expect(contrastRatio('rgb(255, 136, 0)', '#0f172a')).toBeCloseTo(a, 8)
    expect(contrastRatio('#0f172a', '#ff8800')).toBeCloseTo(a, 8)
  })
})

describe('頻度の連続配色', () => {
  for (const scheme of COLOR_SCHEMES) {
    for (const background of BACKGROUNDS) {
      it(`${scheme.id} × ${background}: 全サンプルが 3:1 以上で、コントラストが単調に増える`, () => {
        const ramp = createFrequencyRamp({ colorSchemeId: scheme.id, canvasBackground: background })
        const bg = resolveBackgroundColor(background)
        let previous = 0
        for (let i = 0; i <= 10; i += 1) {
          const ratio = contrastRatio(ramp(i / 10), bg)
          expect(ratio).toBeGreaterThanOrEqual(MIN_CONTRAST)
          expect(ratio).toBeGreaterThan(previous)
          previous = ratio
        }
      })
    }
  }

  it('範囲外の入力は両端の色に丸める', () => {
    const ramp = createFrequencyRamp({ colorSchemeId: 'vivid', canvasBackground: 'white' })
    expect(ramp(-1)).toBe(ramp(0))
    expect(ramp(2)).toBe(ramp(1))
  })

  it('transparent は白背景と同じ色を使う', () => {
    const white = createFrequencyRamp({ colorSchemeId: 'forest', canvasBackground: 'white' })
    const transparent = createFrequencyRamp({ colorSchemeId: 'forest', canvasBackground: 'transparent' })
    for (let i = 0; i <= 10; i += 1) expect(transparent(i / 10)).toBe(white(i / 10))
  })

  it('色相の個性を保つ（vivid は赤系、forest は緑系）', () => {
    const vivid = createFrequencyRamp({ colorSchemeId: 'vivid', canvasBackground: 'white' })
    const forest = createFrequencyRamp({ colorSchemeId: 'forest', canvasBackground: 'white' })
    const mono = createFrequencyRamp({ colorSchemeId: 'mono', canvasBackground: 'white' })
    const channels = (css: string) => css.match(/\d+/g)!.map(Number)
    const [vr, vg, vb] = channels(vivid(0.5))
    expect(vr).toBeGreaterThan(vg)
    expect(vr).toBeGreaterThan(vb)
    const [, fg, fb] = channels(forest(0.5))
    expect(fg).toBeGreaterThan(channels(forest(0.5))[0])
    expect(fb).toBeGreaterThan(channels(forest(0.5))[0])
    const [mr, mg, mb] = channels(mono(0.5))
    expect(Math.max(mr, mg, mb) - Math.min(mr, mg, mb)).toBeLessThanOrEqual(2)
  })
})

describe('createWordColorScale', () => {
  const words: WordFrequency[] = [
    { text: '低', value: 1, pos: '名詞' },
    { text: '中', value: 50, pos: '動詞' },
    { text: '高', value: 100, pos: '形容詞' },
  ]

  it('frequency: 最小頻度は範囲の最小側、最大頻度は最大側の色', () => {
    const settings = settingsFor('vivid', 'white', 'frequency')
    const ramp = createFrequencyRamp(settings)
    const scale = createWordColorScale(settings, words, 1, 100)
    expect(scale(words[0])).toBe(ramp(0))
    expect(scale(words[2])).toBe(ramp(1))
  })

  it('frequency: 全語が同じ頻度なら最大側の色', () => {
    const settings = settingsFor('sunset', 'dark', 'frequency')
    const ramp = createFrequencyRamp(settings)
    const scale = createWordColorScale(settings, [words[0]], 1, 1)
    expect(scale(words[0])).toBe(ramp(1))
  })

  it('pos: 品詞色を返し、品詞が不明なら名詞の色', () => {
    const settings = settingsFor('vivid', 'dark', 'pos')
    const colors = getPosColors('dark')
    const scale = createWordColorScale(settings, words, 1, 100)
    expect(scale(words[1])).toBe(colors['動詞'])
    expect(scale({ text: 'x', value: 1 })).toBe(colors['名詞'])
  })
})

describe('品詞色', () => {
  for (const background of BACKGROUNDS) {
    it(`${background}: 4 色が互いに異なり、すべて 3:1 以上`, () => {
      const colors = getPosColors(background)
      const values = POS_OPTIONS.map((pos) => colors[pos])
      expect(new Set(values).size).toBe(POS_OPTIONS.length)
      for (const value of values) {
        expect(contrastRatio(value, resolveBackgroundColor(background))).toBeGreaterThanOrEqual(MIN_CONTRAST)
      }
    })
  }

  it('配色テーマに依らない', () => {
    const a = createWordColorScale(settingsFor('vivid', 'white', 'pos'), [], 0, 1)
    const b = createWordColorScale(settingsFor('forest', 'white', 'pos'), [], 0, 1)
    const word = { text: 'x', value: 1, pos: '副詞' }
    expect(a(word)).toBe(b(word))
  })
})

describe('scheme ルールの色', () => {
  for (const scheme of COLOR_SCHEMES) {
    for (const background of BACKGROUNDS) {
      it(`${scheme.id} × ${background}: 4 色以上で、すべて 3:1 以上`, () => {
        const settings = settingsFor(scheme.id, background, 'scheme')
        const words: WordFrequency[] = Array.from({ length: 8 }, (_, index) => ({
          text: `w${index}`,
          value: index + 1,
        }))
        const scale = createWordColorScale(settings, words, 1, 8)
        const used = new Set(words.map((word) => scale(word)))
        expect(used.size).toBeGreaterThanOrEqual(4)
        for (const value of used) {
          expect(contrastRatio(value, resolveBackgroundColor(background))).toBeGreaterThanOrEqual(MIN_CONTRAST)
        }
      })
    }
  }

  it('colors フィールドを残し、濃色用も 4 色以上持つ', () => {
    for (const scheme of COLOR_SCHEMES) {
      expect(scheme.colors.length).toBeGreaterThanOrEqual(4)
      expect(scheme.colorsOnDark.length).toBeGreaterThanOrEqual(4)
    }
    expect(COLOR_SCHEMES.map(({ id }) => id)).toEqual(['vivid', 'sunset', 'forest', 'mono'])
  })
})

describe('labelColorOn', () => {
  const DARK = '#0f172a'
  const LIGHT = '#ffffff'
  const toRgb = (hex: string) => {
    const n = Number.parseInt(hex.slice(1), 16)
    return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
  }
  const expected = (fill: string) => (contrastRatio(fill, DARK) >= contrastRatio(fill, LIGHT) ? DARK : LIGHT)

  const fills = [
    '#ffffff', '#000000', '#0f172a', '#ffe4e4', '#ffca3a', '#b8860b', '#e0434a',
    '#1982c4', '#6a4c93', '#808080', '#7f1d1d', '#52b788', '#ec5e5c', '#2a9d6a',
  ]

  it('hex でコントラスト比の大きいほうを返す', () => {
    for (const fill of fills) expect(labelColorOn(fill)).toBe(expected(fill))
  })

  it('rgb(...) でも hex と同じ結果を返す（淡い色に濃色、濃い色に明色）', () => {
    for (const fill of fills) expect(labelColorOn(toRgb(fill))).toBe(expected(fill))
    expect(labelColorOn('rgb(255, 228, 228)')).toBe(DARK)
    expect(labelColorOn('rgb(127, 29, 29)')).toBe(LIGHT)
  })

  it('連続配色の全サンプルで 3:1 以上になる側を選ぶ', () => {
    for (const scheme of COLOR_SCHEMES) {
      for (const background of BACKGROUNDS) {
        const ramp = createFrequencyRamp({ colorSchemeId: scheme.id, canvasBackground: background })
        for (let i = 0; i <= 10; i += 1) {
          const fill = ramp(i / 10)
          expect(contrastRatio(fill, labelColorOn(fill))).toBeGreaterThanOrEqual(3)
        }
      }
    }
  })
})

describe('getCanvasTextColors', () => {
  it('どの背景でも 4.5:1 以上', () => {
    for (const background of BACKGROUNDS) {
      const { primary, muted } = getCanvasTextColors(background)
      const bg = resolveBackgroundColor(background)
      expect(contrastRatio(primary, bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(muted, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('品詞色: 4品詞以外の品詞', () => {
  it('オブジェクトの組み込みプロパティと同名の品詞でも、代替色の文字列を返す', () => {
    const settings = { ...DEFAULT_SETTINGS, colorRule: 'pos' as const }
    const scale = createWordColorScale(settings, [], 1, 1)
    for (const pos of ['constructor', 'toString', '__proto__', '感動詞']) {
      const color = scale({ text: 'x', value: 1, pos })
      expect(typeof color).toBe('string')
      expect(color).toBe(scale({ text: 'y', value: 1, pos: '未知' }))
    }
  })
})
