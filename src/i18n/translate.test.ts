import { describe, expect, it } from 'vitest'
import { translate } from './translate'
import type { TranslationKey } from './translations'

describe('translate', () => {
  it('ロケールに応じた文言を返す', () => {
    expect(translate('ja', 'header.saveProject')).toBe('プロジェクトの保存')
    expect(translate('en', 'header.saveProject')).toBe('Save Project')
  })

  it('プレースホルダーを置き換える', () => {
    expect(translate('en', 'toast.projectLoaded', { name: 'A' })).toBe('Loaded project "A"')
  })

  it('未定義のキーは例外にせずキー文字列を返す', () => {
    expect(translate('ja', 'Failed to fetch' as TranslationKey)).toBe('Failed to fetch')
    expect(translate('en', 'constructor' as TranslationKey)).toBe('constructor')
    expect(translate('en', '__proto__' as TranslationKey)).toBe('__proto__')
  })
})
