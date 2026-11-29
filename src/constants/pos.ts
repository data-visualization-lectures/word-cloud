import type { TranslationKey } from '../i18n'
import type { PosType } from '../types'

export const POS_LABEL_KEYS: Record<PosType, TranslationKey> = {
  名詞: 'controls.posNoun',
  動詞: 'controls.posVerb',
  形容詞: 'controls.posAdj',
  副詞: 'controls.posAdv',
}
