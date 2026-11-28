import { normalizeSettings } from '../constants/settings'
import { DEFAULT_STOPWORDS_TEXT } from '../constants/stopwords'
import type { InputMode, ProjectData, ViewMode, WordCloudSettings } from '../types'

export type RestoredProjectData = Required<ProjectData>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const normalizeWordMerges = (raw: unknown): Record<string, string> => {
  if (!isRecord(raw) || Array.isArray(raw)) return {}
  const entries = Object.entries(raw).filter(([, target]) => typeof target === 'string')
  return Object.fromEntries(entries) as Record<string, string>
}

/**
 * 保存済みのプロジェクトデータを、アプリが扱える完全な形へ直す。
 * 古い保存データで欠けているキーは既定値で補い、型の合わない値も既定値に置き換える。
 */
export const normalizeProjectData = (raw?: unknown): RestoredProjectData => {
  const source: Record<string, unknown> = isRecord(raw) ? raw : {}
  const inputMode: InputMode = source.inputMode === 'frequency' ? 'frequency' : 'text'
  const viewMode: ViewMode = source.viewMode === 'bubble' ? 'bubble' : 'cloud'

  return {
    text: typeof source.text === 'string' ? source.text : '',
    stopwordsText: typeof source.stopwordsText === 'string' ? source.stopwordsText : DEFAULT_STOPWORDS_TEXT,
    settings: normalizeSettings(source.settings as Partial<WordCloudSettings> | null | undefined),
    inputMode,
    wordMerges: normalizeWordMerges(source.wordMerges),
    viewMode,
    showBoundingBoxes: source.showBoundingBoxes === true,
  }
}
