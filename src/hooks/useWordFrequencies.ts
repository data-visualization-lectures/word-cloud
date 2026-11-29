import { useMemo } from 'react'
import type { IpadicFeatures, Tokenizer } from 'kuromoji'
import {
  aggregateFrequencies,
  parseFrequencyTable,
  parseStopwords,
  tokenizeText,
} from '../lib/textProcessing'
import type { InputMode, WordCloudSettings, WordFrequency } from '../types'

interface UseWordFrequenciesParams {
  /** 生成ボタンを押した時点のテキスト。未生成なら null */
  generatedText: string | null
  inputMode: InputMode
  tokenizer: Tokenizer<IpadicFeatures> | null
  stopwordsText: string
  wordMerges: Record<string, string>
  settings: WordCloudSettings
}

/**
 * テキスト（または頻度表）から語の頻度を求める。
 * 形態素解析と集計を別々にメモ化するので、語の除外・結合や語数の変更では全文を解析し直さない。
 */
export const useWordFrequencies = ({
  generatedText,
  inputMode,
  tokenizer,
  stopwordsText,
  wordMerges,
  settings,
}: UseWordFrequenciesParams): WordFrequency[] => {
  const { enabledPos, excludeNoisePos, compoundNouns, compoundMaxLength, tokenForm, maxWords, minFrequency } = settings

  const stopwords = useMemo(() => new Set(parseStopwords(stopwordsText)), [stopwordsText])

  const tokens = useMemo(() => {
    if (!generatedText || inputMode !== 'text' || !tokenizer) return []
    return tokenizeText(generatedText, tokenizer, {
      enabledPos,
      excludeNoisePos,
      compoundNouns,
      compoundMaxLength,
      tokenForm,
    })
  }, [generatedText, inputMode, tokenizer, enabledPos, excludeNoisePos, compoundNouns, compoundMaxLength, tokenForm])

  return useMemo(() => {
    if (!generatedText) return []
    if (inputMode === 'frequency') {
      return parseFrequencyTable(generatedText, { stopwords, maxWords, minFrequency, wordMerges })
    }
    return aggregateFrequencies(tokens, { stopwords, maxWords, minFrequency, wordMerges })
  }, [generatedText, inputMode, tokens, stopwords, maxWords, minFrequency, wordMerges])
}
