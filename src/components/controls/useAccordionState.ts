import { useState } from 'react'

export type AccordionId = 'text' | 'wordList' | 'analysis' | 'style' | 'stopwords' | 'advanced'

type OpenState = Record<AccordionId, boolean>

/** 生成済みなら語リストとスタイルを開き、テキスト入力を閉じる。未生成ならテキスト入力だけ開く */
const applyGeneratedLayout = (open: OpenState, hasGenerated: boolean): OpenState => ({
  ...open,
  text: !hasGenerated,
  wordList: hasGenerated,
  style: hasGenerated,
})

const initialOpenState = (hasGenerated: boolean): OpenState =>
  applyGeneratedLayout(
    { text: false, wordList: false, analysis: false, style: false, stopwords: false, advanced: false },
    hasGenerated,
  )

/**
 * アコーディオンの開閉状態。hasGenerated が切り替わったとき（初回生成・保存データの読み込み）に
 * 開閉を整え直すので、親が key でパネルを作り直す必要はない。
 */
export const useAccordionState = (hasGenerated: boolean) => {
  const [state, setState] = useState(() => ({
    open: initialOpenState(hasGenerated),
    seenHasGenerated: hasGenerated,
  }))

  // 描画中に、前回の描画から hasGenerated が変わったかを見て状態を更新する（React 推奨の書き方）
  if (state.seenHasGenerated !== hasGenerated) {
    setState({
      open: applyGeneratedLayout(state.open, hasGenerated),
      seenHasGenerated: hasGenerated,
    })
  }

  const toggle = (id: AccordionId) =>
    setState((prev) => ({ ...prev, open: { ...prev.open, [id]: !prev.open[id] } }))

  /** 生成済みの状態で再生成したときに、生成後の開閉へ戻す */
  const showGeneratedLayout = () =>
    setState((prev) => ({ ...prev, open: applyGeneratedLayout(prev.open, true) }))

  return { open: state.open, toggle, showGeneratedLayout }
}
