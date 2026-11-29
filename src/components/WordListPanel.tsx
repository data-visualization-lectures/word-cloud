import { useMemo, useState } from 'react'
import type { PosType, WordFrequency } from '../types'
import { useI18n } from '../i18n'
import { POS_LABEL_KEYS } from '../constants/pos'
import './wordList.css'

interface WordListPanelProps {
  words: WordFrequency[]
  onExclude: (text: string) => void
  onMerge: (texts: string[]) => void
}

export const WordListPanel = ({ words, onExclude, onMerge }: WordListPanelProps) => {
  const { t } = useI18n()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const total = useMemo(
    () => words.reduce((sum, word) => sum + word.value, 0),
    [words],
  )
  const maxValue = useMemo(
    () => words.reduce((max, word) => Math.max(max, word.value), 0),
    [words],
  )

  const posLabel = (pos: string | undefined) => {
    if (!pos) return ''
    return Object.prototype.hasOwnProperty.call(POS_LABEL_KEYS, pos)
      ? t(POS_LABEL_KEYS[pos as PosType])
      : pos
  }

  const toggleSelected = (text: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(text)) next.delete(text)
      else next.add(text)
      return next
    })
  }

  const handleMerge = () => {
    const texts = words.map((word) => word.text).filter((text) => selected.has(text))
    if (texts.length < 2) return
    onMerge(texts)
    setSelected(new Set())
  }

  if (!words.length) return null

  return (
    <div className="word-list">
      <p className="field-hint">{t('wordList.hint')}</p>
      <div className="word-list-actions">
        <button
          type="button"
          className="button-secondary compact-button"
          onClick={handleMerge}
          disabled={selected.size < 2}
        >
          {t('controls.merge')}
        </button>
      </div>
      <div className="word-list-table-wrap">
        <table className="word-list-table">
          <colgroup>
            <col className="wl-col-select" />
            <col className="wl-col-term" />
            {/* 棒の幅を保つため、桁数に応じて列を広げる */}
            <col className="wl-col-freq" style={{ width: `calc(2.6rem + ${String(maxValue).length}ch)` }} />
            <col className="wl-col-share" />
            <col className="wl-col-pos" />
            <col className="wl-col-action" />
          </colgroup>
          <thead>
            <tr>
              <th aria-label={t('wordList.select')} />
              <th>{t('wordList.term')}</th>
              <th title={t('controls.frequency')}>{t('controls.frequency')}</th>
              <th className="numeric" title={t('controls.share')}>
                {t('controls.share')}
              </th>
              <th title={t('controls.posFilter')}>{t('wordList.pos')}</th>
              <th aria-label={t('controls.exclude')} />
            </tr>
          </thead>
          <tbody>
            {words.map((word) => {
              const share = total > 0 ? (word.value / total) * 100 : 0
              const barWidth = maxValue > 0 ? (word.value / maxValue) * 100 : 0
              const pos = posLabel(word.pos)
              return (
                <tr key={word.text}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(word.text)}
                      onChange={() => toggleSelected(word.text)}
                      aria-label={word.text}
                    />
                  </td>
                  <td className="word-list-term" title={word.text}>
                    {word.text}
                  </td>
                  <td>
                    <div className="wl-freq">
                      <span className="wl-bar-track" aria-hidden="true">
                        <span className="wl-bar" style={{ width: `${barWidth}%` }} />
                      </span>
                      <span className="wl-freq-value">{word.value}</span>
                    </div>
                  </td>
                  <td className="numeric">{share.toFixed(1)}%</td>
                  <td className="wl-pos" title={pos}>
                    {pos}
                  </td>
                  <td className="wl-action">
                    <button
                      type="button"
                      className="text-button wl-exclude"
                      onClick={() => onExclude(word.text)}
                      aria-label={`${t('controls.exclude')}: ${word.text}`}
                      title={t('controls.exclude')}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
