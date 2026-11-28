import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings'
import type { WordCloudSettings } from '../types'

/** sizeBaseline / showLegend 導入前（コミット 21e032a 時点）に保存された設定 */
const LEGACY_SAVED: Record<string, unknown> = {
  maxWords: 150,
  fontSizeRange: [14, 90],
  spiral: 'rectangular',
  padding: 4,
  rotationAngles: [0, 90],
  colorSchemeId: 'forest',
  colorRule: 'pos',
  aspectRatio: 'square',
  enabledPos: ['名詞', '動詞'],
  excludeNoisePos: false,
  compoundNouns: false,
  compoundMaxLength: 4,
  tokenForm: 'surface',
  minFrequency: 3,
  sizeScale: 'log',
  fontFamilyId: 'serif',
  fontWeight: 900,
  weightByFrequency: false,
  canvasBackground: 'dark',
  layoutSeed: 7,
  chartTitle: 'タイトル',
  chartSource: '出典',
}

describe('normalizeSettings', () => {
  it('未指定なら既定値を返す', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
  })

  it('保存済みの値をそのまま復元する', () => {
    const restored = normalizeSettings(LEGACY_SAVED as Partial<WordCloudSettings>)
    expect(restored).toMatchObject(LEGACY_SAVED)
  })

  it('新しい設定項目を持たない保存データは、保存時の見た目を保つ値で補う', () => {
    const restored = normalizeSettings({ ...LEGACY_SAVED, colorRule: 'frequency' } as Partial<WordCloudSettings>)
    expect(restored.sizeBaseline).toBe('min')
    expect(restored.showLegend).toBe(false)
  })

  it('品詞で色分けした古い保存データは、当時表示していた品詞の凡例を保つため凡例ありで開く', () => {
    const restored = normalizeSettings({ ...LEGACY_SAVED, colorRule: 'pos' } as Partial<WordCloudSettings>)
    expect(restored.showLegend).toBe(true)
  })

  it('新しい設定項目が保存されていればその値を使う', () => {
    const restored = normalizeSettings({ sizeBaseline: 'zero', showLegend: true })
    expect(restored.sizeBaseline).toBe('zero')
    expect(restored.showLegend).toBe(true)
  })

  it('一部のキーしかない保存データは残りを既定値で補う', () => {
    const restored = normalizeSettings({ maxWords: 60 })
    expect(restored.maxWords).toBe(60)
    expect(restored.fontSizeRange).toEqual(DEFAULT_SETTINGS.fontSizeRange)
    expect(restored.enabledPos).toEqual(DEFAULT_SETTINGS.enabledPos)
  })

  it('型や範囲の合わない値は既定値または範囲内の値に置き換える', () => {
    const restored = normalizeSettings({
      maxWords: 9999,
      fontSizeRange: ['x', 20],
      spiral: 'unknown',
      padding: -5,
      rotationAngles: ['a'],
      colorSchemeId: 'no-such-scheme',
      enabledPos: ['助詞'],
      minFrequency: 'abc',
      fontWeight: 123,
      chartTitle: 42,
    } as unknown as Partial<WordCloudSettings>)
    expect(restored.maxWords).toBe(400)
    expect(restored.fontSizeRange).toEqual(DEFAULT_SETTINGS.fontSizeRange)
    expect(restored.spiral).toBe(DEFAULT_SETTINGS.spiral)
    expect(restored.padding).toBe(0)
    expect(restored.rotationAngles).toEqual(DEFAULT_SETTINGS.rotationAngles)
    expect(restored.colorSchemeId).toBe(DEFAULT_SETTINGS.colorSchemeId)
    expect(restored.enabledPos).toEqual(DEFAULT_SETTINGS.enabledPos)
    expect(restored.minFrequency).toBe(DEFAULT_SETTINGS.minFrequency)
    expect(restored.fontWeight).toBe(500)
    expect(restored.chartTitle).toBe('')
  })

  it('未知のキーは取り込まない', () => {
    const restored = normalizeSettings({ extra: 1 } as unknown as Partial<WordCloudSettings>)
    expect(restored).not.toHaveProperty('extra')
  })
})
