import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../constants/settings'
import { DEFAULT_STOPWORDS_TEXT } from '../constants/stopwords'
import { normalizeProjectData } from './projectData'

describe('normalizeProjectData', () => {
  it('未指定・空のときは既定の保存データを返す', () => {
    const expected = {
      text: '',
      stopwordsText: DEFAULT_STOPWORDS_TEXT,
      settings: DEFAULT_SETTINGS,
      inputMode: 'text',
      wordMerges: {},
      viewMode: 'cloud',
      showBoundingBoxes: false,
    }
    expect(normalizeProjectData()).toEqual(expected)
    expect(normalizeProjectData(null)).toEqual(expected)
    expect(normalizeProjectData({})).toEqual(expected)
  })

  it('オブジェクトでない値は空の保存データとして扱う', () => {
    for (const raw of ['文字列', 42, true, ['text']]) {
      const restored = normalizeProjectData(raw)
      expect(restored.text).toBe('')
      expect(restored.stopwordsText).toBe(DEFAULT_STOPWORDS_TEXT)
      expect(restored.settings).toEqual(DEFAULT_SETTINGS)
    }
  })

  it('完全な保存データはそのまま復元する', () => {
    const saved = {
      text: '猫と犬',
      stopwordsText: 'と',
      settings: { ...DEFAULT_SETTINGS, maxWords: 60 },
      inputMode: 'frequency' as const,
      wordMerges: { 犬: '猫' },
      viewMode: 'bubble' as const,
      showBoundingBoxes: true,
    }
    expect(normalizeProjectData(saved)).toEqual(saved)
  })

  it('古い保存データで欠けているキーは既定値で補う', () => {
    const legacy = { text: '古いデータ', stopwordsText: 'の\nに', settings: { maxWords: 80 } }
    const restored = normalizeProjectData(legacy)
    expect(restored.text).toBe('古いデータ')
    expect(restored.stopwordsText).toBe('の\nに')
    expect(restored.settings.maxWords).toBe(80)
    expect(restored.settings.fontSizeRange).toEqual(DEFAULT_SETTINGS.fontSizeRange)
    expect(restored.inputMode).toBe('text')
    expect(restored.wordMerges).toEqual({})
    expect(restored.viewMode).toBe('cloud')
    expect(restored.showBoundingBoxes).toBe(false)
  })

  it('ストップワードが欠けているときは既定のストップワードで補う', () => {
    expect(normalizeProjectData({ text: 'a' }).stopwordsText).toBe(DEFAULT_STOPWORDS_TEXT)
  })

  it('空文字のストップワードは「空にした」状態として尊重する', () => {
    expect(normalizeProjectData({ text: 'a', stopwordsText: '' }).stopwordsText).toBe('')
  })

  it('型の合わない値は既定値に置き換える', () => {
    const restored = normalizeProjectData({
      text: 123,
      stopwordsText: ['の'],
      settings: 'dark',
      inputMode: 'table',
      wordMerges: 'x',
      viewMode: 'pie',
      showBoundingBoxes: 'true',
    })
    expect(restored).toEqual({
      text: '',
      stopwordsText: DEFAULT_STOPWORDS_TEXT,
      settings: DEFAULT_SETTINGS,
      inputMode: 'text',
      wordMerges: {},
      viewMode: 'cloud',
      showBoundingBoxes: false,
    })
  })

  it('wordMerges は文字列から文字列への対応だけを残す', () => {
    const restored = normalizeProjectData({
      wordMerges: { 犬: '猫', 鳥: 1, 魚: null, 虫: { a: 1 }, 馬: '' },
    })
    expect(restored.wordMerges).toEqual({ 犬: '猫', 馬: '' })
    expect(normalizeProjectData({ wordMerges: ['犬'] }).wordMerges).toEqual({})
    expect(normalizeProjectData({ wordMerges: null }).wordMerges).toEqual({})
  })

  it('範囲外の設定値は正規化される', () => {
    const restored = normalizeProjectData({ settings: { maxWords: 100000, spiral: 'zigzag' } })
    expect(restored.settings.maxWords).toBeLessThan(100000)
    expect(restored.settings.spiral).toBe(DEFAULT_SETTINGS.spiral)
  })

  it('復元結果は入力と同じオブジェクトを共有しない', () => {
    const wordMerges = { 犬: '猫' }
    const restored = normalizeProjectData({ wordMerges })
    expect(restored.wordMerges).not.toBe(wordMerges)
    expect(normalizeProjectData().settings).not.toBe(DEFAULT_SETTINGS)
  })
})
