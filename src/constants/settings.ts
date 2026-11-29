import { COLOR_SCHEMES, DEFAULT_COLOR_SCHEME_ID } from './colors'
import { FONT_OPTIONS } from './fonts'
import { ASPECT_RATIOS } from './aspectRatios'
import { POS_OPTIONS } from '../types'
import type { StylePresetId, WordCloudSettings } from '../types'

/** 設定値の上下限。操作パネルの入力欄と保存データの検証で同じ値を使う */
export const SETTING_LIMITS = {
  maxWords: { min: 20, max: 400, step: 10 },
  fontSize: { min: 10, max: 160, minGap: 4 },
  padding: { min: 0, max: 20 },
  compoundMaxLength: { min: 2, max: 4 },
  minFrequency: { min: 1, max: 100 },
  fontWeight: { min: 500, max: 900 },
  rotationAngle: { min: -90, max: 90 },
} as const

export const DEFAULT_SETTINGS: WordCloudSettings = {
  maxWords: 120,
  fontSizeRange: [18, 78],
  spiral: 'archimedean',
  padding: 2,
  rotationAngles: [0],
  colorSchemeId: DEFAULT_COLOR_SCHEME_ID,
  colorRule: 'frequency',
  aspectRatio: 'landscape',
  enabledPos: ['名詞'],
  excludeNoisePos: true,
  compoundNouns: true,
  compoundMaxLength: 3,
  tokenForm: 'basic',
  minFrequency: 1,
  sizeScale: 'sqrt',
  sizeBaseline: 'zero',
  fontFamilyId: 'sans',
  fontWeight: 700,
  weightByFrequency: true,
  canvasBackground: 'white',
  layoutSeed: 1,
  chartTitle: '',
  chartSource: '',
  showLegend: true,
}

/**
 * sizeBaseline / showLegend が導入される前に保存されたデータに補う値。
 * 開き直したときに保存時の見た目（最小値基準・凡例なし）を保つ。
 * 当時は品詞で色分けしたときだけ図の下に品詞の凡例を出していたので、その場合は凡例ありで開く。
 */
const LEGACY_SIZE_BASELINE: WordCloudSettings['sizeBaseline'] = 'min'
const legacyShowLegend = (colorRule: WordCloudSettings['colorRule']) => colorRule === 'pos'

/**
 * スタイルプリセット。見た目に関する設定だけを上書きし、解析の設定（語数・品詞など）は変えない。
 * 日本語は回転させると読みにくいため、どのプリセットも横書きのみにしている。
 */
const STYLE_PRESETS: Record<StylePresetId, Partial<WordCloudSettings>> = {
  // 文書に貼る図: 無彩色で、凡例を付けて値を読み取れるようにする
  report: {
    rotationAngles: [0],
    colorRule: 'frequency',
    colorSchemeId: 'mono',
    canvasBackground: 'white',
    aspectRatio: 'landscape',
    fontFamilyId: 'sans',
    fontWeight: 700,
    weightByFrequency: true,
    fontSizeRange: [16, 72],
    showLegend: true,
  },
  // 投影する図: 太く、低頻度の語も大きめにして遠くから読めるようにする
  presentation: {
    rotationAngles: [0],
    colorRule: 'frequency',
    colorSchemeId: 'vivid',
    canvasBackground: 'white',
    aspectRatio: 'landscape',
    fontFamilyId: 'sans',
    fontWeight: 800,
    weightByFrequency: false,
    fontSizeRange: [24, 96],
  },
  // 暗い背景のスライド向け
  dark: {
    rotationAngles: [0],
    colorRule: 'frequency',
    colorSchemeId: 'sunset',
    canvasBackground: 'dark',
    aspectRatio: 'landscape',
    fontFamilyId: 'sans',
    fontWeight: 700,
    weightByFrequency: true,
    fontSizeRange: [18, 78],
  },
}

export const applyStylePreset = (
  current: WordCloudSettings,
  presetId: StylePresetId,
): WordCloudSettings => {
  return { ...current, ...STYLE_PRESETS[presetId] }
}

const clampNumber = (value: unknown, min: number, max: number, fallback: number) => {
  if (typeof value !== 'number' && typeof value !== 'string') return fallback
  const numeric = Number(value)
  if (value === '' || !Number.isFinite(numeric)) return fallback
  return Math.min(max, Math.max(min, numeric))
}

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => {
  return allowed.includes(value as T) ? (value as T) : fallback
}

