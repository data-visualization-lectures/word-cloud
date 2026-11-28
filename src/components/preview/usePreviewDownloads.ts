import { useCallback } from 'react'
import { useI18n } from '../../i18n'
import { downloadBlob } from '../../lib/download'
import { downloadFileName } from '../../lib/image-utils'
import { sceneToPngBlob } from '../../lib/scene/canvas'
import { sceneToSvgString } from '../../lib/scene/svg'
import type { Scene } from '../../lib/scene/types'
import type { WordFrequency } from '../../types'

interface PreviewDownloadsInput {
  scene: Scene
  /** CSV に書き出す全語（配置できなかった語も含む） */
  words: WordFrequency[]
  projectName?: string
  pngScale: number
}

/** SVG / PNG / CSV の書き出し。SVG と PNG は同じシーンから作る */
export const usePreviewDownloads = ({ scene, words, projectName, pngScale }: PreviewDownloadsInput) => {
  const { t } = useI18n()
  const hasWords = scene.words.length > 0

  const downloadSvg = useCallback(() => {
    if (!hasWords) return
    const blob = new Blob([sceneToSvgString(scene)], { type: 'image/svg+xml;charset=utf-8' })
    downloadBlob(blob, downloadFileName('word-cloud', 'svg', projectName))
  }, [hasWords, scene, projectName])

  const downloadPng = useCallback(async () => {
    if (!hasWords) return
    try {
      const blob = await sceneToPngBlob(scene, pngScale)
      downloadBlob(blob, downloadFileName('word-cloud', 'png', projectName))
    } catch (err) {
      console.error('Download failed', err)
      alert(t('preview.downloadFailed'))
    }
  }, [hasWords, scene, pngScale, projectName, t])

  const downloadCsv = useCallback(() => {
    if (!words.length) return
    const csvContent = [
      'word,frequency,pos',
      ...words.map((word) => `"${word.text.replace(/"/g, '""')}",${word.value},"${word.pos ?? ''}"`),
    ].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    downloadBlob(blob, downloadFileName('word-cloud-data', 'csv', projectName))
  }, [words, projectName])

  return { downloadSvg, downloadPng, downloadCsv }
}
