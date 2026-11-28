import { useCallback, useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { getProject, hasAuthSession } from '../lib/api'
import { getToolHeader, showProcessingToast, showToast, type ProjectContext } from '../lib/toolHeader'
import { useLatest } from './useLatest'

/** 認証の準備ができるまで待つ最長時間 */
const AUTH_WAIT_LIMIT_MS = 10_000
const AUTH_POLL_INTERVAL_MS = 500

interface UrlProjectLoaderOptions {
  /** 読み込んだ保存データを適用する。`context` はヘッダーが保持するプロジェクト情報 */
  onLoaded: (projectData: unknown, projectId: string, context: ProjectContext | null) => void
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** 認証セッションが得られるまで待つ。上限を超えるか、中断されたら false */
const waitForAuth = async (isCancelled: () => boolean): Promise<boolean> => {
  const deadline = Date.now() + AUTH_WAIT_LIMIT_MS
  while (!isCancelled()) {
    if (await hasAuthSession()) return true
    if (Date.now() >= deadline) return false
    await sleep(AUTH_POLL_INTERVAL_MS)
  }
  return false
}

/**
 * URL の `?projectId=` で指定されたプロジェクトを読み込む。
 *
 * - 認証の準備ができるまで待つ（最長 10 秒）
 * - 取得は同じ ID について同時に 1 つだけ実行する
 * - 1 つの URL につき 1 回だけ適用する
 * - effect の後始末の後に完了した読み込みは反映しない
 *
 * 戻り値の `supersede` は、利用者がヘッダーから別のプロジェクトを開いたときに呼ぶ。
 * 以降、URL 側の読み込みでその内容を上書きしない。
 */
export function useProjectFromUrl({ onLoaded }: UrlProjectLoaderOptions) {
  const { t } = useI18n()
  const latest = useLatest({ onLoaded, t })
  const appliedIdRef = useRef<string | null>(null)
  const supersededRef = useRef(false)
  const inflightRef = useRef<{ id: string; promise: Promise<unknown> } | null>(null)

  const supersede = useCallback(() => {
    supersededRef.current = true
  }, [])

  useEffect(() => {
    const projectId = new URLSearchParams(window.location.search).get('projectId')
    if (!projectId || appliedIdRef.current === projectId) return

    let cancelled = false

    const fetchOnce = (id: string) => {
      if (inflightRef.current?.id === id) return inflightRef.current.promise
      const promise = getProject(id).finally(() => {
        if (inflightRef.current?.promise === promise) inflightRef.current = null
      })
      inflightRef.current = { id, promise }
      return promise
    }

    const run = async () => {
      if (!(await waitForAuth(() => cancelled))) return
      showProcessingToast(latest.current.t('processing.projectLoad'))
      try {
        const projectData = await fetchOnce(projectId)
        if (cancelled || supersededRef.current || appliedIdRef.current === projectId) return
        appliedIdRef.current = projectId
        latest.current.onLoaded(projectData, projectId, getToolHeader()?.getProjectContext?.() ?? null)
      } catch (error) {
        console.error('Failed to load project from URL', error)
        if (!cancelled) showToast(latest.current.t('toast.projectLoadFailed'), 'error')
      }
    }
    void run()

    return () => {
      cancelled = true
    }
  }, [latest])

  return { supersede }
}
