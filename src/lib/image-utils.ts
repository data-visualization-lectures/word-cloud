export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      resolve(reader.result as string)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export const downloadFileName = (base: string, extension: string, projectName?: string) => {
  const date = new Date().toISOString().slice(0, 10)
  const safeName = (projectName || base)
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim()
    .slice(0, 40) || base
  return `${safeName}-${date}.${extension}`
}
