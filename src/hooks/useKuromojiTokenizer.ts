import { useEffect, useState } from 'react'
import type { Tokenizer, IpadicFeatures } from 'kuromoji'

const withBasePath = (path: string) => {
  const base = import.meta.env.BASE_URL ?? '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const normalizedPath = path.replace(/^\//, '')
  return `${normalizedBase}${normalizedPath}`
}

const KUROMOJI_SCRIPT_SRC = withBasePath('vendor/kuromoji/kuromoji.js')
const KUROMOJI_SCRIPT_ID = 'kuromoji-script'
const KUROMOJI_DICT_PATH = withBasePath('vendor/kuromoji/dict/')

/** 画面に出してよい辞書読み込みエラー（翻訳キー）。元のエラーの文言は画面に出さない */
export type KuromojiErrorKey =
  | 'kuromoji.scriptFailed'
  | 'kuromoji.scriptNotLoaded'
  | 'kuromoji.dictFailed'
  | 'kuromoji.loadFailed'

type KuromojiTokenizer = Tokenizer<IpadicFeatures>

class KuromojiLoadError extends Error {
  key: KuromojiErrorKey
  constructor(key: KuromojiErrorKey, cause?: unknown) {
    super(key, { cause })
    this.name = 'KuromojiLoadError'
    this.key = key
  }
}

let scriptPromise: Promise<void> | null = null

const ensureKuromojiScript = (): Promise<void> => {
  if (window.kuromoji) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  const promise = new Promise<void>((resolve, reject) => {
    let script = document.getElementById(KUROMOJI_SCRIPT_ID) as HTMLScriptElement | null

    if (script?.dataset.loaded === 'true') {
      resolve()
      return
    }

    const handleLoad = () => {
      if (script) script.dataset.loaded = 'true'
      resolve()
    }

    const handleError = () => {
      // 失敗した script タグを残すと、再試行時に load / error が二度と来なくなる
      script?.remove()
      reject(new KuromojiLoadError('kuromoji.scriptFailed', KUROMOJI_SCRIPT_SRC))
    }

    if (!script) {
      script = document.createElement('script')
      script.id = KUROMOJI_SCRIPT_ID
      script.src = KUROMOJI_SCRIPT_SRC
      script.async = true
      script.addEventListener('load', handleLoad, { once: true })
      script.addEventListener('error', handleError, { once: true })
      document.head.appendChild(script)
    } else {
      script.addEventListener('load', handleLoad, { once: true })
      script.addEventListener('error', handleError, { once: true })
    }
  })

  scriptPromise = promise
  // 失敗したら次回の呼び出しでやり直せるようにする
  promise.catch(() => {
    if (scriptPromise === promise) scriptPromise = null
  })
  return promise
}

const buildTokenizer = (): Promise<KuromojiTokenizer> =>
  new Promise((resolve, reject) => {
    const kuromojiLib = window.kuromoji
    if (!kuromojiLib) {
      reject(new KuromojiLoadError('kuromoji.scriptNotLoaded'))
      return
    }
    kuromojiLib.builder({ dicPath: KUROMOJI_DICT_PATH }).build((err, tokenizer) => {
      if (err || !tokenizer) {
        reject(new KuromojiLoadError('kuromoji.dictFailed', err))
        return
      }
      resolve(tokenizer)
    })
  })

// 構築中・構築済みの tokenizer を共有する（開発時の StrictMode でも辞書を二重に構築しない）
let tokenizerPromise: Promise<KuromojiTokenizer> | null = null
let loadedTokenizer: KuromojiTokenizer | null = null

const loadTokenizer = (): Promise<KuromojiTokenizer> => {
  if (tokenizerPromise) return tokenizerPromise

  const promise = ensureKuromojiScript()
    .then(buildTokenizer)
    .then((tokenizer) => {
      loadedTokenizer = tokenizer
      return tokenizer
    })
    .catch((err: unknown) => {
      console.error('[useKuromojiTokenizer] failed to load kuromoji', err)
      // 失敗は共有せず、次にフックが使われたときにやり直せるようにする
      if (tokenizerPromise === promise) tokenizerPromise = null
      throw err
    })
  tokenizerPromise = promise
  return promise
}

interface KuromojiState {
  tokenizer: KuromojiTokenizer | null
  loading: boolean
  error: KuromojiErrorKey | null
}

export const useKuromojiTokenizer = (): KuromojiState => {
  const [tokenizer, setTokenizer] = useState<KuromojiTokenizer | null>(() => loadedTokenizer)
  const [error, setError] = useState<KuromojiErrorKey | null>(null)

  useEffect(() => {
    let isMounted = true

    loadTokenizer()
      .then((loaded) => {
        if (isMounted) setTokenizer(loaded)
      })
      .catch((err: unknown) => {
        if (!isMounted) return
        setError(err instanceof KuromojiLoadError ? err.key : 'kuromoji.loadFailed')
      })

    return () => {
      isMounted = false
    }
  }, [])

  return { tokenizer, loading: !tokenizer && !error, error }
}
