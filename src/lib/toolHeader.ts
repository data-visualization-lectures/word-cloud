import type { ProjectData } from '../types'

/**
 * 外部サイト（app.dataviz.jp）から読み込まれる Web Component `<dataviz-tool-header>` と、
 * 認証クライアントがグローバルに置く `window.datavizSupabase` の型。
 * 実装はこのリポジトリの外にあるため、アプリが実際に使う範囲だけを定義する。
 */

export type ToastType = 'info' | 'success' | 'error'

/** ヘッダーが保持している「いま開いているプロジェクト」の情報 */
export interface ProjectContext {
  projectId?: string | null
  projectName?: string | null
  canOverwrite?: boolean
}

/** `onProjectLoad` の第2引数 */
export interface ProjectLoadMeta {
  projectId?: string | null
  projectName?: string | null
  canOverwrite?: boolean
}

/** `onProjectSave` の引数 */
export interface ProjectSaveMeta {
  id: string
  name: string
}

export interface HeaderButton {
  label: string
  action: () => void | Promise<void>
  align?: 'left' | 'right'
}

export interface ToolHeaderConfig {
  logo: { type: 'text'; text: string; textClass?: string }
  buttons: HeaderButton[]
}

export interface ToolHeaderProjectConfig {
  appName: string
  toolName: string
  toolNameEn: string
  /** `projectData` は保存済みの JSON で、中身は信頼できない（古い形式・欠損があり得る） */
  onProjectLoad: (projectData: unknown, meta?: ProjectLoadMeta) => void | Promise<void>
  onProjectSave: (meta: ProjectSaveMeta) => void
}

export interface SaveModalOptions {
  name: string
  data: ProjectData
  thumbnailDataUri: string | null
  existingProjectId: string | null
}

/** 引数をそのまま転送するだけのメソッド（処理中トーストの差し込み対象） */
export type PassthroughMethod = (...args: unknown[]) => unknown

export interface ToolHeaderElement extends HTMLElement {
  showMessage?: (message: string, type?: ToastType, durationMs?: number) => void
  showLoadModal: PassthroughMethod
  showSaveModal: (options: SaveModalOptions) => void
  setConfig: (config: ToolHeaderConfig) => void
  setProjectConfig: (config: ToolHeaderProjectConfig) => void
  getProjectContext?: () => ProjectContext | null | undefined
  loadProject?: PassthroughMethod
  saveProject?: PassthroughMethod
  /** 処理中トーストの差し込み済みを示す印（ヘッダー側が同等の処理を持つ場合も同じ印を使う） */
  __dvzNativeProjectProcessingToasts?: string
  __dvzProcessingToastsInstalled?: string
}

export interface DatavizSupabaseClient {
  auth: {
    getSession: () => Promise<{ data: { session: { access_token: string } | null } }>
  }
}

export const TOOL_HEADER_TAG = 'dataviz-tool-header'

export const getToolHeader = (): ToolHeaderElement | null =>
  document.querySelector<ToolHeaderElement>(TOOL_HEADER_TAG)

/** ヘッダーのトーストを出す。ヘッダーが無い・未対応のときはコンソールへ出す */
export const showToast = (message: string, type: ToastType = 'info', duration = 3000) => {
  const header = getToolHeader()
  if (header?.showMessage) {
    header.showMessage(message, type, duration)
  } else if (type === 'error') {
    console.error(message)
  } else {
    console.log(message)
  }
}

/** 「処理中」を知らせるトースト（少し長めに表示する） */
export const showProcessingToast = (message: string) => {
  showToast(message, 'info', 5000)
}