const booleanOr = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)

const stringOr = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback)

const normalizeFontSizeRange = (value: unknown): [number, number] => {
  if (!Array.isArray(value) || value.length !== 2) return DEFAULT_SETTINGS.fontSizeRange
  const { min, max, minGap } = SETTING_LIMITS.fontSize
  const low = clampNumber(value[0], min, max, NaN)
  const high = clampNumber(value[1], min, max, NaN)
  if (Number.isNaN(low) || Number.isNaN(high) || high - low < minGap) return DEFAULT_SETTINGS.fontSizeRange
  return [low, high]
}

const normalizeRotationAngles = (value: unknown): number[] => {
  if (!Array.isArray(value)) return DEFAULT_SETTINGS.rotationAngles
  const { min, max } = SETTING_LIMITS.rotationAngle
  const angles = value
    .map((angle) => clampNumber(angle, min, max, NaN))
    .filter((angle) => !Number.isNaN(angle))
  return angles.length > 0 ? angles : DEFAULT_SETTINGS.rotationAngles
}

/**
 * 保存データの設定を検証して復元する。
 * 既知のキーだけを取り出し、型や値の範囲が合わないものは既定値に置き換える。
 */
export const normalizeSettings = (raw?: Partial<WordCloudSettings> | null): WordCloudSettings => {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS }

  const d = DEFAULT_SETTINGS
  const limits = SETTING_LIMITS
  const enabledPos = Array.isArray(raw.enabledPos)
    ? POS_OPTIONS.filter((pos) => (raw.enabledPos as unknown[]).includes(pos))
    : []

  const colorRule = oneOf(raw.colorRule, ['scheme', 'pos', 'frequency'], d.colorRule)

  return {
    maxWords: Math.round(clampNumber(raw.maxWords, limits.maxWords.min, limits.maxWords.max, d.maxWords)),
    fontSizeRange: normalizeFontSizeRange(raw.fontSizeRange),
    spiral: oneOf(raw.spiral, ['archimedean', 'rectangular'], d.spiral),
    padding: clampNumber(raw.padding, limits.padding.min, limits.padding.max, d.padding),
    rotationAngles: normalizeRotationAngles(raw.rotationAngles),
    colorSchemeId: oneOf(raw.colorSchemeId, COLOR_SCHEMES.map(({ id }) => id), d.colorSchemeId),
    colorRule,
    aspectRatio: oneOf(raw.aspectRatio, ASPECT_RATIOS.map(({ id }) => id), d.aspectRatio),
    enabledPos: enabledPos.length > 0 ? enabledPos : d.enabledPos,
    excludeNoisePos: booleanOr(raw.excludeNoisePos, d.excludeNoisePos),
    compoundNouns: booleanOr(raw.compoundNouns, d.compoundNouns),
    compoundMaxLength: Math.round(clampNumber(
      raw.compoundMaxLength, limits.compoundMaxLength.min, limits.compoundMaxLength.max, d.compoundMaxLength,
    )),
    tokenForm: oneOf(raw.tokenForm, ['basic', 'surface'], d.tokenForm),
    minFrequency: Math.round(clampNumber(
      raw.minFrequency, limits.minFrequency.min, limits.minFrequency.max, d.minFrequency,
    )),
    sizeScale: oneOf(raw.sizeScale, ['linear', 'sqrt', 'log'], d.sizeScale),
    sizeBaseline: oneOf(raw.sizeBaseline, ['zero', 'min'], LEGACY_SIZE_BASELINE),
    fontFamilyId: oneOf(raw.fontFamilyId, FONT_OPTIONS.map(({ id }) => id), d.fontFamilyId),
    fontWeight: Math.round(
      clampNumber(raw.fontWeight, limits.fontWeight.min, limits.fontWeight.max, d.fontWeight) / 100,
    ) * 100,
    weightByFrequency: booleanOr(raw.weightByFrequency, d.weightByFrequency),
    canvasBackground: oneOf(raw.canvasBackground, ['white', 'dark', 'transparent'], d.canvasBackground),
    layoutSeed: Math.round(clampNumber(raw.layoutSeed, 0, Number.MAX_SAFE_INTEGER, d.layoutSeed)),
    chartTitle: stringOr(raw.chartTitle, ''),
    chartSource: stringOr(raw.chartSource, ''),
    showLegend: booleanOr(raw.showLegend, legacyShowLegend(colorRule)),
  }
}
