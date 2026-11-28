import { useEffect, useMemo, useState } from 'react'
import { getCanvasSize } from '../constants/aspectRatios'
import type { ViewMode, WordCloudSettings, WordFrequency } from '../types'
import { computeBubbleLayout } from '../lib/layout/bubble'
import { computeCloudLayout } from '../lib/layout/cloud'
import { getCanvasFrame } from '../lib/layout/frame'
import type { LayoutResult, LayoutWord } from '../lib/layout/types'

interface WordLayoutState {
  layoutWords: LayoutWord[]
  /** 領域に収まらず配置できなかった語 */
  unplaced: WordFrequency[]
  isCalculating: boolean
}

const EMPTY_RESULT: LayoutResult = { words: [], unplaced: [] }

/**
 * 語の配置を計算する。配置は縦横比ごとの論理キャンバス上で行うので、画面幅には依存しない。
 */
export const useWordLayout = (
  words: WordFrequency[],
  settings: WordCloudSettings,
  mode: ViewMode,
): WordLayoutState => {
  const [result, setResult] = useState<LayoutResult>(EMPTY_RESULT)
  const [isCalculating, setIsCalculating] = useState(false)

  const canvas = getCanvasSize(settings.aspectRatio)
  const frame = useMemo(() => getCanvasFrame(settings, canvas), [settings, canvas])

  useEffect(() => {
    if (!words.length) {
      setResult(EMPTY_RESULT)
      setIsCalculating(false)
      return
    }

    const input = { words, settings, canvas, plot: frame.plot }
    if (mode === 'bubble') {
      setResult(computeBubbleLayout(input))
      setIsCalculating(false)
      return
    }

    const controller = new AbortController()
    setIsCalculating(true)
    computeCloudLayout(input, controller.signal).then((next) => {
      if (controller.signal.aborted) return
      setResult(next)
      setIsCalculating(false)
    })
    return () => controller.abort()
  }, [words, settings, canvas, frame, mode])

  return { layoutWords: result.words, unplaced: result.unplaced, isCalculating }
}
