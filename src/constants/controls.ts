import type { TranslationKey } from '../i18n'
import type {
  CanvasBackground,
  ColorRule,
  FontFamilyId,
  SizeBaseline,
  SizeScale,
  SpiralOption,
  TokenForm,
} from '../types'
import { ASPECT_RATIOS } from './aspectRatios'
import { COLOR_SCHEMES } from './colors'

/** セレクトの選択肢。表示名は翻訳キー（labelKey）か、翻訳しない文字列（label）で渡す */
export interface SelectOption<T extends string | number> {
  value: T
  labelKey?: TranslationKey
  label?: string
}

export const ROTATION_PRESETS = [
  { id: 'none', labelKey: 'controls.rotationNone', angles: [0] },
  { id: 'orthogonal', labelKey: 'controls.rotationOrthogonal', angles: [0, 90] },
  { id: 'light', labelKey: 'controls.rotationLight', angles: [-30, -15, 0, 15, 30] },
  { id: 'wide', labelKey: 'controls.rotationWide', angles: [-60, -30, 0, 30, 60] },
] as const satisfies readonly { id: string; labelKey: TranslationKey; angles: readonly number[] }[]

export type RotationPresetId = (typeof ROTATION_PRESETS)[number]['id']
/** どのプリセットとも一致しない回転設定（保存データ由来）を表す値 */
export const CUSTOM_ROTATION_ID = 'custom'
export type RotationSelectValue = RotationPresetId | typeof CUSTOM_ROTATION_ID

const sameAngles = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

export const findRotationPreset = (angles: readonly number[]) =>
  ROTATION_PRESETS.find((preset) => sameAngles(preset.angles, angles))

export const ROTATION_OPTIONS: readonly SelectOption<RotationSelectValue>[] = ROTATION_PRESETS.map(
  (preset) => ({ value: preset.id, labelKey: preset.labelKey }),
)

export const CUSTOM_ROTATION_OPTION: SelectOption<RotationSelectValue> = {
  value: CUSTOM_ROTATION_ID,
  labelKey: 'controls.rotationCustom',
}

export const COMPOUND_MAX_OPTIONS: readonly SelectOption<number>[] = [2, 3, 4].map((value) => ({
  value,
  label: String(value),
}))

export const TOKEN_FORM_OPTIONS: readonly SelectOption<TokenForm>[] = [
  { value: 'basic', labelKey: 'controls.tokenFormBasic' },
  { value: 'surface', labelKey: 'controls.tokenFormSurface' },
]

export const FONT_FAMILY_OPTIONS: readonly SelectOption<FontFamilyId>[] = [
  { value: 'sans', labelKey: 'controls.fontSans' },
  { value: 'serif', labelKey: 'controls.fontSerif' },
  { value: 'rounded', labelKey: 'controls.fontRounded' },
]

export const FONT_WEIGHT_OPTIONS: readonly SelectOption<number>[] = [500, 700, 800, 900].map(
  (value) => ({ value, label: String(value) }),
)

export const COLOR_SCHEME_OPTIONS: readonly SelectOption<string>[] = COLOR_SCHEMES.map((scheme) => ({
  value: scheme.id,
  labelKey: scheme.labelKey,
}))

export const COLOR_RULE_OPTIONS: readonly SelectOption<ColorRule>[] = [
  { value: 'frequency', labelKey: 'colorRule.frequency' },
  { value: 'pos', labelKey: 'colorRule.pos' },
  { value: 'scheme', labelKey: 'colorRule.scheme' },
]

export const CANVAS_BACKGROUND_OPTIONS: readonly SelectOption<CanvasBackground>[] = [
  { value: 'white', labelKey: 'controls.bgWhite' },
  { value: 'dark', labelKey: 'controls.bgDark' },
  { value: 'transparent', labelKey: 'controls.bgTransparent' },
]

export const ASPECT_RATIO_OPTIONS = ASPECT_RATIOS.map(({ id, labelKey }) => ({
  value: id,
  labelKey,
}))

export const SIZE_SCALE_OPTIONS: readonly SelectOption<SizeScale>[] = [
  { value: 'linear', labelKey: 'controls.sizeScaleLinear' },
  { value: 'sqrt', labelKey: 'controls.sizeScaleSqrt' },
  { value: 'log', labelKey: 'controls.sizeScaleLog' },
]

export const SIZE_BASELINE_OPTIONS: readonly SelectOption<SizeBaseline>[] = [
  { value: 'zero', labelKey: 'controls.sizeBaselineZero' },
  { value: 'min', labelKey: 'controls.sizeBaselineMin' },
]

export const SPIRAL_OPTIONS: readonly SelectOption<SpiralOption>[] = [
  { value: 'archimedean', labelKey: 'controls.archimedean' },
  { value: 'rectangular', labelKey: 'controls.rectangular' },
]
