import { useEffect, useRef, type RefObject } from 'react'
import noUiSlider, { type API as NoUiSliderApi, type Options as NoUiSliderOptions } from 'nouislider'

/** スライダーの構造。変わるたびに作り直すため、呼び出し側はモジュール定数として渡す */
export interface SliderConfig {
  min: number
  max: number
  step: number
  /** 2つのつまみの最小間隔 */
  margin?: number
  /** 値の区間ごとに塗るかどうか（つまみの数 + 1 個） */
  connect: boolean[]
  behaviour?: string
  pips: NoUiSliderOptions['pips']
}

interface UseNoUiSliderParams {
  config: SliderConfig
  /** つまみの現在値（1つまたは2つ）。変わるとスライダーへ反映する */
  value: readonly number[]
  /** ドラッグを離した・キー操作で確定したときに呼ばれる */
  onChange: (values: number[]) => void
  /** ドラッグ中に呼ばれる */
  onSlide?: (values: number[]) => void
  /** 操作を終えたときに、値が変わっていなくても必ず呼ばれる */
  onEnd?: () => void
}

const toNumbers = (values: (number | string)[]) => values.map((value) => Math.round(Number(value)))

/**
 * noUiSlider の生成・破棄、外部の値との同期、変更通知をまとめた hook。
 * 戻り値の ref をスライダーの div に付ける。通知は常に最新の value とコールバックを使う。
 */
export const useNoUiSlider = ({
  config,
  value,
  onChange,
  onSlide,
  onEnd,
}: UseNoUiSliderParams): RefObject<HTMLDivElement | null> => {
  const targetRef = useRef<HTMLDivElement | null>(null)
  const sliderRef = useRef<NoUiSliderApi | null>(null)
  const latest = useRef({ value, onChange, onSlide, onEnd })

  // 生成・同期の effect より先に宣言し、毎レンダーで最新の値とコールバックを保持する
  useEffect(() => {
    latest.current = { value, onChange, onSlide, onEnd }
  })

  useEffect(() => {
    const target = targetRef.current
    if (!target) return
    const { min, max, step, margin, connect, behaviour, pips } = config
    const start = latest.current.value
    const slider = noUiSlider.create(target, {
      start: start.length === 1 ? start[0] : [...start],
      range: { min, max },
      step,
      ...(margin === undefined ? {} : { margin }),
      connect,
      ...(behaviour === undefined ? {} : { behaviour }),
      tooltips: false,
      format: { to: (v: number) => Math.round(v).toString(), from: Number },
      pips,
    })
    const parse = (values: (number | string)[]) => {
      const numbers = toNumbers(values)
      return numbers.some(Number.isNaN) ? null : numbers
    }
    slider.on('slide', (values) => {
      const numbers = parse(values)
      if (numbers) latest.current.onSlide?.(numbers)
    })
    slider.on('change', (values) => {
      latest.current.onEnd?.()
      const numbers = parse(values)
      if (!numbers) return
      // つまみを押しただけで値が変わっていないときは、確定の通知をしない（無駄な再配置を避ける）
      const current = latest.current.value
      const unchanged = numbers.length === current.length && numbers.every((n, i) => n === current[i])
      if (!unchanged) latest.current.onChange(numbers)
    })
    sliderRef.current = slider
    return () => {
      slider.destroy()
      sliderRef.current = null
    }
  }, [config])

  const valueKey = value.join(',')
  useEffect(() => {
    const slider = sliderRef.current
    if (!slider) return
    const next = latest.current.value
    slider.set(next.length === 1 ? next[0] : [...next])
  }, [valueKey])

  return targetRef
}
