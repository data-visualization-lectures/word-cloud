import { useCallback, useMemo, useReducer } from 'react'
import { DEFAULT_SETTINGS, applyStylePreset } from '../constants/settings'
import { DEFAULT_STOPWORDS_TEXT } from '../constants/stopwords'
import { useI18n } from '../i18n'
import { normalizeProjectData, type RestoredProjectData } from '../lib/projectData'
import { addStopword } from '../lib/textProcessing'
import type { InputMode, ProjectData, StylePresetId, ViewMode, WordCloudSettings } from '../types'
import { useLatest } from './useLatest'

/** 「生成する」を押した時点の入力。プレビューはこのテキストから作られる */
interface GeneratedSource {
  text: string
  inputMode: InputMode
}

export interface ProjectState {
  /** 保存データ（`ProjectData`）に対応する、編集中の内容 */
  project: RestoredProjectData
  /** 最後に「生成する」を押した時点の入力（まだ押していなければ null） */
  generated: GeneratedSource | null
}

export type ProjectAction =
  | { type: 'setText'; text: string }
  | { type: 'setStopwordsText'; value: string }
  | { type: 'excludeWord'; word: string }
  | { type: 'patchSettings'; patch: Partial<WordCloudSettings> }
  | { type: 'applyPreset'; presetId: StylePresetId }
  | { type: 'relayout' }
  | { type: 'setInputMode'; mode: InputMode }
  | { type: 'mergeWords'; texts: string[] }
  | { type: 'setViewMode'; mode: ViewMode }
  | { type: 'setShowBoundingBoxes'; value: boolean }
  | { type: 'generate' }
  /** 保存データを適用する。読み込んだ内容は、そのまま生成済みとして扱う */
  | { type: 'load'; project: RestoredProjectData }

export const createInitialProjectState = (sampleText: string, generateSample: boolean): ProjectState => ({
  project: {
    text: sampleText,
    stopwordsText: DEFAULT_STOPWORDS_TEXT,
    settings: DEFAULT_SETTINGS,
    inputMode: 'text',
    wordMerges: {},
    viewMode: 'cloud',
    showBoundingBoxes: false,
  },
  generated: generateSample ? { text: sampleText, inputMode: 'text' } : null,
})

const updateProject = (state: ProjectState, patch: Partial<RestoredProjectData>): ProjectState => ({
  ...state,
  project: { ...state.project, ...patch },
})

export function projectReducer(state: ProjectState, action: ProjectAction): ProjectState {
  const { project } = state
  switch (action.type) {
    case 'setText':
      return updateProject(state, { text: action.text })
    case 'setStopwordsText':
      return updateProject(state, { stopwordsText: action.value })
    case 'excludeWord':
      return updateProject(state, { stopwordsText: addStopword(project.stopwordsText, action.word) })
    case 'patchSettings':
      return updateProject(state, { settings: { ...project.settings, ...action.patch } })
    case 'applyPreset':
      return updateProject(state, { settings: applyStylePreset(project.settings, action.presetId) })
    case 'relayout':
      return updateProject(state, { settings: { ...project.settings, layoutSeed: project.settings.layoutSeed + 1 } })
    case 'setInputMode':
      return updateProject(state, { inputMode: action.mode })
    case 'mergeWords': {
      if (action.texts.length < 2) return state
      const [target, ...sources] = action.texts
      const wordMerges = { ...project.wordMerges }
      for (const source of sources) wordMerges[source] = target
      return updateProject(state, { wordMerges })
    }
    case 'setViewMode':
      return updateProject(state, { viewMode: action.mode })
    case 'setShowBoundingBoxes':
      return updateProject(state, { showBoundingBoxes: action.value })
    case 'generate':
      return { ...state, generated: { text: project.text, inputMode: project.inputMode } }
    case 'load':
      return {
        project: action.project,
        generated: { text: action.project.text, inputMode: action.project.inputMode },
      }
  }
}

/** 現在の内容から保存用のデータを作る */
export const toProjectData = ({ project }: ProjectState): ProjectData => ({
  text: project.text,
  stopwordsText: project.stopwordsText,
  settings: project.settings,
  inputMode: project.inputMode,
  wordMerges: project.wordMerges,
  viewMode: project.viewMode,
  showBoundingBoxes: project.showBoundingBoxes,
})

/**
 * 「生成する」を押した後に、テキストまたは入力モードが変わっているか。
 * 変わっていると、プレビュー（とサムネイル）は保存される内容と食い違う。
 */
export const isGeneratedStale = ({ project, generated }: ProjectState): boolean =>
  generated !== null && (generated.text !== project.text || generated.inputMode !== project.inputMode)

interface UseProjectStateOptions {
  /** true のとき、初期のサンプル文を「生成済み」にしない（URL のプロジェクトを読み込むとき） */
  deferInitialGeneration?: boolean
}

/** プロジェクトの内容（`ProjectData` に対応する状態）を 1 か所で管理する */
export function useProjectState({ deferInitialGeneration = false }: UseProjectStateOptions = {}) {
  const { t } = useI18n()
  const [state, dispatch] = useReducer(projectReducer, undefined, () =>
    createInitialProjectState(t('sampleText'), !deferInitialGeneration),
  )
  const latestState = useLatest(state)

  const actions = useMemo(
    () => ({
      setText: (text: string) => dispatch({ type: 'setText', text }),
      setStopwordsText: (value: string) => dispatch({ type: 'setStopwordsText', value }),
      excludeWord: (word: string) => dispatch({ type: 'excludeWord', word }),
      patchSettings: (patch: Partial<WordCloudSettings>) => dispatch({ type: 'patchSettings', patch }),
      applyPreset: (presetId: StylePresetId) => dispatch({ type: 'applyPreset', presetId }),
      relayout: () => dispatch({ type: 'relayout' }),
      setInputMode: (mode: InputMode) => dispatch({ type: 'setInputMode', mode }),
      mergeWords: (texts: string[]) => dispatch({ type: 'mergeWords', texts }),
      setViewMode: (mode: ViewMode) => dispatch({ type: 'setViewMode', mode }),
      setShowBoundingBoxes: (value: boolean) => dispatch({ type: 'setShowBoundingBoxes', value }),
      generate: () => dispatch({ type: 'generate' }),
    }),
    [],
  )

  /** 保存データを適用する。欠けたキーや型の合わない値は補う */
  const applyProjectData = useCallback((raw: unknown) => {
    dispatch({ type: 'load', project: normalizeProjectData(raw) })
  }, [])

  /** 現在の内容を保存データとして取り出す（呼んだ時点の最新の内容） */
  const getProjectData = useCallback((): ProjectData => toProjectData(latestState.current), [latestState])

  const generatedText = state.generated ? state.generated.text : null

  return {
    ...state.project,
    generatedText,
    hasGenerated: Boolean(generatedText),
    isGeneratedStale: isGeneratedStale(state),
    actions,
    applyProjectData,
    getProjectData,
  }
}
