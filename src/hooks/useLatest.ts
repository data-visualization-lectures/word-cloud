import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * 外部（ヘッダーのコールバックや非同期処理）から呼ばれる関数が、
 * 登録し直さなくても常に最新の値・ハンドラを参照できるようにする ref。
 */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value)
  useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}
