import { POS_LABEL_KEYS } from '../../constants/pos'
import { useI18n } from '../../i18n'
import type { LayoutWord } from '../../lib/layout/types'
import type { PosType } from '../../types'

export interface TooltipState {
  /** ツールチップを出す位置（図の枠の左上からの px） */
  x: number
  y: number
  /** カーソルが図の右側・下側にあるとき、はみ出さないよう反対側に出す */
  flipX: boolean
  flipY: boolean
  /** 語のテキスト（現在の配置から最新のデータを引く） */
  key: string
}

interface WordTooltipProps {
  position: TooltipState
  word: LayoutWord
  /** 表示中の語の出現回数の合計 */
  total: number
}

const OFFSET = 12

export const WordTooltip = ({ position, word, total }: WordTooltipProps) => {
  const { t } = useI18n()
  const share = total > 0 ? ((word.value / total) * 100).toFixed(1) : '0.0'
  const posLabel = word.pos && word.pos in POS_LABEL_KEYS
    ? t(POS_LABEL_KEYS[word.pos as PosType])
    : word.pos

  return (
    <div
      className="word-tooltip"
      role="tooltip"
      style={{
        left: position.flipX ? position.x - OFFSET : position.x + OFFSET,
        top: position.flipY ? position.y - OFFSET : position.y + OFFSET,
        transform: `translate(${position.flipX ? '-100%' : '0'}, ${position.flipY ? '-100%' : '0'})`,
      }}
    >
      <strong>{word.text}</strong>
      <span>{t('preview.tooltipCount')}: {word.value}</span>
      <span>{t('preview.tooltipShare')}: {share}%</span>
      {posLabel && <span>{t('preview.tooltipPos')}: {posLabel}</span>}
    </div>
  )
}
