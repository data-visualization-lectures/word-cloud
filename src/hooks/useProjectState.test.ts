import { describe, expect, it } from 'vitest'
import { DEFAULT_STOPWORDS_TEXT } from '../constants/stopwords'
import { normalizeProjectData } from '../lib/projectData'
import {
  createInitialProjectState,
  isGeneratedStale,
  projectReducer,
  toProjectData,
  type ProjectState,
} from './useProjectState'

const initial = () => createInitialProjectState('サンプル', true)

const run = (state: ProjectState, ...actions: Parameters<typeof projectReducer>[1][]) =>
  actions.reduce(projectReducer, state)

describe('projectReducer', () => {
  it('初期状態では、サンプル文が生成済みになる（URL 読み込み待ちのときは未生成）', () => {
    expect(initial().generated).toEqual({ text: 'サンプル', inputMode: 'text' })
    expect(createInitialProjectState('サンプル', false).generated).toBeNull()
    expect(initial().project.stopwordsText).toBe(DEFAULT_STOPWORDS_TEXT)
  })

  it('「生成する」を押すまでは、テキストの編集で生成済みの内容は変わらない', () => {
    const edited = run(initial(), { type: 'setText', text: '新しい文' })
    expect(edited.project.text).toBe('新しい文')
    expect(edited.generated?.text).toBe('サンプル')
    expect(isGeneratedStale(edited)).toBe(true)

    const generated = run(edited, { type: 'generate' })
    expect(generated.generated?.text).toBe('新しい文')
    expect(isGeneratedStale(generated)).toBe(false)
  })

  it('入力モードの変更も、生成後の食い違いとして扱う', () => {
    const switched = run(initial(), { type: 'setInputMode', mode: 'frequency' })
    expect(isGeneratedStale(switched)).toBe(true)
    expect(isGeneratedStale(run(switched, { type: 'generate' }))).toBe(false)
  })

  it('除外語・設定・結合は生成済みの内容に影響しない', () => {
    const state = run(
      initial(),
      { type: 'excludeWord', word: 'テスト語' },
      { type: 'patchSettings', patch: { maxWords: 50 } },
      { type: 'mergeWords', texts: ['猫', '犬', '鳥'] },
      { type: 'relayout' },
    )
    expect(isGeneratedStale(state)).toBe(false)
    expect(state.project.stopwordsText.endsWith('テスト語')).toBe(true)
    expect(state.project.settings.maxWords).toBe(50)
    expect(state.project.settings.layoutSeed).toBe(initial().project.settings.layoutSeed + 1)
    expect(state.project.wordMerges).toEqual({ 犬: '猫', 鳥: '猫' })
  })

  it('語の結合は 2 語未満なら何もしない', () => {
    const state = initial()
    expect(projectReducer(state, { type: 'mergeWords', texts: ['猫'] })).toBe(state)
  })

  it('保存データを適用すると、内容が置き換わり生成済みになる', () => {
    const loaded = run(
      createInitialProjectState('サンプル', false),
      { type: 'load', project: normalizeProjectData({ text: '読み込んだ文', inputMode: 'frequency', viewMode: 'bubble' }) },
    )
    expect(loaded.project.text).toBe('読み込んだ文')
    expect(loaded.project.inputMode).toBe('frequency')
    expect(loaded.project.viewMode).toBe('bubble')
    expect(loaded.generated).toEqual({ text: '読み込んだ文', inputMode: 'frequency' })
    expect(isGeneratedStale(loaded)).toBe(false)
  })

  it('現在の内容を保存データとして取り出せる', () => {
    const state = run(initial(), { type: 'setViewMode', mode: 'bubble' }, { type: 'setShowBoundingBoxes', value: true })
    const data = toProjectData(state)
    expect(Object.keys(data).sort()).toEqual(
      ['inputMode', 'settings', 'showBoundingBoxes', 'stopwordsText', 'text', 'viewMode', 'wordMerges'],
    )
    expect(data.viewMode).toBe('bubble')
    expect(data.showBoundingBoxes).toBe(true)
    // 取り出した内容を再び適用しても同じ内容に戻る
    expect(normalizeProjectData(data)).toEqual(state.project)
  })
})
