import type { Tokenizer, IpadicFeatures } from 'kuromoji'
import type { PosType, TokenForm, WordFrequency } from '../types'

const ALL_POS = new Set<PosType>(['名詞', '動詞', '形容詞', '副詞'])
const NOISE_POS_DETAILS = new Set(['非自立', '代名詞', '数', '接尾'])

export const normalizeToken = (token: string): string => {
  return token.normalize('NFKC').toLocaleLowerCase('ja-JP')
}

const isNoiseNoun = (token: IpadicFeatures): boolean => {
  if (token.pos !== '名詞') return false
  return NOISE_POS_DETAILS.has(token.pos_detail_1) || NOISE_POS_DETAILS.has(token.pos_detail_2)
}

const isCompoundNounToken = (token: IpadicFeatures, excludeNoisePos: boolean): boolean => {
  if (token.pos !== '名詞') return false
  if (excludeNoisePos && isNoiseNoun(token)) return false
  return true
}

const tokenText = (token: IpadicFeatures, tokenForm: TokenForm): string => {
  if (tokenForm === 'surface') return token.surface_form
  if (token.basic_form && token.basic_form !== '*') return token.basic_form
  return token.surface_form
}

/** 解析結果の1語。品詞は Kuromoji の pos（欧文などの未知語も名詞になる） */
export interface TextToken {
  text: string
  pos: string
}

export interface TokenizeOptions {
  enabledPos?: PosType[]
  excludeNoisePos?: boolean
  compoundNouns?: boolean
  compoundMaxLength?: number
  tokenForm?: TokenForm
  /** 互換のために残している。最小文字数は aggregateFrequencies 側で適用するので tokenizeText は参照しない */
  minTokenLength?: number
}

/** 欧文（ラテン文字・ギリシャ文字・キリル文字）の文字を含むか */
const WESTERN_LETTER = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u
/** 文字・数字・結合記号のいずれかを含むか。含まなければ記号だけの語 */
const HAS_WORD_CHAR = /[\p{L}\p{N}\p{M}]/u
/** 語の前後に付いた句読点・記号 */
const EDGE_SYMBOLS = /^[^\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]+$/gu
/** 欧文の語を構成する断片（Kuromoji は英単語を未知語として切り出し、数字は別トークンになる） */
const WESTERN_PIECE = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Nd}]+$/u
const APOSTROPHES = new Set(["'", '’'])
const HYPHENS = new Set(['-', '‐', '‑'])

const isAdjacent = (left: IpadicFeatures, right: IpadicFeatures): boolean =>
  left.word_position + left.surface_form.length === right.word_position

const isWesternPiece = (token: IpadicFeatures): boolean =>
  token.pos === '名詞' && WESTERN_PIECE.test(token.surface_form)

/**
 * Kuromoji は "don't" を don / ' / t に、"state-of-the-art" を state / - / of / - / the / - / art に、
 * "COVID-19" を COVID / - / 19 に分ける。隣り合う断片を1つの語に戻す。
 * 語中のアポストロフィ・ハイフンは保ち（アポストロフィは ' に、ハイフンは - にそろえる）、
 * 欧文の文字を含まない並び（日付 2020-01-05 など）は触らない。
 */
const mergeWesternWords = (tokens: IpadicFeatures[]): IpadicFeatures[] => {
  const result: IpadicFeatures[] = []
  let index = 0
  while (index < tokens.length) {
    const first = tokens[index]
    if (!isWesternPiece(first)) {
      result.push(first)
      index += 1
      continue
    }

    let text = first.surface_form
    let cursor = index + 1
    while (cursor < tokens.length) {
      const previous = tokens[cursor - 1]
      const current = tokens[cursor]
      if (isWesternPiece(current) && isAdjacent(previous, current)) {
        text += current.surface_form
        cursor += 1
        continue
      }
      const following = tokens[cursor + 1]
      const isConnector = APOSTROPHES.has(current.surface_form) || HYPHENS.has(current.surface_form)
      if (
        isConnector
        && following
        && isWesternPiece(following)
        && isAdjacent(previous, current)
        && isAdjacent(current, following)
      ) {
        text += (APOSTROPHES.has(current.surface_form) ? "'" : '-') + following.surface_form
        cursor += 2
        continue
      }
      break
    }

    if (cursor - index === 1 || !WESTERN_LETTER.test(text)) {
      result.push(...tokens.slice(index, cursor))
    } else {
      result.push({
        ...first,
        surface_form: text,
        pos: '名詞',
        pos_detail_1: '一般',
        pos_detail_2: '*',
        pos_detail_3: '*',
        basic_form: '*',
      })
    }
    index = cursor
  }
  return result
}

/** 句読点・記号だけの名詞（Kuromoji は半角の . , ( ) - なども名詞として返す） */
const isSymbolOnlyToken = (token: IpadicFeatures): boolean => !HAS_WORD_CHAR.test(token.surface_form)

