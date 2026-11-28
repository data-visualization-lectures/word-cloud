import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useI18n } from '../../i18n'
import type { CanvasBackground } from '../../types'
import { SceneSvg, type SceneScreenOptions, type SceneWordHandlers } from '../../lib/scene/SceneSvg'
import type { Scene, SceneWord } from '../../lib/scene/types'
import { WordTooltip, type TooltipState } from './WordTooltip'

interface PreviewCanvasProps {
  scene: Scene
  background: CanvasBackground
  showBoundingBoxes: boolean
  isCalculating: boolean
  /** 図に重ねて出す案内（語がないときなど） */
  message: string | null
  onExcludeWord: (text: string) => void
}

/** 画面に出す図。ツールチップの状態はここで持ち、語の要素はシーンが変わらない限り再描画しない */
export const PreviewCanvas = ({
  scene,
  background,
  showBoundingBoxes,
  isCalculating,
  message,
  onExcludeWord,
}: PreviewCanvasProps) => {
  const { t } = useI18n()
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)

  // イベントハンドラの参照を変えないよう、最新の onExcludeWord は ref 経由で呼ぶ
  const onExcludeRef = useRef(onExcludeWord)
  useEffect(() => {
    onExcludeRef.current = onExcludeWord
  }, [onExcludeWord])

  const handlers = useMemo<SceneWordHandlers>(() => {
    const show = (word: SceneWord, event: MouseEvent<SVGGElement>) => {
      const bounds = wrapperRef.current?.getBoundingClientRect()
      if (!bounds) return
      const x = event.clientX - bounds.left
      const y = event.clientY - bounds.top
      setTooltip({
        x,
        y,
        flipX: x > bounds.width * 0.6,
        flipY: y > bounds.height - 100,
        key: word.key,
      })
    }
    return {
      onEnter: show,
      onMove: show,
      onLeave: () => setTooltip(null),
      onClick: (word) => {
        onExcludeRef.current(word.data.text)
        setTooltip(null)
      },
    }
  }, [])

  const screen = useMemo<SceneScreenOptions>(
    () => ({ handlers, showBoxes: showBoundingBoxes }),
    [handlers, showBoundingBoxes],
  )

  const total = useMemo(() => scene.words.reduce((sum, word) => sum + word.data.value, 0), [scene.words])
  const tooltipWord = tooltip ? scene.words.find((word) => word.key === tooltip.key) : undefined

  return (
    <div
      className={`preview-canvas-wrapper canvas-${background}`}
      ref={wrapperRef}
      style={{ aspectRatio: `${scene.width / scene.height}`, height: 'auto' }}
    >
      <SceneSvg
        scene={scene}
        screen={screen}
        svgProps={{ className: 'preview-canvas', role: 'img', 'aria-label': t('preview.ariaLabel') }}
      />
      {isCalculating && <div className="preview-message">{t('preview.calculating')}</div>}
      {!isCalculating && message && <div className="preview-message">{message}</div>}
      {tooltip && tooltipWord && (
        <WordTooltip position={tooltip} word={tooltipWord.data} total={total} />
      )}
    </div>
  )
}
