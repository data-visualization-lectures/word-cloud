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
/** 語を「前の記号 / 本体 / 後ろの記号」に分ける（前後の句読点・記号を取り除くために使う） */
const EDGE_SYMBOLS_PATTERN = /^([^\p{L}\p{N}\p{M}]*)(.*?)([^\p{L}\p{N}\p{M}]*)$/su
/** 欧文の語を構成する断片（Kuromoji は英単語を未知語として切り出し、数字は別トークンになる） */
const WESTERN_PIECE = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Nd}]+$/u
const APOSTROPHES = new Set(["'", '’'])
const HYPHENS = new Set(['-', '‐', '‑'])

/**
 * 欧文の文字・数字に空白なしで挟まれていれば語の一部とみなす記号
 * （Node.js, TCP/IP, AT&T, R&D, snake_case, a+b）。全角は NFKC で半角にそろえて判定する。
 * これらを含む語は、隣の日本語の語とは複合名詞として連結しない。
 */
const WESTERN_INNER_SYMBOLS = new Set(['+', '#', '.', '/', '&', '_'])
/** 欧文の語の直後に空白なしで続けば語末に保つ記号（C++, C#）。. / & _ は文末の句読点・区切りなので保たない */
const WESTERN_TRAILING_SYMBOLS = new Set(['+', '#'])
/** 欧文の語の直前に空白なしで置かれていれば語頭に保つ記号（.NET, .gitignore）。# や @ は付けない */
const WESTERN_LEADING_SYMBOLS = new Set(['.'])
/** WESTERN_INNER_SYMBOLS のいずれかを含むか（正規化後の文字列に対して使う） */
const HAS_INNER_SYMBOL = /[+#./&_]/

const normalizeSymbol = (surface: string): string => surface.normalize('NFKC')

/** 句読点・記号だけのトークン（Kuromoji は半角の . , ( ) - なども名詞として返す。全角は 記号 になる） */
const isSymbolOnlyToken = (token: IpadicFeatures): boolean => !HAS_WORD_CHAR.test(token.surface_form)

/** 記号を含む欧文の語（c++, tcp/ip, ＡＴ＆Ｔ）か */
const isWesternWordWithSymbol = (token: IpadicFeatures): boolean => {
  const text = normalizeSymbol(token.surface_form)
  return WESTERN_LETTER.test(text) && HAS_INNER_SYMBOL.test(text)
}

const isCompoundNounToken = (token: IpadicFeatures, excludeNoisePos: boolean): boolean => {
  if (token.pos !== '名詞') return false
  // 記号だけの名詞は複合名詞を切る位置。記号自体は語に含めない（分析,データ → 分析 / データ）
  if (isSymbolOnlyToken(token)) return false
  // 記号を含む欧文の語（c++, tcp/ip）は隣の日本語の語と連結しない
  if (isWesternWordWithSymbol(token)) return false
  if (excludeNoisePos && isNoiseNoun(token)) return false
  return true
}

/** Kuromoji の word_position は UTF-16 ではなくコードポイント単位 */
const codePointLength = (text: string): number => Array.from(text).length

const isAdjacent = (left: IpadicFeatures, right: IpadicFeatures): boolean =>
  left.word_position + codePointLength(left.surface_form) === right.word_position

const isWesternPiece = (token: IpadicFeatures): boolean =>
  (token.pos === '名詞' || (token.pos === '記号' && token.pos_detail_1 === 'アルファベット'))
  && WESTERN_PIECE.test(token.surface_form)

/** 複数文字の記号だけのトークン（"++)" "#." "://"）を1文字ずつに分け、語との隣接を1文字単位で判定できるようにする */
const splitSymbolTokens = (tokens: IpadicFeatures[]): IpadicFeatures[] =>
  tokens.flatMap((token) => {
    const chars = Array.from(token.surface_form)
    if (chars.length < 2 || !isSymbolOnlyToken(token)) return [token]
    return chars.map((char, offset) => ({ ...token, surface_form: char, word_position: token.word_position + offset }))
  })

/** tokens[index] が、直後の欧文の語に空白なしで付く語頭の記号（.NET の .）か */
const isLeadingSymbol = (tokens: IpadicFeatures[], index: number): boolean => {
  const token = tokens[index]
  const next = tokens[index + 1]
  if (!WESTERN_LEADING_SYMBOLS.has(normalizeSymbol(token.surface_form))) return false
  if (!next || !isWesternPiece(next) || !isAdjacent(token, next)) return false
  // "end...Next" のように . が連なる中の最後の1つは語頭とみなさない
  const previous = tokens[index - 1]
  if (previous && isAdjacent(previous, token) && WESTERN_LEADING_SYMBOLS.has(normalizeSymbol(previous.surface_form))) {
    return false
  }
  return true
}

/**
 * Kuromoji は "don't" を don / ' / t に、"state-of-the-art" を state / - / of / - / the / - / art に、
 * "COVID-19" を COVID / - / 19 に、"Node.js" を Node / . / js に、"C++" を C / ++ に分ける。
 * 空白なしで隣り合う断片を1つの語に戻す。
 * - 語中のアポストロフィ・ハイフンは保つ（アポストロフィは ' に、ハイフンは - にそろえる）
 * - 語中の WESTERN_INNER_SYMBOLS は、両側が欧文の文字・数字のときだけ保つ
 * - 語末の WESTERN_TRAILING_SYMBOLS（+ #）と語頭の WESTERN_LEADING_SYMBOLS（.）も保つ
 * 欧文の文字を含まない並び（日付 2020-01-05、数値 3.14 など）は触らない。
 */
const mergeWesternWords = (tokens: IpadicFeatures[]): IpadicFeatures[] => {
  const result: IpadicFeatures[] = []
  let index = 0
  while (index < tokens.length) {
    const first = tokens[index]
    const hasLeading = isLeadingSymbol(tokens, index)
    if (!hasLeading && !isWesternPiece(first)) {
      result.push(first)
      index += 1
      continue
    }

    let text = first.surface_form
    let cursor = index + 1
    if (hasLeading) {
      text += tokens[cursor].surface_form
      cursor += 1
    }
    while (cursor < tokens.length) {
      const previous = tokens[cursor - 1]
      const current = tokens[cursor]
      if (isWesternPiece(current) && isAdjacent(previous, current)) {
        text += current.surface_form
        cursor += 1
        continue
      }
      const following = tokens[cursor + 1]
      const isApostrophe = APOSTROPHES.has(current.surface_form)
      const isHyphen = HYPHENS.has(current.surface_form)
      const isInnerSymbol = WESTERN_INNER_SYMBOLS.has(normalizeSymbol(current.surface_form))
      if (
        (isApostrophe || isHyphen || isInnerSymbol)
        && following
        && isWesternPiece(following)
        && isAdjacent(previous, current)
        && isAdjacent(current, following)
      ) {
        text += (isApostrophe ? "'" : isHyphen ? '-' : current.surface_form) + following.surface_form
        cursor += 2
        continue
      }
      break
    }
    while (
      cursor < tokens.length
      && WESTERN_TRAILING_SYMBOLS.has(normalizeSymbol(tokens[cursor].surface_form))
      && isAdjacent(tokens[cursor - 1], tokens[cursor])
    ) {
      text += tokens[cursor].surface_form
      cursor += 1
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

/**
 * 欧文の語は前後の句読点・記号を取り除く。日本語の語はそのまま。
 * ただし C++ の語末の + # と .NET の語頭の . は語の一部として残す。
 */
const trimWesternEdges = (text: string): string => {
  if (!WESTERN_LETTER.test(text)) return text
  const match = EDGE_SYMBOLS_PATTERN.exec(text)
  if (!match) return text
  const [, leading, core, trailing] = match
  const keptLeading = WESTERN_LEADING_SYMBOLS.has(leading) ? leading : ''
  const trailingKept = Array.from(trailing).findIndex((char) => !WESTERN_TRAILING_SYMBOLS.has(char))
  const keptTrailing = trailingKept === -1 ? trailing : trailing.slice(0, trailingKept)
  return keptLeading + core + keptTrailing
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
  const rawTokens = mergeWesternWords(splitSymbolTokens(tokenizer.tokenize(text)))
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
        push(group.map((item) => item.surface_form).join(''), '名詞')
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
    // 結合先の語がストップワードなら除く（テキスト入力の集計と同じ扱い）
    .filter((word) => word.value >= minFrequency && !stopwords.has(word.text))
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