const hasWesternLetter = (token: IpadicFeatures): boolean => WESTERN_LETTER.test(token.surface_form)

/** 欧文の語は前後の句読点・記号を取り除く。日本語の語はそのまま */
const trimWesternEdges = (text: string): string =>
  WESTERN_LETTER.test(text) ? text.replace(EDGE_SYMBOLS, '') : text

/**
 * 複合名詞の候補を、欧文の語と記号が混ざっているときだけ記号の位置で分ける。
 * ("easier" + "." が "easier." になるのを防ぐ。日本語だけの候補は従来どおり結合する)
 */
const splitGroupAtSymbols = (group: IpadicFeatures[]): IpadicFeatures[][] => {
  if (!group.some(hasWesternLetter) || !group.some(isSymbolOnlyToken)) return [group]
  const parts: IpadicFeatures[][] = []
  let current: IpadicFeatures[] = []
  for (const token of group) {
    if (isSymbolOnlyToken(token)) {
      if (current.length > 0) parts.push(current)
      current = []
    } else {
      current.push(token)
    }
  }
  if (current.length > 0) parts.push(current)
  return parts
}

/**
 * 形態素解析する。品詞フィルタ・複合名詞の結合・基本形/表層形・正規化までを行い、
 * ストップワード・最小文字数・最低出現回数・最大語数・語の結合には依存しない
 * （それらは aggregateFrequencies で適用する）。
 */
export const tokenizeText = (
  text: string,
  tokenizer: Tokenizer<IpadicFeatures>,
  options: TokenizeOptions = {},
): TextToken[] => {
  const enabledPos = new Set((options.enabledPos ?? ['名詞']).filter((pos) => ALL_POS.has(pos)))
  if (enabledPos.size === 0) enabledPos.add('名詞')
  const excludeNoisePos = options.excludeNoisePos ?? true
  const compoundNouns = options.compoundNouns ?? true
  const compoundMaxLength = Math.min(4, Math.max(2, options.compoundMaxLength ?? 3))
  const tokenForm = options.tokenForm ?? 'basic'
  if (!text.trim()) return []
  const rawTokens = mergeWesternWords(tokenizer.tokenize(text))
  const result: TextToken[] = []

  const push = (raw: string, pos: string) => {
    const normalized = trimWesternEdges(normalizeToken(raw.trim()))
    if (!HAS_WORD_CHAR.test(normalized)) return
    result.push({ text: normalized, pos })
  }

  let index = 0
  while (index < rawTokens.length) {
    const token = rawTokens[index]

    if (compoundNouns && enabledPos.has('名詞') && isCompoundNounToken(token, excludeNoisePos)) {
      const group = [token]
      let cursor = index + 1
      while (
        cursor < rawTokens.length
        && group.length < compoundMaxLength
        && isCompoundNounToken(rawTokens[cursor], excludeNoisePos)
      ) {
        group.push(rawTokens[cursor])
        cursor += 1
      }

      if (group.length >= 2) {
        for (const part of splitGroupAtSymbols(group)) {
          if (part.length >= 2) {
            push(part.map((item) => item.surface_form).join(''), '名詞')
          } else {
            push(tokenText(part[0], tokenForm), '名詞')
          }
        }
        index = cursor
        continue
      }
    }

    if (enabledPos.has(token.pos as PosType)) {
      if (token.pos === '名詞' && excludeNoisePos && isNoiseNoun(token)) {
        index += 1
        continue
      }
      push(tokenText(token, tokenForm), token.pos as string)
    }

    index += 1
  }

  return result
}

const applyMerges = (
  words: WordFrequency[],
  merges?: Record<string, string>,
): WordFrequency[] => {
  if (!merges || Object.keys(merges).length === 0) return words

  const resolveTarget = (text: string): string => {
    const seen = new Set<string>()
    let current = text
    while (merges[current] && !seen.has(current)) {
      seen.add(current)
      current = merges[current]
    }
    return current
  }

  const counts = new Map<string, WordFrequency>()
  for (const word of words) {
    const target = resolveTarget(word.text)
    const existing = counts.get(target)
    if (existing) {
      existing.value += word.value
    } else {
      counts.set(target, { ...word, text: target })
    }
  }
  return Array.from(counts.values())
}

export interface AggregateOptions {
  stopwords: Set<string>
  maxWords: number
  minTokenLength?: number
  minFrequency?: number
  wordMerges?: Record<string, string>
}

const shouldSkipToken = (token: string, stopwords: Set<string>, minTokenLength: number): boolean => {
  if (!token) return true
  if (token.length < minTokenLength) return true
  if (stopwords.has(token)) return true
  if (/^\d+$/.test(token)) return true
  return false
}

/**
 * tokenizeText の結果を集計する。ストップワードの除外、最小文字数、数字だけの語の除外、
 * 頻度の集計、語の結合、最低出現回数、並べ替え、最大語数での打ち切りを行う。
 */
