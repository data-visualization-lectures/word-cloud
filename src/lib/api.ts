class ApiError extends Error {
  code: string
  constructor(message: string, code: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

async function getAuthToken(): Promise<string | null> {
  const sb = window.datavizSupabase
  if (!sb) return null
  const { data } = await sb.auth.getSession()
  return data.session?.access_token ?? null
}

/** 認証クライアントが読み込まれ、ログイン済みのセッションがあるか */
export async function hasAuthSession(): Promise<boolean> {
  try {
    return (await getAuthToken()) !== null
  } catch (error) {
    console.error('Failed to get auth session', error)
    return false
  }
}

async function request<T>(path: string): Promise<T> {
  const token = await getAuthToken()
  if (!token) {
    throw new ApiError('Not authenticated', 'not_authenticated')
  }

  const response = await fetch(`${window.datavizApiUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    let errorData: { error?: string; detail?: string } | undefined
    try {
      errorData = await response.json()
    } catch {
      // 本文が JSON でない場合は無視する
    }
    throw new ApiError(errorData?.detail || response.statusText, errorData?.error || 'unknown_error')
  }

  return response.json() as Promise<T>
}

/** 保存済みプロジェクトの本体（保存時の JSON）を取得する。中身は信頼できないので、呼び出し側で検証する */
export const getProject = (id: string): Promise<unknown> =>
  request<unknown>(`/api/projects/${encodeURIComponent(id)}`)
