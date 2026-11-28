import { createContext } from 'react'
import type { Locale, TranslationKey } from './translations'

export type TranslateFn = (key: TranslationKey, vars?: Record<string, string | number>) => string

export interface I18nContextValue {
  locale: Locale
  t: TranslateFn
}

export const I18nContext = createContext<I18nContextValue | null>(null)
