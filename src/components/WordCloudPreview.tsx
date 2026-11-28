import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { ViewMode, WordCloudSettings, WordFrequency } from '../types'
import { useWordLayout } from '../hooks/useWordLayout'
import { buildScene } from '../lib/scene/buildScene'
import { sceneToPngBlob } from '../lib/scene/canvas'
import { createLegendLabels } from '../lib/scene/legend'
import { useI18n } from '../i18n'
import { PreviewCanvas } from './preview/PreviewCanvas'
import { PreviewToolbar } from './preview/PreviewToolbar'
import { usePreviewDownloads } from './preview/usePreviewDownloads'
import './preview/preview.css'

/** サムネイル生成が配置の計算完了を待つ上限 */
const THUMBNAIL_WAIT_MS = 5000

export interface WordCloudPreviewHandle {
  getThumbnailBlob: () => Promise<Blob | null>
}

interface WordCloudPreviewProps {
  words: WordFrequency[]
  settings: WordCloudSettings
  statusMessage: string | null
  viewMode: ViewMode
  showBoundingBoxes: boolean
  projectName?: string
  onViewModeChange: (mode: ViewMode) => void
  onRelayout: () => void
  onExcludeWord: (text: string) => void
}

export const WordCloudPreview = forwardRef<WordCloudPreviewHandle, WordCloudPreviewProps>(({
  words,
  settings,
  statusMessage,
  viewMode,
  showBoundingBoxes,
  projectName,
  onViewModeChange,
  onRelayout,
  onExcludeWord,
}, ref) => {
  const { t } = useI18n()
  const [pngScale, setPngScale] = useState(2)

  const { layoutWords, unplaced, isCalculating } = useWordLayout(words, settings, viewMode)

  const legendLabels = useMemo(() => createLegendLabels(t), [t])
  const scene = useMemo(
    () => buildScene({ layoutWords, words, settings, viewMode, legendLabels }),
    [layoutWords, words, settings, viewMode, legendLabels],
  )

  // 配置の計算中は、前の配置に新しい設定を合わせた途中の図になる。
  // 書き出しとサムネイルには、計算が終わった図だけを使う
  const latest = useRef({ scene, isCalculating })
  useEffect(() => {
    latest.current = { scene, isCalculating }
  })

  useImperativeHandle(ref, () => ({
    getThumbnailBlob: async () => {
      const deadline = Date.now() + THUMBNAIL_WAIT_MS
      while (latest.current.isCalculating && Date.now() < deadline) {
        await new Promise((resolve) => { setTimeout(resolve, 100) })
      }
      const current = latest.current
      if (current.isCalculating || !current.scene.words.length) return null
      try {
        // サムネイルは透明背景のとき白地にする
        return await sceneToPngBlob({ ...current.scene, background: current.scene.background ?? '#ffffff' }, 1)
      } catch (err) {
        console.error('Failed to generate thumbnail', err)
        return null
      }
    },
  }), [])

  const { downloadSvg, downloadPng, downloadCsv } = usePreviewDownloads({ scene, words, projectName, pngScale })

  const placeholderMessage = statusMessage ?? (!words.length ? t('preview.noWordsDetail') : null)

  return (
    <section className="preview-panel">
      <PreviewToolbar
        placedCount={layoutWords.length}
        unplacedCount={unplaced.length}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        onRelayout={onRelayout}
        canvasWidth={scene.width}
        canvasHeight={scene.height}
        pngScale={pngScale}
        onPngScaleChange={setPngScale}
        canExportImage={layoutWords.length > 0 && !isCalculating}
        canExportCsv={words.length > 0}
        onDownloadSvg={downloadSvg}
        onDownloadPng={downloadPng}
        onDownloadCsv={downloadCsv}
      />
      <PreviewCanvas
        scene={scene}
        background={settings.canvasBackground}
        showBoundingBoxes={showBoundingBoxes}
        isCalculating={isCalculating}
        message={placeholderMessage}
        onExcludeWord={onExcludeWord}
      />
    </section>
  )
})

WordCloudPreview.displayName = 'WordCloudPreview'
