import { forwardRef, useImperativeHandle, useMemo, useState } from 'react'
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

  useImperativeHandle(ref, () => ({
    getThumbnailBlob: async () => {
      if (!scene.words.length) return null
      try {
        // サムネイルは透明背景のとき白地にする
        return await sceneToPngBlob({ ...scene, background: scene.background ?? '#ffffff' }, 1)
      } catch (err) {
        console.error('Failed to generate thumbnail', err)
        return null
      }
    },
  }), [scene])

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
        canExportImage={layoutWords.length > 0}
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