export const aggregateFrequencies = (
  tokens: TextToken[],
  { stopwords, maxWords, minTokenLength = 2, minFrequency = 1, wordMerges }: AggregateOptions,
): WordFrequency[] => {
  const counts = new Map<string, { value: number; pos: string }>()
  for (const token of tokens) {
    if (shouldSkipToken(token.text, stopwords, minTokenLength)) continue
    const existing = counts.get(token.text)
    if (existing) {
      existing.value += 1
    } else {
      counts.set(token.text, { value: 1, pos: token.pos })
    }
  }

  const merged = applyMerges(
    Array.from(counts.entries()).map(([word, { value, pos }]) => ({ text: word, value, pos })),
    wordMerges,
  )

  return merged
    .filter((word) => word.value >= minFrequency && !stopwords.has(word.text))
    .sort((a, b) => b.value - a.value || a.text.localeCompare(b.text, 'ja'))
    .slice(0, maxWords)
}

interface FrequencyOptions extends TokenizeOptions {
  text: string
  tokenizer: Tokenizer<IpadicFeatures> | null
  stopwords: Set<string>
  maxWords: number
  minFrequency?: number
  wordMerges?: Record<string, string>
}

export const computeWordFrequencies = ({
  text,
  tokenizer,
  stopwords,
  maxWords,
  minTokenLength = 2,
  enabledPos,
  excludeNoisePos,
  compoundNouns,
  compoundMaxLength,
  tokenForm,
  minFrequency = 1,
  wordMerges,
}: FrequencyOptions): WordFrequency[] => {
  if (!text.trim() || !tokenizer) return []

  const tokens = tokenizeText(text, tokenizer, {
    enabledPos,
    excludeNoisePos,
    compoundNouns,
    compoundMaxLength,
    tokenForm,
  })

  return aggregateFrequencies(tokens, { stopwords, maxWords, minTokenLength, minFrequency, wordMerges })
}

export const parseStopwords = (rawStopwords: string): string[] => {
  const candidates = rawStopwords
    .split(/\r?\n|,|，|、/u)
    .map((word) => normalizeToken(word.trim()))
    .filter(Boolean)

  return Array.from(new Set(candidates))
}

const parseCsvLine = (line: string): string[] => {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }
    if (!inQuotes && (char === ',' || char === '\t')) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  cells.push(current.trim())
  return cells
}

const HEADER_WORDS = new Set(['word', '単語', '語', 'text', 'token', 'frequency', 'freq', '頻度', 'count', 'pos', '品詞'])

export const looksLikeFrequencyTable = (raw: string): boolean => {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length < 2) return false
  const first = parseCsvLine(lines[0])
  if (first.length < 2) return false
  if (HEADER_WORDS.has(first[0].toLowerCase()) && HEADER_WORDS.has(first[1].toLowerCase())) return true
  const second = Number(first[1].replace(/,/g, ''))
  return Number.isFinite(second)
}

export const parseFrequencyTable = (
  raw: string,
  options: {
    stopwords?: Set<string>
    maxWords?: number
    minFrequency?: number
    wordMerges?: Record<string, string>
  } = {},
): WordFrequency[] => {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (!lines.length) return []

  const firstCells = parseCsvLine(lines[0])
  const hasHeader = firstCells.length >= 2 && HEADER_WORDS.has(firstCells[0].toLowerCase())
  const dataLines = hasHeader ? lines.slice(1) : lines
  const stopwords = options.stopwords ?? new Set<string>()
  const minFrequency = options.minFrequency ?? 1
  const maxWords = options.maxWords ?? 400

  const counts = new Map<string, WordFrequency>()
  for (const line of dataLines) {
    const cells = parseCsvLine(line)
    if (cells.length < 2) continue
    const text = normalizeToken(cells[0])
    const value = Number(cells[1].replace(/,/g, ''))
    if (!text || !Number.isFinite(value) || value <= 0) continue
    if (stopwords.has(text)) continue
    const pos = cells[2] || '名詞'
    const existing = counts.get(text)
    if (existing) {
      existing.value += value
    } else {
      counts.set(text, { text, value, pos })
    }
  }

  return applyMerges(Array.from(counts.values()), options.wordMerges)
    .filter((word) => word.value >= minFrequency)
    .sort((a, b) => b.value - a.value || a.text.localeCompare(b.text, 'ja'))
    .slice(0, maxWords)
}

export const addStopword = (stopwordsText: string, word: string): string => {
  const normalized = normalizeToken(word)
  if (!normalized) return stopwordsText
  const existing = new Set(parseStopwords(stopwordsText))
  if (existing.has(normalized)) return stopwordsText
  const trimmed = stopwordsText.trimEnd()
  return trimmed ? `${trimmed}\n${normalized}` : normalized
}
