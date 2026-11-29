import kuromoji from 'kuromoji'
import type { IpadicFeatures, Tokenizer } from 'kuromoji'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_EN_STOPWORDS, DEFAULT_JA_STOPWORDS, DEFAULT_STOPWORDS_TEXT } from '../constants/stopwords'
import translations from '../i18n/translations'
import type { WordFrequency } from '../types'
import {
  addStopword,
  aggregateFrequencies,
  computeWordFrequencies,
  looksLikeFrequencyTable,
  normalizeToken,
  parseFrequencyTable,
  parseStopwords,
  tokenizeText,
} from './textProcessing'

let tokenizer: Tokenizer<IpadicFeatures>

beforeAll(async () => {
  tokenizer = await new Promise<Tokenizer<IpadicFeatures>>((resolve, reject) => {
    kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((error, built) => {
      if (error) reject(error)
      else resolve(built)
    })
  })
}, 60_000)

const JA_SAMPLE = translations.sampleText.ja
const JA_STOPWORDS = new Set(parseStopwords(DEFAULT_JA_STOPWORDS.join('\n')))

/** 比較しやすいよう「語:頻度:品詞」の文字列にそろえる */
const summarize = (words: WordFrequency[]): string[] =>
  words.map((word) => `${word.text}:${word.value}:${word.pos}`)

const EN_STOPWORDS = new Set(parseStopwords(DEFAULT_STOPWORDS_TEXT))

/** 既定のストップワード（日本語＋英語）で英文を集計し、語の一覧を返す */
const computeEn = (
  text: string,
  overrides: Partial<Parameters<typeof computeWordFrequencies>[0]> = {},
): string[] =>
  summarize(
    computeWordFrequencies({ text, tokenizer, stopwords: EN_STOPWORDS, maxWords: 400, ...overrides }),
  )

/** tokenizeText の出力を語だけの配列にする */
const tokenTexts = (text: string, options: Parameters<typeof tokenizeText>[2] = {}): string[] =>
  tokenizeText(text, tokenizer, options).map((token) => token.text)

const computeJa = (
  overrides: Partial<Parameters<typeof computeWordFrequencies>[0]> = {},
  text: string = JA_SAMPLE,
): string[] =>
  summarize(
    computeWordFrequencies({
      text,
      tokenizer,
      stopwords: JA_STOPWORDS,
      maxWords: 400,
      ...overrides,
    }),
  )

describe('normalizeToken', () => {
  it('NFKC 正規化と小文字化を行う', () => {
    expect(normalizeToken('ＷｏｒｄＣｌｏｕｄ')).toBe('wordcloud')
    expect(normalizeToken('ﾜｰﾄﾞ')).toBe('ワード')
    expect(normalizeToken('ABC')).toBe('abc')
    expect(normalizeToken('①')).toBe('1')
  })
})

