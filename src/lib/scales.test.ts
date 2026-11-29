import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../constants/settings'
import { fontSizeForValue, fontWeightForValue, getValueExtent, mulberry32, scaledUnit } from './scales'

describe('scaledUnit', () => {
  it('最小値を 0、最大値を 1 に写す', () => {
    for (const scale of ['linear', 'sqrt', 'log'] as const) {
      expect(scaledUnit(1, 1, 100, scale)).toBe(0)
      expect(scaledUnit(100, 1, 100, scale)).toBe(1)
    }
  })

  it('sqrt と log は中間値を linear より大きく写す', () => {
    const linear = scaledUnit(25, 1, 100, 'linear')
    expect(scaledUnit(25, 1, 100, 'sqrt')).toBeGreaterThan(linear)
    expect(scaledUnit(25, 1, 100, 'log')).toBeGreaterThan(linear)
  })

  it('全語が同じ頻度なら 1 を返す', () => {
    expect(scaledUnit(5, 5, 5, 'sqrt')).toBe(1)
  })
})

describe('fontSizeForValue / fontWeightForValue', () => {
  it('ゼロ基準では文字サイズが変換後の頻度に比例し、最小サイズを下回らない', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      sizeBaseline: 'zero' as const,
      sizeScale: 'sqrt' as const,
      fontSizeRange: [10, 80] as [number, number],
    }
    expect(fontSizeForValue(100, 1, 100, settings)).toBe(80)
    expect(fontSizeForValue(25, 1, 100, settings)).toBe(40)
    expect(fontSizeForValue(1, 1, 100, settings)).toBe(10)
  })

  it('最小値基準では頻度の最小・最大がフォントサイズ範囲の両端になる', () => {
    const settings = { ...DEFAULT_SETTINGS, sizeBaseline: 'min' as const, fontSizeRange: [10, 50] as [number, number] }
    expect(fontSizeForValue(1, 1, 9, settings)).toBe(10)
    expect(fontSizeForValue(9, 1, 9, settings)).toBe(50)
  })

  it('頻度連動がオフならウェイトは一定', () => {
    const settings = { ...DEFAULT_SETTINGS, weightByFrequency: false, fontWeight: 800 }
    expect(fontWeightForValue(1, 1, 9, settings)).toBe(800)
  })

  it('頻度連動がオンならウェイトは 100 刻みで 500 から設定値まで変わる', () => {
    const settings = { ...DEFAULT_SETTINGS, weightByFrequency: true, fontWeight: 900 }
    expect(fontWeightForValue(1, 1, 9, settings)).toBe(500)
    expect(fontWeightForValue(9, 1, 9, settings)).toBe(900)
  })
})

describe('getValueExtent', () => {
  it('空配列では [0, 1]', () => {
    expect(getValueExtent([])).toEqual([0, 1])
  })

  it('最小と最大を返す', () => {
    expect(getValueExtent([{ text: 'a', value: 3 }, { text: 'b', value: 7 }])).toEqual([3, 7])
  })
})

describe('mulberry32', () => {
  it('同じシードなら同じ乱数列になる', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})
