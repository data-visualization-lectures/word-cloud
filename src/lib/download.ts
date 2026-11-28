/** オブジェクト URL を解放するまでの待ち時間。保存の開始より前に解放すると失敗するブラウザがある */
const REVOKE_DELAY_MS = 10_000

/** Blob をファイルとして保存する */
export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
}
