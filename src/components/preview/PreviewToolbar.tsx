import { useI18n } from '../../i18n'
import type { ViewMode } from '../../types'

const PNG_SCALES = [1, 2, 3]

interface PreviewToolbarProps {
  placedCount: number
  unplacedCount: number
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onRelayout: () => void
  /** 論理キャンバスの大きさ（PNG の画素数の表示に使う） */
  canvasWidth: number
  canvasHeight: number
  pngScale: number
  onPngScaleChange: (scale: number) => void
  canExportImage: boolean
  canExportCsv: boolean
  onDownloadSvg: () => void
  onDownloadPng: () => void
  onDownloadCsv: () => void
}

export const PreviewToolbar = ({
  placedCount,
  unplacedCount,
  viewMode,
  onViewModeChange,
  onRelayout,
  canvasWidth,
  canvasHeight,
  pngScale,
  onPngScaleChange,
  canExportImage,
  canExportCsv,
  onDownloadSvg,
  onDownloadPng,
  onDownloadCsv,
}: PreviewToolbarProps) => {
  const { t } = useI18n()

  return (
    <header className="preview-header">
      <p className="preview-meta">
        {t('preview.wordCount')}: <strong>{placedCount}</strong>
        {unplacedCount > 0 && (
          <span className="preview-unplaced" title={t('preview.unplacedHint')}>
            {t('preview.unplaced', { count: unplacedCount })}
          </span>
        )}
        {placedCount > 0 && <span className="preview-hint">{t('preview.clickToExclude')}</span>}
      </p>
      <div className="download-buttons">
        <select
          className="view-mode-select"
          value={viewMode}
          onChange={(event) => onViewModeChange(event.target.value as ViewMode)}
        >
          <option value="cloud">{t('preview.viewCloud')}</option>
          <option value="bubble">{t('preview.viewBubble')}</option>
        </select>
        <button type="button" className="button-secondary compact-button" onClick={onRelayout} disabled={!placedCount}>
          {t('preview.relayout')}
        </button>
        <label className="png-scale">
          {t('preview.pngScale')}
          <select value={pngScale} onChange={(event) => onPngScaleChange(Number(event.target.value))}>
            {PNG_SCALES.map((scale) => (
              <option key={scale} value={scale}>
                {`${scale}x (${Math.round(canvasWidth * scale)}×${Math.round(canvasHeight * scale)}px)`}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={onDownloadSvg} disabled={!canExportImage}>SVG</button>
        <button type="button" onClick={onDownloadPng} disabled={!canExportImage}>PNG</button>
        <button type="button" onClick={onDownloadCsv} disabled={!canExportCsv}>CSV</button>
      </div>
    </header>
  )
}
