import { useEffect, useMemo, useState } from 'react'
import { getCanvasSize } from '../constants/aspectRatios'
import type { ViewMode, WordCloudSettings, WordFrequency } from '../types'
import { computeBubbleLayout } from '../lib/layout/bubble'
import { computeCloudLayout } from '../lib/layout/cloud'
import { getCanvasFrame } from '../lib/layout/frame'
import { getLayoutSettingsKey } from '../lib/layout/layoutKey'
import type { LayoutInput, LayoutResult, LayoutWord } from '../lib/layout/types'

interface WordLayoutState {
  layoutWords: LayoutWord[]
  /** 領域に収まらず配置できなかった語 */
  unplaced: WordFrequency[]
  isCalculating: boolean
}

const EMPTY_RESULT: LayoutResult = { words: [], unplaced: [] }

/**
 * 語の配置を計算する。配置は縦横比ごとの論理キャンバス上で行うので、画面幅には依存しない。
 * 配置に関係する設定（getLayoutSettingsKey）が変わったときだけ再計算し、
 * 配色や背景色だけの変更では再計算しない。
 */
export const useWordLayout = (
  words: WordFrequency[],
  settings: WordCloudSettings,
  mode: ViewMode,
): WordLayoutState => {
  // 配置に関係する設定が変わったときだけ、計算に使う設定を差し替える
  const layoutKey = getLayoutSettingsKey(settings, mode)
  const [layoutSettings, setLayoutSettings] = useState({ key: layoutKey, settings })
  if (layoutSettings.key !== layoutKey) {
    setLayoutSettings({ key: layoutKey, settings })
  }
  const stableSettings = layoutSettings.key === layoutKey ? layoutSettings.settings : settings

  const canvas = getCanvasSize(stableSettings.aspectRatio)
  const input = useMemo<LayoutInput>(
    () => ({ words, settings: stableSettings, canvas, plot: getCanvasFrame(stableSettings, canvas).plot }),
    [words, stableSettings, canvas],
  )

  // 語がないとき・バブルは同期的に求まる
  const syncResult = useMemo<LayoutResult | null>(() => {
    if (!input.words.length) return EMPTY_RESULT
    if (mode === 'bubble') return computeBubbleLayout(input)
    return null
  }, [input, mode])

  // クラウドは非同期。どの入力に対する結果かを一緒に持ち、入力と食い違う間は計算中とみなす
  const [cloudState, setCloudState] = useState<{ input: LayoutInput | null; result: LayoutResult }>({
    input: null,
    result: EMPTY_RESULT,
  })

  useEffect(() => {
    if (syncResult) return
    const controller = new AbortController()
    computeCloudLayout(input, controller.signal).then((next) => {
      if (controller.signal.aborted) return
      setCloudState({ input, result: next })
    })
    return () => controller.abort()
  }, [input, syncResult])

  if (syncResult) {
    return { layoutWords: syncResult.words, unplaced: syncResult.unplaced, isCalculating: false }
  }
  return {
    layoutWords: cloudState.result.words,
    unplaced: cloudState.result.unplaced,
    isCalculating: cloudState.input !== input,
  }
}
