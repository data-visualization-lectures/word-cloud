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

/** 書き出すファイルの名前。プロジェクト名があればそれを使い、日付を付ける */
export const downloadFileName = (base: string, extension: string, projectName?: string) => {
  const date = new Date().toISOString().slice(0, 10)
  const safeName = (projectName || base)
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim()
    .slice(0, 40) || base
  return `${safeName}-${date}.${extension}`
}

/** Blob を data URI（base64）にする。保存時のサムネイルに使う */
export const blobToDataUri = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
