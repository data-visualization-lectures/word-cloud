import { useEffect } from 'react'
import { useI18n } from '../i18n'
import {
  TOOL_HEADER_TAG,
  getToolHeader,
  showProcessingToast,
  type PassthroughMethod,
  type ProjectLoadMeta,
  type ProjectSaveMeta,
  type ToolHeaderElement,
} from '../lib/toolHeader'
import { useLatest } from './useLatest'

export interface ToolHeaderHandlers {
  /** 「プロジェクトの保存」ボタンが押された */
  onSaveClick: () => void | Promise<void>
  /** ヘッダーのモーダルからプロジェクトが読み込まれた */
  onProjectLoad: (projectData: unknown, meta: ProjectLoadMeta) => void
  /** ヘッダーのモーダルで保存が完了した */
  onProjectSave: (meta: ProjectSaveMeta) => void
}

type ProcessingToastTarget = 'showLoadModal' | 'loadProject' | 'saveProject'

/**
 * ヘッダーのメソッドを、呼ばれる前に「処理中」トーストを出すものへ差し替える。
 * 差し込みは要素ごとに一度だけ（印が付いていれば何もしない）。
 */
const installProcessingToasts = (
  header: ToolHeaderElement,
  getMessage: (target: ProcessingToastTarget) => string,
) => {
  if (header.__dvzNativeProjectProcessingToasts === '1' || header.__dvzProcessingToastsInstalled === '1') return

  const wrap = (target: ProcessingToastTarget) => {
    const original: PassthroughMethod | undefined = header[target]
    if (typeof original !== 'function') return
    const bound = original.bind(header)
    header[target] = (...args: unknown[]) => {
      showProcessingToast(getMessage(target))
      return bound(...args)
    }
  }

  wrap('showLoadModal')
  wrap('loadProject')
  wrap('saveProject')
  header.__dvzProcessingToastsInstalled = '1'
}

/**
 * `<dataviz-tool-header>` の設定を、要素の定義完了後に一度だけ行う。
 * ボタンやコールバックは常に最新のハンドラを呼ぶので、状態が変わっても設定し直さない。
 */
export function useToolHeader(handlers: ToolHeaderHandlers) {
  const { t } = useI18n()
  const latest = useLatest({ handlers, t })

  useEffect(() => {
    let cancelled = false

    customElements
      .whenDefined(TOOL_HEADER_TAG)
      .then(() => {
        const header = getToolHeader()
        if (cancelled || !header) return

        const { t: translate } = latest.current
        const messages: Record<ProcessingToastTarget, () => string> = {
          showLoadModal: () => latest.current.t('processing.projectList'),
          loadProject: () => latest.current.t('processing.projectLoad'),
          saveProject: () => latest.current.t('processing.projectSave'),
        }
        installProcessingToasts(header, (target) => messages[target]())

        header.setConfig({
          logo: {
            type: 'text',
            text: 'Word Cloud',
            textClass: 'font-bold text-lg text-white',
          },
          buttons: [
            {
              label: translate('header.loadProject'),
              action: () => {
                getToolHeader()?.showLoadModal()
              },
              align: 'right',
            },
            {
              label: translate('header.saveProject'),
              action: () => latest.current.handlers.onSaveClick(),
              align: 'right',
            },
          ],
        })
        header.setProjectConfig({
          appName: 'word-cloud',
          toolName: 'ワードクラウド',
          toolNameEn: 'Word Cloud',
          onProjectLoad: (projectData, meta = {}) => {
            try {
              latest.current.handlers.onProjectLoad(projectData, meta)
            } catch (error) {
              console.error('Failed to restore project data:', error)
            }
          },
          onProjectSave: (meta) => latest.current.handlers.onProjectSave(meta),
        })
      })
      .catch((error: unknown) => {
        console.error('Failed to set up the tool header', error)
      })

    return () => {
      cancelled = true
    }
  }, [latest])
}
