import type { ViewMode, WordCloudSettings } from '../../types'

/**
 * 配置の計算に影響する設定だけから作るキー。配色・背景色・品詞の絞り込みなど
 * （語の一覧が変わるものは語の配列のほうで検知する）が変わってもキーは変わらない。
 * タイトルと出典は、有無だけが配置領域に影響する。
 */
export const getLayoutSettingsKey = (settings: WordCloudSettings, mode: ViewMode): string => {
  return JSON.stringify([
    mode,
    settings.fontSizeRange,
    settings.spiral,
    settings.padding,
    settings.rotationAngles,
    settings.aspectRatio,
    settings.sizeScale,
    settings.sizeBaseline,
    settings.fontFamilyId,
    settings.fontWeight,
    settings.weightByFrequency,
    settings.layoutSeed,
    settings.chartTitle.trim() !== '',
    settings.chartSource.trim() !== '',
    settings.showLegend,
  ])
}
