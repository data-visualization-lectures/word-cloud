import translations, { type Locale, type TranslationKey } from './translations'

/**
 * 翻訳キーを文言に変換する。{name} 形式のプレースホルダーは vars で置き換える。
 * 定義にないキー（実行時に型の保証をすり抜けた文字列など）は、例外にせずキー文字列をそのまま返す。
 */
export function translate(
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  if (!Object.hasOwn(translations, key)) return key
  let str: string = translations[key][locale]
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v))
    }
  }
  return str
}
