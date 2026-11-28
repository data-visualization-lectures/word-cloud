import { useEffect, useMemo, type ReactNode } from 'react'
import { I18nContext, type I18nContextValue } from './I18nContext'
import { translate } from './translate'
import type { Locale } from './translations'

function detectLocale(): Locale {
  const params = new URLSearchParams(window.location.search)
  const fromQuery = params.get('lang')
  if (fromQuery === 'ja' || fromQuery === 'en') return fromQuery
  return navigator.language.startsWith('ja') ? 'ja' : 'en'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useMemo(() => detectLocale(), [])

  const value = useMemo<I18nContextValue>(
    () => ({ locale, t: (key, vars) => translate(locale, key, vars) }),
    [locale],
  )

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
