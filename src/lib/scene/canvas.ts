import type { Scene, SceneRect, SceneText } from './types'

const FONT_LOAD_TIMEOUT_MS = 4000

const ALIGN: Record<SceneText['anchor'], CanvasTextAlign> = {
  start: 'left',
  middle: 'center',
  end: 'right',
}

/** シーンで使う文字とウェイトの Web フォントを読み込み終えるまで待つ（失敗・時間切れでも続行） */
const waitForFonts = async (scene: Scene) => {
  if (typeof document === 'undefined' || !document.fonts) return
  const texts: { weight: number; text: string }[] = []
  if (scene.title) texts.push({ weight: scene.title.fontWeight, text: scene.title.text })
  if (scene.source) texts.push({ weight: scene.source.fontWeight, text: scene.source.text })
  for (const word of scene.words) {
    if (word.label) texts.push({ weight: word.label.fontWeight, text: word.label.text })
  }
  for (const shape of scene.legend) {
    if (shape.kind === 'text') texts.push({ weight: shape.fontWeight, text: shape.text })
  }
  const byWeight = new Map<number, Set<string>>()
  for (const { weight, text } of texts) {
    const chars = byWeight.get(weight) ?? new Set<string>()
    for (const char of text) chars.add(char)
    byWeight.set(weight, chars)
  }
  const loading = Promise.all([...byWeight].map(([weight, chars]) => (
    document.fonts.load(`${weight} 32px ${scene.fontFamily}`, [...chars].join('') || 'あA')
  )))
  // 読み込みが終わらない場合でも、時間切れで代替フォントのまま描く
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, FONT_LOAD_TIMEOUT_MS) })
  try {
    await Promise.race([Promise.all([loading, document.fonts.ready]), timeout])
  } catch {
    // 代替フォントで続行する
  } finally {
    clearTimeout(timer)
  }
}

const fillText = (ctx: CanvasRenderingContext2D, text: SceneText, fontFamily: string) => {
  ctx.fillStyle = text.fill
  ctx.font = `${text.fontWeight} ${text.fontSize}px ${fontFamily}`
  ctx.textAlign = ALIGN[text.anchor]
  ctx.textBaseline = text.baseline
  ctx.fillText(text.text, text.x, text.y)
}

const fillRect = (ctx: CanvasRenderingContext2D, rect: SceneRect) => {
  if (typeof rect.fill === 'string') {
    ctx.fillStyle = rect.fill
  } else {
    const { gradient } = rect.fill
    const linear = ctx.createLinearGradient(rect.x, 0, rect.x + rect.width, 0)
    gradient.forEach((color, index) => {
      linear.addColorStop(gradient.length > 1 ? index / (gradient.length - 1) : 0, color)
    })
    ctx.fillStyle = linear
  }
  ctx.beginPath()
  if (rect.radius && typeof ctx.roundRect === 'function') {
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, rect.radius)
  } else {
    ctx.rect(rect.x, rect.y, rect.width, rect.height)
  }
  ctx.fill()
}

/** シーンを Canvas に描く。scale は論理キャンバスに対する倍率 */
export const drawSceneToCanvas = (scene: Scene, scale: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(scene.width * scale))
  canvas.height = Math.max(1, Math.round(scene.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get canvas context')

  ctx.scale(scale, scale)
  if (scene.background) {
    ctx.fillStyle = scene.background
    ctx.fillRect(0, 0, scene.width, scene.height)
  }

  if (scene.title) fillText(ctx, scene.title, scene.fontFamily)
  if (scene.source) fillText(ctx, scene.source, scene.fontFamily)

  for (const word of scene.words) {
    if (word.circle) {
      ctx.beginPath()
      ctx.arc(word.x, word.y, word.circle.r, 0, Math.PI * 2)
      ctx.fillStyle = word.circle.fill
      ctx.fill()
    }
    if (!word.label) continue
    ctx.save()
    ctx.translate(word.x, word.y)
    ctx.rotate((word.rotate * Math.PI) / 180)
    fillText(ctx, {
      ...word.label,
      x: 0,
      y: 0,
      anchor: 'middle',
      baseline: 'middle',
    }, scene.fontFamily)
    ctx.restore()
  }

  for (const shape of scene.legend) {
    if (shape.kind === 'text') {
      fillText(ctx, shape, scene.fontFamily)
    } else if (shape.kind === 'rect') {
      fillRect(ctx, shape)
    } else {
      ctx.beginPath()
      ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2)
      ctx.fillStyle = shape.fill
      ctx.fill()
    }
  }

  return canvas
}

/** シーンを PNG にする。背景が null なら透明のまま */
export const sceneToPngBlob = async (scene: Scene, scale: number): Promise<Blob> => {
  await waitForFonts(scene)
  const canvas = drawSceneToCanvas(scene, scale)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Failed to create PNG blob'))
    }, 'image/png')
  })
}