describe('computeWordFrequencies（日本語の出力を固定する）', () => {
  it('入力が空、または tokenizer が無いときは空配列', () => {
    expect(computeJa({}, '  \n ')).toEqual([])
    expect(
      computeWordFrequencies({ text: JA_SAMPLE, tokenizer: null, stopwords: JA_STOPWORDS, maxWords: 10 }),
    ).toEqual([])
  })

  it('既定（名詞のみ・複合名詞あり・基本形）', () => {
    expect(computeJa()).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('複合名詞なし', () => {
    expect(computeJa({ compoundNouns: false })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ワード:3:名詞",
        "ストップ:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ:1:名詞",
        "バブル:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "印象:1:名詞",
        "解析:1:名詞",
        "傾向:1:名詞",
        "形態素:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "分析:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('全品詞・複合名詞あり・基本形', () => {
    expect(computeJa({ enabledPos: ['名詞', '動詞', '形容詞', '副詞'] })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "使う:4:動詞",
        "サイズ:3:名詞",
        "よく:3:副詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "書き出す:2:動詞",
        "小さい:2:形容詞",
        "色合い:2:名詞",
        "読む:2:動詞",
        "png:1:名詞",
        "svg:1:名詞",
        "あまり:1:副詞",
        "せる:1:動詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "まとめる:1:動詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "高い:1:形容詞",
        "合わせる:1:動詞",
        "載せる:1:動詞",
        "作り直す:1:動詞",
        "作る:1:動詞",
        "残る:1:動詞",
        "使える:1:動詞",
        "資料:1:名詞",
        "示せる:1:動詞",
        "取り出す:1:動詞",
        "収まる:1:動詞",
        "周囲:1:名詞",
        "拾う:1:動詞",
        "出る:1:動詞",
        "図解:1:名詞",
        "数える:1:動詞",
        "整える:1:動詞",
        "切り替える:1:動詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "増やす:1:動詞",
        "揃う:1:動詞",
        "大きい:1:形容詞",
        "置く:1:動詞",
        "中央:1:名詞",
        "眺める:1:動詞",
        "長い:1:形容詞",
        "低い:1:形容詞",
        "貼る:1:動詞",
        "伝える:1:動詞",
        "伝わる:1:動詞",
        "内容:1:名詞",
        "入れる:1:動詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "表す:1:動詞",
        "品詞:1:名詞",
        "付ける:1:動詞",
        "複合語:1:名詞",
        "分かる:1:動詞",
        "文章:1:名詞",
        "並ぶ:1:動詞",
        "偏り:1:名詞",
        "変わる:1:動詞",
        "名詞:1:名詞",
        "目立つ:1:動詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('全品詞・複合名詞なし・基本形', () => {
    expect(
      computeJa({ enabledPos: ['名詞', '動詞', '形容詞', '副詞'], compoundNouns: false }),
    ).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "使う:4:動詞",
        "サイズ:3:名詞",
        "よく:3:副詞",
        "ワード:3:名詞",
        "ストップ:2:名詞",
        "チャート:2:名詞",
        "書き出す:2:動詞",
        "小さい:2:形容詞",
        "色合い:2:名詞",
        "読む:2:動詞",
        "png:1:名詞",
        "svg:1:名詞",
        "あまり:1:副詞",
        "せる:1:動詞",
        "タイトル:1:名詞",
        "データ:1:名詞",
        "バブル:1:名詞",
        "フォント:1:名詞",
        "まとめる:1:動詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "印象:1:名詞",
        "解析:1:名詞",
        "傾向:1:名詞",
        "形態素:1:名詞",
        "語彙:1:名詞",
        "高い:1:形容詞",
        "合わせる:1:動詞",
        "載せる:1:動詞",
        "作り直す:1:動詞",
        "作る:1:動詞",
        "残る:1:動詞",
        "使える:1:動詞",
        "資料:1:名詞",
        "示せる:1:動詞",
        "取り出す:1:動詞",
        "収まる:1:動詞",
        "周囲:1:名詞",
        "拾う:1:動詞",
        "出る:1:動詞",
        "図解:1:名詞",
        "数える:1:動詞",
        "整える:1:動詞",
        "切り替える:1:動詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "増やす:1:動詞",
        "揃う:1:動詞",
        "大きい:1:形容詞",
        "置く:1:動詞",
        "中央:1:名詞",
        "眺める:1:動詞",
        "長い:1:形容詞",
        "低い:1:形容詞",
        "貼る:1:動詞",
        "伝える:1:動詞",
        "伝わる:1:動詞",
        "内容:1:名詞",
        "入れる:1:動詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "表す:1:動詞",
        "品詞:1:名詞",
        "付ける:1:動詞",
        "複合語:1:名詞",
        "分かる:1:動詞",
        "分析:1:名詞",
        "文章:1:名詞",
        "並ぶ:1:動詞",
        "偏り:1:名詞",
        "変わる:1:動詞",
        "名詞:1:名詞",
        "目立つ:1:動詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('全品詞・複合名詞なし・表層形', () => {
    expect(
      computeJa({
        enabledPos: ['名詞', '動詞', '形容詞', '副詞'],
        compoundNouns: false,
        tokenForm: 'surface',
      }),
    ).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "やすく:4:形容詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "よく:3:副詞",
        "ワード:3:名詞",
        "使わ:3:動詞",
        "ストップ:2:名詞",
        "チャート:2:名詞",
        "小さく:2:形容詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "あまり:1:副詞",
        "あり:1:動詞",
        "タイトル:1:名詞",
        "データ:1:名詞",
        "バブル:1:名詞",
        "フォント:1:名詞",
        "まとめ:1:動詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "印象:1:名詞",
        "解析:1:名詞",
        "傾向:1:名詞",
        "形態素:1:名詞",
        "語彙:1:名詞",
        "高い:1:形容詞",
        "合わせる:1:動詞",
        "載せ:1:動詞",
        "作り直す:1:動詞",
        "作る:1:動詞",
        "残り:1:動詞",
        "使い:1:動詞",
        "使え:1:動詞",
        "資料:1:名詞",
        "示せ:1:動詞",
        "取り出し:1:動詞",
        "収まり:1:動詞",
        "周囲:1:名詞",
        "拾っ:1:動詞",
        "書き出し:1:動詞",
        "書き出せ:1:動詞",
        "図解:1:名詞",
        "数える:1:動詞",
        "整えれ:1:動詞",
        "切り替える:1:動詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "増やす:1:動詞",
        "揃い:1:動詞",
        "大きく:1:形容詞",
        "置け:1:動詞",
        "中央:1:名詞",
        "眺め:1:動詞",
        "長い:1:形容詞",
        "低い:1:形容詞",
        "貼り:1:動詞",
        "伝える:1:動詞",
        "伝わり:1:動詞",
        "読ま:1:動詞",
        "読み:1:動詞",
        "内容:1:名詞",
        "入れる:1:動詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "表す:1:動詞",
        "品詞:1:名詞",
        "付け:1:動詞",
        "複合語:1:名詞",
        "分かり:1:動詞",
        "分析:1:名詞",
        "文章:1:名詞",
        "並び:1:動詞",
        "偏り:1:名詞",
        "変わり:1:動詞",
        "名詞:1:名詞",
        "目立ち:1:動詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('動詞のみ・基本形と表層形で語が変わる', () => {
    const basic = computeJa({ enabledPos: ['動詞'], tokenForm: 'basic' })
    const surface = computeJa({ enabledPos: ['動詞'], tokenForm: 'surface' })
    expect(basic).toMatchInlineSnapshot(`
      [
        "使う:4:動詞",
        "書き出す:2:動詞",
        "読む:2:動詞",
        "せる:1:動詞",
        "まとめる:1:動詞",
        "合わせる:1:動詞",
        "載せる:1:動詞",
        "作り直す:1:動詞",
        "作る:1:動詞",
        "残る:1:動詞",
        "使える:1:動詞",
        "示せる:1:動詞",
        "取り出す:1:動詞",
        "収まる:1:動詞",
        "拾う:1:動詞",
        "出る:1:動詞",
        "数える:1:動詞",
        "整える:1:動詞",
        "切り替える:1:動詞",
        "増やす:1:動詞",
        "揃う:1:動詞",
        "置く:1:動詞",
        "眺める:1:動詞",
        "貼る:1:動詞",
        "伝える:1:動詞",
        "伝わる:1:動詞",
        "入れる:1:動詞",
        "表す:1:動詞",
        "付ける:1:動詞",
        "分かる:1:動詞",
        "並ぶ:1:動詞",
        "変わる:1:動詞",
        "目立つ:1:動詞",
      ]
    `)
    expect(surface).toMatchInlineSnapshot(`
      [
        "使わ:3:動詞",
        "あり:1:動詞",
        "まとめ:1:動詞",
        "合わせる:1:動詞",
        "載せ:1:動詞",
        "作り直す:1:動詞",
        "作る:1:動詞",
        "残り:1:動詞",
        "使い:1:動詞",
        "使え:1:動詞",
        "示せ:1:動詞",
        "取り出し:1:動詞",
        "収まり:1:動詞",
        "拾っ:1:動詞",
        "書き出し:1:動詞",
        "書き出せ:1:動詞",
        "数える:1:動詞",
        "整えれ:1:動詞",
        "切り替える:1:動詞",
        "増やす:1:動詞",
        "揃い:1:動詞",
        "置け:1:動詞",
        "眺め:1:動詞",
        "貼り:1:動詞",
        "伝える:1:動詞",
        "伝わり:1:動詞",
        "読ま:1:動詞",
        "読み:1:動詞",
        "入れる:1:動詞",
        "表す:1:動詞",
        "付け:1:動詞",
        "分かり:1:動詞",
        "並び:1:動詞",
        "変わり:1:動詞",
        "目立ち:1:動詞",
      ]
    `)
  })

  it('ノイズ品詞（非自立・代名詞・数・接尾）を除外しない', () => {
    expect(computeJa({ excludeNoisePos: false })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "1枚:1:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "何度:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('複合名詞の最大連結数 2 と 4', () => {
    expect(computeJa({ compoundMaxLength: 2 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
    expect(computeJa({ compoundMaxLength: 4 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('最小文字数 1 と 3', () => {
    expect(computeJa({ minTokenLength: 1 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "語:6:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "円:1:名詞",
        "気:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
    expect(computeJa({ minTokenLength: 3 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "形態素解析:1:名詞",
        "選び方:1:名詞",
        "複合語:1:名詞",
      ]
    `)
  })

  it('最低出現回数と最大語数', () => {
    expect(computeJa({ minFrequency: 3 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
      ]
    `)
    expect(computeJa({ maxWords: 5 })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
      ]
    `)
  })

  it('ストップワードが複合名詞の候補に一致すると、その複合名詞は丸ごと捨てられる', () => {
    const base = computeJa()
    const withStop = computeJa({ stopwords: new Set([...JA_STOPWORDS, 'ワードクラウド']) })
    expect(base.some((line) => line.startsWith('ワードクラウド:'))).toBe(true)
    expect(withStop.some((line) => line.startsWith('ワードクラウド:'))).toBe(false)
    expect(withStop).toMatchInlineSnapshot(`
      [
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('構成語（単独）のストップワードは複合名詞の語に影響しない', () => {
    expect(computeJa({ stopwords: new Set([...JA_STOPWORDS, 'クラウド']) })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "スライド:4:名詞",
        "レポート:4:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('語の結合（連鎖、結合先がストップワード）', () => {
    expect(computeJa({ wordMerges: { レポート: 'スライド' } })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "スライド:8:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
    expect(computeJa({ wordMerges: { レポート: 'スライド', スライド: '資料' } })).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "資料:9:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
    expect(
      computeJa({
        wordMerges: { レポート: 'スライド' },
        stopwords: new Set([...JA_STOPWORDS, 'スライド']),
      }),
    ).toMatchInlineSnapshot(`
      [
        "ワードクラウド:12:名詞",
        "頻度:7:名詞",
        "テキスト:5:名詞",
        "サイズ:3:名詞",
        "ストップワード:2:名詞",
        "チャート:2:名詞",
        "色合い:2:名詞",
        "png:1:名詞",
        "svg:1:名詞",
        "タイトル:1:名詞",
        "データ分析:1:名詞",
        "フォント:1:名詞",
        "メッセージ:1:名詞",
        "レイアウト:1:名詞",
        "ワードバブル:1:名詞",
        "印象:1:名詞",
        "傾向:1:名詞",
        "形態素解析:1:名詞",
        "語彙:1:名詞",
        "資料:1:名詞",
        "周囲:1:名詞",
        "図解:1:名詞",
        "選び方:1:名詞",
        "全体:1:名詞",
        "中央:1:名詞",
        "内容:1:名詞",
        "配置:1:名詞",
        "比較:1:名詞",
        "品詞:1:名詞",
        "複合語:1:名詞",
        "文章:1:名詞",
        "偏り:1:名詞",
        "名詞:1:名詞",
        "余白:1:名詞",
        "要点:1:名詞",
        "要約:1:名詞",
        "流れ:1:名詞",
      ]
    `)
  })

  it('同点は localeCompare(ja) 順', () => {
    const lines = computeJa({ compoundNouns: false })
    const sorted = [...lines].sort((a, b) => {
      const [textA, valueA] = a.split(':')
      const [textB, valueB] = b.split(':')
      return Number(valueB) - Number(valueA) || textA.localeCompare(textB, 'ja')
    })
    expect(lines).toEqual(sorted)
  })

  it('英単語が混ざる日本語文（SVG や PNG）', () => {
    expect(computeJa({}, 'SVGやPNGで書き出せば、レポートにも収まります。SVGはベクター形式です。')).toMatchInlineSnapshot(`
      [
        "svg:2:名詞",
        "png:1:名詞",
        "ベクター形式:1:名詞",
        "レポート:1:名詞",
      ]
    `)
  })

  it('記号だけのトークンは日本語の複合名詞を切り、記号は語に含めない', () => {
    expect(computeJa({}, '分析,データを(テスト)する。分析,データも使う。')).toMatchInlineSnapshot(`
      [
        "データ:2:名詞",
        "分析:2:名詞",
        "テスト:1:名詞",
      ]
    `)
  })
})

describe('parseStopwords / addStopword', () => {
  it('改行・カンマ・読点で区切り、正規化して重複を除く', () => {
    expect(parseStopwords('Foo,bar\nＢＡＲ、baz，  \n\nqux')).toEqual(['foo', 'bar', 'baz', 'qux'])
    expect(parseStopwords('')).toEqual([])
  })

  it('addStopword は正規化して末尾に追加し、重複は無視する', () => {
    expect(addStopword('の\nに', 'ＡＢＣ')).toBe('の\nに\nabc')
    expect(addStopword('の\nに\n', 'は')).toBe('の\nに\nは')
    expect(addStopword('', 'は')).toBe('は')
    expect(addStopword('の\nに', 'の')).toBe('の\nに')
    expect(addStopword('の\nに', '')).toBe('の\nに')
  })
})

describe('looksLikeFrequencyTable / parseFrequencyTable', () => {
  it('ヘッダ行または「語,数値」の2列を頻度表とみなす', () => {
    expect(looksLikeFrequencyTable('word,count\nfoo,3')).toBe(true)
    expect(looksLikeFrequencyTable('単語\t頻度\nりんご\t3')).toBe(true)
    expect(looksLikeFrequencyTable('りんご,3\nみかん,2')).toBe(true)
    expect(looksLikeFrequencyTable('りんご,1,200\nみかん,2')).toBe(true)
    expect(looksLikeFrequencyTable('りんご,3')).toBe(false)
    expect(looksLikeFrequencyTable('これは文章です。\nもう一行です。')).toBe(false)
    expect(looksLikeFrequencyTable('りんご,たくさん\nみかん,少し')).toBe(false)
  })

  it('CSV/TSV を読み、ヘッダ・引用符・桁区切り・品詞列を扱う', () => {
    const raw = 'word,count,pos\n"a,b",1 200,動詞\n"x""y",3\nりんご,2,\nみかん\tx\n\n'
    expect(parseFrequencyTable(raw)).toEqual([
      { text: 'x"y', value: 3, pos: '名詞' },
      { text: 'りんご', value: 2, pos: '名詞' },
    ])
    expect(parseFrequencyTable('a,"1,200"\nb,2')).toEqual([
      { text: 'a', value: 1200, pos: '名詞' },
      { text: 'b', value: 2, pos: '名詞' },
    ])
  })

  it('正規化して同じ語の頻度を合算し、並べ替える', () => {
    expect(parseFrequencyTable('ＡＢＣ,2\nabc,3\nいち,5\nあ,5')).toEqual([
      { text: 'abc', value: 5, pos: '名詞' },
      { text: 'あ', value: 5, pos: '名詞' },
      { text: 'いち', value: 5, pos: '名詞' },
    ])
  })

  it('0 以下・数値でない頻度は捨て、ストップワード・最低頻度・最大語数・語の結合を適用する', () => {
    const raw = 'a,0\nb,-1\nc,x\nd,1\ne,2\nf,3\ng,4'
    expect(parseFrequencyTable(raw).map((word) => word.text)).toEqual(['g', 'f', 'e', 'd'])
    expect(
      parseFrequencyTable(raw, { stopwords: new Set(['g']), minFrequency: 2, maxWords: 2 }).map((word) => word.text),
    ).toEqual(['f', 'e'])
    expect(parseFrequencyTable(raw, { wordMerges: { d: 'e', e: 'f' } })).toEqual([
      { text: 'f', value: 6, pos: '名詞' },
      { text: 'g', value: 4, pos: '名詞' },
    ])
  })

  it('空入力は空配列', () => {
    expect(parseFrequencyTable('')).toEqual([])
    expect(parseFrequencyTable('word,count')).toEqual([])
  })
})

describe('tokenizeText / aggregateFrequencies（2段化）', () => {
  it('tokenizeText はストップワードに依存せず、複合名詞の候補をそのまま返す', () => {
    const texts = tokenTexts(JA_SAMPLE)
    expect(texts).toContain('ワードクラウド')
    expect(texts).toContain('ストップワード')
    expect(tokenizeText('', tokenizer)).toEqual([])
    expect(tokenizeText('  \n', tokenizer)).toEqual([])
  })

  it('1回の tokenizeText に対し、ストップワード等を変えた aggregateFrequencies が computeWordFrequencies と一致する', () => {
    const tokens = tokenizeText(JA_SAMPLE, tokenizer, {})
    const variants = [
      { stopwords: JA_STOPWORDS, maxWords: 400 },
      { stopwords: new Set([...JA_STOPWORDS, 'ワードクラウド']), maxWords: 400 },
      { stopwords: new Set([...JA_STOPWORDS, 'クラウド', '頻度']), maxWords: 10, minFrequency: 2 },
      { stopwords: JA_STOPWORDS, maxWords: 400, minTokenLength: 4 },
      { stopwords: JA_STOPWORDS, maxWords: 400, wordMerges: { レポート: 'スライド' } },
    ]
    for (const variant of variants) {
      expect(aggregateFrequencies(tokens, variant)).toEqual(
        computeWordFrequencies({ text: JA_SAMPLE, tokenizer, ...variant }),
      )
    }
  })

  it('数字だけの語・最小文字数・ストップワードは aggregateFrequencies で除外する', () => {
    const tokens = [
      { text: '2024', pos: '名詞' },
      { text: 'あ', pos: '名詞' },
      { text: 'いろは', pos: '名詞' },
      { text: 'いろは', pos: '名詞' },
      { text: 'です', pos: '名詞' },
      { text: '', pos: '名詞' },
    ]
    expect(aggregateFrequencies(tokens, { stopwords: new Set(['です']), maxWords: 10 })).toEqual([
      { text: 'いろは', value: 2, pos: '名詞' },
    ])
    expect(aggregateFrequencies(tokens, { stopwords: new Set(), maxWords: 10, minTokenLength: 1 })).toEqual([
      { text: 'いろは', value: 2, pos: '名詞' },
      { text: 'あ', value: 1, pos: '名詞' },
      { text: 'です', value: 1, pos: '名詞' },
    ])
  })
})

describe('欧文の語の整形', () => {
  it('語の前後に付いた句読点・記号を取り除く', () => {
    const texts = tokenTexts('Report uses one WordCloud so Text is easier. Slide uses WordCloud so long Text stays easy.')
    expect(texts).toContain('easier')
    expect(texts).toContain('easy')
    expect(texts.filter((text) => /[.,;:!?]/.test(text))).toEqual([])
  })

  it('各種の句読点・括弧・引用符・ダッシュを語から除く', () => {
    const texts = tokenTexts('Hello, “world”… (very) "quoted" words; well... -- really? [x] {y} #hash @user')
    expect(texts).toEqual(['hello', 'world', 'very', 'quoted', 'words', 'well', 'really', 'x', 'y', 'hash', 'user'])
  })

  it('記号だけの語は捨てる', () => {
    expect(tokenTexts('--- ... !!! ??? ((( ))) ** ++ ==')).toEqual([])
    expect(tokenTexts('Hello -- world')).toEqual(['hello', 'world'])
  })

  it('語中のアポストロフィとハイフンは保つ', () => {
    expect(tokenTexts("Don't use state-of-the-art tools; it's rock'n'roll, isn't it?")).toEqual([
      "don't", 'use', 'state-of-the-art', 'tools', "it's", "rock'n'roll", "isn't", 'it',
    ])
  })

  it('曲線のアポストロフィ（’）は ASCII のアポストロフィにそろえる', () => {
    expect(tokenTexts('Don’t stop, it’s fine')).toEqual(["don't", 'stop', "it's", 'fine'])
  })

  it('英字と数字が隣り合う語は1語にする。数字だけの並びは従来どおり扱う', () => {
    expect(tokenTexts('COVID-19 and mp3 for 3D printing')).toEqual(['covid-19', 'and', 'mp3', 'for', '3d', 'printing'])
    expect(tokenTexts('Since 2020-01-05 until 3.14')).toEqual(['since', 'until'])
  })

  it('全角の英字は正規化される', () => {
    expect(tokenTexts('Ｈｅｌｌｏ, ＷＯＲＬＤ!')).toEqual(['hello', 'world'])
  })

  it('語の前後の記号は、日本語の語と隣り合っていても欧文の語だけから取る', () => {
    expect(tokenTexts('WordCloudを使う。Hello, world!', { enabledPos: ['名詞'] })).toEqual(['wordcloud', 'hello', 'world'])
    expect(tokenTexts('Web分析, AI, ML、データ分析')).toEqual(['web分析', 'ai', 'ml', 'データ分析'])
  })

  it('欧文を含む複合名詞の結合は従来どおり（Web分析）', () => {
    expect(tokenTexts('Web分析とデータ分析')).toEqual(['web分析', 'データ分析'])
  })
})

describe('記号を含む語の扱い', () => {
  /** ストップワードなし・最小文字数 1 で集計し、語だけを並べ替えて返す */
  const words = (text: string, overrides: Partial<Parameters<typeof computeWordFrequencies>[0]> = {}): string[] =>
    computeWordFrequencies({ text, tokenizer, stopwords: new Set(), maxWords: 400, minTokenLength: 1, ...overrides })
      .map((word) => word.text)
      .sort()

  describe('欧文の語の内部・末尾・語頭の記号を保つ', () => {
    it('C++ / C# / .NET', () => {
      expect(words('C++とC#と.NET')).toEqual(['.net', 'c#', 'c++'])
    })

    it('Node.js / Vue.js', () => {
      expect(words('Node.jsとVue.js')).toEqual(['node.js', 'vue.js'])
    })

    it('TCP/IP は1語で、続く日本語とは連結しない', () => {
      expect(words('TCP/IP通信')).toEqual(['tcp/ip', '通信'])
    })

    it('AT&T / R&D / Q&A', () => {
      expect(words('AT&T社')).toEqual(['at&t'])
      expect(words('R&D部門')).toEqual(['r&d', '部門'])
      expect(words('Q&A and R&D')).toEqual(['and', 'q&a', 'r&d'])
    })

    it('U.S.A. は文末のピリオドを落として u.s.a', () => {
      expect(words('U.S.A.')).toEqual(['u.s.a'])
      expect(words('He moved to the U.S.A. in May.')).toEqual(['he', 'in', 'may', 'moved', 'the', 'to', 'u.s.a'])
    })

    it('_ で区切られた語（snake_case）と、数字を含む版数', () => {
      expect(words('foo_bar snake_case')).toEqual(['foo_bar', 'snake_case'])
      expect(words('version v2.0.1')).toEqual(['v2.0.1', 'version'])
    })

    it('全角の記号も半角にそろえて保つ', () => {
      expect(words('Ｃ＋＋とＡＴ＆Ｔ')).toEqual(['at&t', 'c++'])
      expect(words('ＴＣＰ／ＩＰ')).toEqual(['tcp/ip'])
    })

    it('記号を含む語は日本語の語と複合名詞にならない', () => {
      expect(words('ツールNode.js開発')).toEqual(['node.js', 'ツール', '開発'])
    })

    it('文の句読点・括弧・引用符は、記号を含む語にも付かない', () => {
      expect(words('We use C++, C#, and Node.js.')).toEqual(['and', 'c#', 'c++', 'node.js', 'use', 'we'])
      expect(words('I like C++. He likes C#.')).toEqual(['c#', 'c++', 'he', 'i', 'like', 'likes'])
      expect(words('Hello, world... (C++) [C#] "Node.js"!')).toEqual(['c#', 'c++', 'hello', 'node.js', 'world'])
    })
  })

  describe('文末の句読点や空白で離れた記号は語に付けない', () => {
    it('文末のピリオドは語に付けない', () => {
      expect(words('Node.js.')).toEqual(['node.js'])
      expect(words('It is easier. Use Node.js. Vue.js is nice.')).toEqual([
        'easier', 'is', 'it', 'nice', 'node.js', 'use', 'vue.js',
      ])
    })

    it('/ & _ は語の末尾に保たない', () => {
      expect(words('read/ write& foo_ bar')).toEqual(['bar', 'foo', 'read', 'write'])
    })

    it('空白を挟んだ記号は語に付けない', () => {
      expect(words('a + b')).toEqual(['a', 'b'])
      expect(words('yes / no & maybe # tag')).toEqual(['maybe', 'no', 'tag', 'yes'])
    })

    it('語頭に保つのは直前に空白なしで付く . だけ（.NET）。# や @ は付けない', () => {
      expect(words('see .net or #hashtag @user')).toEqual(['.net', 'hashtag', 'or', 'see', 'user'])
      expect(words('end...Next')).toEqual(['end', 'next'])
    })

    it('欧文の文字を含まない並び（数値・日付）と記号だけの並びは従来どおり', () => {
      expect(words('3.14 and 1/2 and 2020-01-05')).toEqual(['and'])
      expect(words('--- ... !!! ??? ((( ))) ** ++ ==')).toEqual([])
    })

    it('メールアドレスは構成する語に分かれる', () => {
      expect(words('foo@bar.com')).toEqual(['bar.com', 'foo'])
    })
  })

  describe('日本語の複合名詞は記号の位置で切る', () => {
    it('半角のカンマ・括弧', () => {
      expect(words('分析,データ')).toEqual(['データ', '分析'])
      expect(words('(テスト)')).toEqual(['テスト'])
      expect(words('人工知能)')).toEqual(['人工知能'])
    })

    it('全角の記号・句読点・括弧', () => {
      expect(words('分析／データ＋結果')).toEqual(['データ', '分析', '結果'])
      expect(words('（テスト）「分析」')).toEqual(['テスト', '分析'])
      expect(words('分析、データ。結果・まとめ')).toEqual(['まとめ', 'データ', '分析', '結果'])
    })

    it('記号の前後で複合名詞はそれぞれ組み直される', () => {
      expect(words('データ,解析結果, 分析')).toEqual(['データ', '分析', '解析結果'])
      expect(words('機械学習,深層学習')).toEqual(['機械学習', '深層学習'])
    })

    it('複合名詞なし・表層形でも記号は語に含めない', () => {
      expect(words('分析,データ(テスト)', { compoundNouns: false })).toEqual(['テスト', 'データ', '分析'])
      expect(words('分析,データ(テスト)', { tokenForm: 'surface' })).toEqual(['テスト', 'データ', '分析'])
    })

    it('記号を含む欧文の語は表層形・複合名詞なしでも同じ', () => {
      expect(words('C++とNode.js', { tokenForm: 'surface' })).toEqual(['c++', 'node.js'])
      expect(words('C++とNode.js', { compoundNouns: false })).toEqual(['c++', 'node.js'])
    })
  })
})

describe('英語の既定ストップワード', () => {
  it('DEFAULT_EN_STOPWORDS は 100〜150 語で、正規化済み・重複なし', () => {
    expect(DEFAULT_EN_STOPWORDS.length).toBeGreaterThanOrEqual(100)
    expect(DEFAULT_EN_STOPWORDS.length).toBeLessThanOrEqual(150)
    expect(new Set(DEFAULT_EN_STOPWORDS).size).toBe(DEFAULT_EN_STOPWORDS.length)
    for (const word of DEFAULT_EN_STOPWORDS) expect(normalizeToken(word)).toBe(word)
  })

  it('DEFAULT_STOPWORDS_TEXT は日本語と英語の両方を含む', () => {
    const words = new Set(parseStopwords(DEFAULT_STOPWORDS_TEXT))
    for (const word of DEFAULT_JA_STOPWORDS) expect(words.has(word)).toBe(true)
    for (const word of DEFAULT_EN_STOPWORDS) expect(words.has(word)).toBe(true)
    expect(words.size).toBe(new Set([...DEFAULT_JA_STOPWORDS, ...DEFAULT_EN_STOPWORDS]).size)
  })

  it('機能語は除外され、内容語が残る', () => {
    const lines = computeEn("The cat is on the mat, and it's by the door. So the cat can't go to a park or the zoo!", {
      minTokenLength: 1,
    })
    expect(lines).toEqual(['cat:2:名詞', 'door:1:名詞', 'go:1:名詞', 'mat:1:名詞', 'park:1:名詞', 'zoo:1:名詞'])
  })

  it('英語サンプル文: 句読点付きの語や機能語が出ない', () => {
    const lines = computeEn(translations.sampleText.en)
    const words = lines.map((line) => line.split(':')[0])
    for (const word of words) {
      expect(word).not.toMatch(/[.,;:!?]/)
      expect(EN_STOPWORDS.has(word)).toBe(false)
    }
    for (const word of ['and', 'or', 'is', 'so', 'by', 'easier.', 'next.']) expect(words).not.toContain(word)
    expect(lines).toMatchInlineSnapshot(`
      [
        "word:9:名詞",
        "cloud:8:名詞",
        "text:6:名詞",
        "words:6:名詞",
        "frequency:5:名詞",
        "report:3:名詞",
        "slide:3:名詞",
        "follows:2:名詞",
        "stop:2:名詞",
        "type:2:名詞",
        "use:2:名詞",
        "add:1:名詞",
        "analysis:1:名詞",
        "appear:1:名詞",
        "area:1:名詞",
        "articles:1:名詞",
        "becomes:1:名詞",
        "bias:1:名詞",
        "bubble:1:名詞",
        "circle:1:名詞",
        "color:1:名詞",
        "compare:1:名詞",
        "discussion:1:名詞",
        "draws:1:名詞",
        "easier:1:名詞",
        "easy:1:名詞",
        "every:1:名詞",
        "export:1:名詞",
        "figure:1:名詞",
        "first:1:名詞",
        "fits:1:名詞",
        "font:1:名詞",
        "frequent:1:名詞",
        "high:1:名詞",
        "large:1:名詞",
        "layout:1:名詞",
        "long:1:名詞",
        "measures:1:名詞",
        "moves:1:名詞",
        "notable:1:名詞",
        "often:1:名詞",
        "one:1:名詞",
        "open:1:名詞",
        "own:1:名詞",
        "paste:1:名詞",
        "png:1:名詞",
        "prepositions:1:名詞",
        "rare:1:名詞",
        "read:1:名詞",
        "removed:1:名詞",
        "see:1:名詞",
        "set:1:名詞",
        "shows:1:名詞",
        "size:1:名詞",
        "small:1:名詞",
        "starts:1:名詞",
        "summarize:1:名詞",
        "svg:1:名詞",
        "switch:1:名詞",
        "thing:1:名詞",
        "title:1:名詞",
        "typical:1:名詞",
      ]
    `)
  })

  it('既定のストップワードを使わなければ機能語も残る（比較用）', () => {
    const words = computeEn('The cat is on the mat', { stopwords: new Set(), minTokenLength: 1 }).map(
      (line) => line.split(':')[0],
    )
    expect(words).toEqual(expect.arrayContaining(['the', 'is', 'on']))
  })
})

describe('parseFrequencyTable: 語の結合とストップワード', () => {
  it('結合先の語がストップワードなら、結合元の語も出力しない', () => {
    const words = parseFrequencyTable('word,frequency\n可視化,5\n図解,3\n色,2', {
      stopwords: new Set(['可視化']),
      wordMerges: { 図解: '可視化' },
    })
    expect(words.map((word) => word.text)).toEqual(['色'])
  })
})
