import cloud from 'd3-cloud'
import { getFontOption } from '../../constants/fonts'
import type { WordCloudSettings, WordFrequency } from '../../types'
import { ensureFontsLoaded } from '../fonts'
import {
  fontSizeForValue,
  fontWeightForValue,
  getValueExtent,
  measureTextWidth,
  mulberry32,
} from '../scales'
import type { Rect } from './frame'
import type { LayoutInput, LayoutResult, LayoutWord } from './types'

/** 外接範囲。左上 (left, top) と右下 (right, bottom) */
export interface Bounds {
  left: number
  top: number
  right: number
  bottom: number
}

/** 配置盤（d3-cloud の座標）から論理キャンバスへの変換。p' = (p - origin) * scale + target */
export interface FitTransform {
  scale: number
  originX: number
  originY: number
  targetX: number
  targetY: number
}

/**
 * d3-cloud が各語に付ける値。d3-cloud 1.2.7 の index.js による。
 * - size: 整数に切り捨てた文字サイズ。スプライトは size + 1 px のフォントで描かれる
 * - x, y: 'word' イベント時点では配置盤の左上原点、'end' 後は配置盤の中心原点。
 *   テキストの送り幅の中央・アルファベットのベースラインの位置（回転の中心）
 * - width, height: 回転後のスプライトの大きさ。width は 32 の倍数に切り上げ、余白を含む
 * - x0, x1, y0, y1: (x, y) から見たスプライトの範囲。x0/x1 は ±width/2、y0 は上の空行を詰めた値
 * - sprite: 1行 width/32 個の 32bit 整数のビットマップ（行数は y1 - y0）。'end' の前に消される
 */
type CloudWord = WordFrequency & {
  index: number
  size?: number
  x?: number
  y?: number
  rotate?: number
  width?: number
  height?: number
  x0?: number
  x1?: number
  y0?: number
  y1?: number
  sprite?: number[]
  /** (x, y) から見た、インクのある画素の範囲（'word' イベントで記録する） */
  tight?: Bounds
}

const MAX_CLOUD_ATTEMPTS = 5
const FONT_SCALE_FACTOR = 0.85
/** 初回の文字サイズを決めるときに目標とする、配置盤の面積に対する語の面積の割合 */
const TARGET_FILL_RATIO = 0.4
const MIN_FONT_SCALE = 0.15
const MAX_FONT_SCALE = 1.6
/** 語の開始位置を配置盤の中心からどれだけ散らすか（d3-cloud の既定は 1 で、中央の半分の範囲） */
const START_JITTER = 0.2
/** 配置盤の長辺の px。d3-cloud のスプライト用キャンバスは 2048px 四方 */
const BOARD_LONG_SIDE = 1024
/** d3-cloud が一度に計算する時間（ms）。この間隔で処理を区切り、画面を固まらせない */
const TIME_INTERVAL_MS = 12
/** dominant-baseline: central の位置がアルファベットのベースラインから上へ何 em か（計測できないとき） */
const FALLBACK_CENTRAL_OFFSET = 0.38
/** plot の各辺から内側に空ける論理 px */
const FIT_SAFETY_MARGIN = 4

/** 回転角を並びのとおりに選ぶ。符号は変えない */
export const pickRotation = (rng: () => number, angles: number[]): number => {
  if (angles.length === 0) return 0
  const index = Math.min(angles.length - 1, Math.floor(rng() * angles.length))
  return angles[index] ?? 0
}

/**
 * スプライトのビットマップから、インクのある画素の範囲を (x, y) 基準で求める。
 * d3-cloud は列 i を x - width/2 + i、行 j を y + y0 + j に置く。
 */
export const spriteBounds = (
  sprite: ArrayLike<number>,
  width: number,
  y0: number,
  rows: number,
): Bounds | null => {
  const w32 = width >> 5
  if (w32 <= 0 || rows <= 0) return null
  let minCol = Infinity
  let maxCol = -Infinity
  let minRow = Infinity
  let maxRow = -Infinity
  for (let j = 0; j < rows; j += 1) {
    for (let k = 0; k < w32; k += 1) {
      const bits = sprite[j * w32 + k] >>> 0
      if (!bits) continue
      if (j < minRow) minRow = j
      if (j > maxRow) maxRow = j
      // 上位ビットが左の画素。最上位の立っているビットが最も左、最下位が最も右
      const first = k * 32 + Math.clz32(bits)
      const last = k * 32 + Math.clz32(bits & -bits)
      if (first < minCol) minCol = first
      if (last > maxCol) maxCol = last
    }
  }
  if (minRow === Infinity) return null
  const half = width / 2
  return {
    left: minCol - half,
    right: maxCol + 1 - half,
    top: y0 + minRow,
    bottom: y0 + maxRow + 1,
  }
}

/** 各語の (x, y) と相対範囲から、全体の外接範囲を求める */
export const unionBounds = (
  items: { x: number; y: number; bounds: Bounds }[],
): Bounds | null => {
  if (!items.length) return null
  const result: Bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const { x, y, bounds } of items) {
    result.left = Math.min(result.left, x + bounds.left)
    result.top = Math.min(result.top, y + bounds.top)
    result.right = Math.max(result.right, x + bounds.right)
    result.bottom = Math.max(result.bottom, y + bounds.bottom)
  }
  return result
}

/** 範囲を各辺 inset だけ内側へ縮める。幅・高さが 1 未満にはしない */
export const insetBounds = (bounds: Bounds, inset: number): Bounds => {
  const maxInsetX = Math.max(0, (bounds.right - bounds.left - 1) / 2)
  const maxInsetY = Math.max(0, (bounds.bottom - bounds.top - 1) / 2)
  const ix = Math.min(Math.max(0, inset), maxInsetX)
  const iy = Math.min(Math.max(0, inset), maxInsetY)
  return { left: bounds.left + ix, right: bounds.right - ix, top: bounds.top + iy, bottom: bounds.bottom - iy }
}

/** 矩形を各辺 margin だけ内側へ縮める。幅・高さは 1 未満にしない */
export const insetRect = (rect: Rect, margin: number): Rect => {
  const mx = Math.min(Math.max(0, margin), Math.max(0, (rect.width - 1) / 2))
  const my = Math.min(Math.max(0, margin), Math.max(0, (rect.height - 1) / 2))
  return { x: rect.x + mx, y: rect.y + my, width: rect.width - mx * 2, height: rect.height - my * 2 }
}

/** 範囲を縦横比を保ったまま rect に収まる最大の大きさにし、rect の中央に置く変換 */
export const fitBoundsToRect = (bounds: Bounds, rect: Rect): FitTransform => {
  const bw = Math.max(bounds.right - bounds.left, 1e-6)
  const bh = Math.max(bounds.bottom - bounds.top, 1e-6)
  const scale = Math.min(rect.width / bw, rect.height / bh)
  return {
    scale,
    originX: (bounds.left + bounds.right) / 2,
    originY: (bounds.top + bounds.bottom) / 2,
    targetX: rect.x + rect.width / 2,
    targetY: rect.y + rect.height / 2,
  }
}

export const applyFit = (fit: FitTransform, x: number, y: number) => ({
  x: (x - fit.originX) * fit.scale + fit.targetX,
  y: (y - fit.originY) * fit.scale + fit.targetY,
})

/**
 * ベースライン上の点（d3-cloud の回転中心）を、dominant-baseline: central で描くときの中心へ移す。
 * 文字の「上」方向は、時計回りに rotate 度回すと (sin, -cos) になる。
 */
export const baselineToCenter = (
  x: number,
  y: number,
  rotate: number,
  centralOffset: number,
) => {
  const rad = (rotate * Math.PI) / 180
  return { x: x + Math.sin(rad) * centralOffset, y: y - Math.cos(rad) * centralOffset }
}

/**
 * 初回の文字サイズの倍率を、語の面積の合計と配置盤の面積から見積もる。
 * 大きすぎると入りきらずに再試行が増え、小さすぎると画素単位の判定が粗くなる。
 */
export const estimateFontScale = (
  boxes: { width: number; height: number }[],
  board: { width: number; height: number },
  targetFill = TARGET_FILL_RATIO,
): number => {
  if (!boxes.length) return 1
  let area = 0
  let maxWidth = 0
  let maxHeight = 0
  for (const box of boxes) {
    area += box.width * box.height
    maxWidth = Math.max(maxWidth, box.width)
    maxHeight = Math.max(maxHeight, box.height)
  }
  if (area <= 0) return 1
  let scale = Math.sqrt((board.width * board.height * targetFill) / area)
  // 最大の語が配置盤に収まるようにする（回転しても入るよう短辺で見る）
  const longest = Math.max(maxWidth, maxHeight)
  if (longest > 0) scale = Math.min(scale, (Math.min(board.width, board.height) * 0.9) / longest)
  return Math.max(MIN_FONT_SCALE, Math.min(MAX_FONT_SCALE, scale))
}

/** 配置盤の大きさ。plot と同じ縦横比で、幅は 32 の倍数（d3-cloud の盤面の1行が 32px 単位のため） */
export const boardSizeForPlot = (plot: Rect): { width: number; height: number } => {
  const aspect = plot.width / Math.max(plot.height, 1)
  const rawWidth = aspect >= 1 ? BOARD_LONG_SIDE : BOARD_LONG_SIDE * aspect
  const width = Math.max(64, Math.round(rawWidth / 32) * 32)
  const height = Math.max(32, Math.round(width / aspect))
  return { width, height }
}

const centralOffsetCache = new Map<string, number>()

/** 描画フォントで、アルファベットのベースラインから central（em ボックスの中央）までの高さを em で測る */
const measureCentralOffset = (cssStack: string, weight: number): number => {
  const key = `${weight} ${cssStack}`
  const cached = centralOffsetCache.get(key)
  if (cached != null) return cached
  let ratio = FALLBACK_CENTRAL_OFFSET
  if (typeof document !== 'undefined') {
    const context = document.createElement('canvas').getContext('2d')
    if (context) {
      const size = 100
      context.font = `${weight} ${size}px ${cssStack}`
      context.textBaseline = 'alphabetic'
      const alphabetic = context.measureText('国').actualBoundingBoxAscent
      context.textBaseline = 'middle'
      const middle = context.measureText('国').actualBoundingBoxAscent
      const measured = (alphabetic - middle) / size
      if (Number.isFinite(measured) && measured > 0 && measured < 1) ratio = measured
    }
  }
  centralOffsetCache.set(key, ratio)
  return ratio
}

interface AttemptResult {
  placed: CloudWord[]
}

const runCloud = (
  words: CloudWord[],
  options: {
    board: { width: number; height: number }
    settings: WordCloudSettings
    cssStack: string
    fontScale: number
    sizes: number[]
    weights: number[]
    rotations: number[]
  },
  signal?: AbortSignal,
): Promise<AttemptResult | null> => {
  const { board, settings, cssStack, fontScale, sizes, weights, rotations } = options
  return new Promise((resolve) => {
    const rng = mulberry32((settings.layoutSeed || 1) >>> 0)
    // 開始位置を中心付近に寄せる。0.5 を中心に対称に縮めるので、渦巻きの向き（< 0.5）の確率は変わらない
    const random = () => 0.5 + (rng() - 0.5) * START_JITTER
    const placed: CloudWord[] = []
    const layout = cloud<CloudWord>()
      .size([board.width, board.height])
      .words(words.map((word) => ({ ...word })))
      .padding(settings.padding)
      .rotate((d) => rotations[d.index] ?? 0)
      .spiral(settings.spiral)
      .font(cssStack)
      .fontWeight((d) => weights[d.index] ?? settings.fontWeight)
      .fontSize((d) => Math.max(1, (sizes[d.index] ?? 1) * fontScale))
      .random(random)
      .timeInterval(TIME_INTERVAL_MS)

    const onAbort = () => {
      layout.stop()
      resolve(null)
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    layout.on('word', (d) => {
      // この時点ではスプライトが残っており、x, y は配置盤の左上原点
      if (d.sprite && d.width != null && d.y0 != null && d.y1 != null) {
        d.tight = spriteBounds(d.sprite, d.width, d.y0, d.y1 - d.y0) ?? undefined
      }
      if (!d.tight) {
        d.tight = { left: d.x0 ?? 0, right: d.x1 ?? 0, top: d.y0 ?? 0, bottom: d.y1 ?? 0 }
      }
      placed.push(d)
    })
    layout.on('end', () => {
      signal?.removeEventListener('abort', onAbort)
      if (signal?.aborted) return
      resolve({ placed })
    })
    layout.start()
  })
}

/**
 * ワードクラウドの配置を計算する。signal が中断されたら結果を返さない（Promise は解決しない）。
 *
 * d3-cloud の画素単位の衝突判定で配置した結果をそのまま使い、
 * インクのある画素の外接範囲を plot に収まる最大の大きさへ等倍率で拡大・縮小して中央に置く。
 */
export const computeCloudLayout = async (
  { words, settings, plot }: LayoutInput,
  signal?: AbortSignal,
): Promise<LayoutResult> => {
  const never = new Promise<LayoutResult>(() => {})
  if (!words.length) return { words: [], unplaced: [] }

  const [minValue, maxValue] = getValueExtent(words)
  const font = getFontOption(settings.fontFamilyId)
  const sizes = words.map((word) => fontSizeForValue(word.value, minValue, maxValue, settings))
  const weights = words.map((word) => fontWeightForValue(word.value, minValue, maxValue, settings))
  const angles = settings.rotationAngles.length > 0 ? settings.rotationAngles : [0]
  const rotationRng = mulberry32(((settings.layoutSeed || 1) ^ 0x9e3779b9) >>> 0)
  const rotations = words.map(() => pickRotation(rotationRng, angles))

  await ensureFontsLoaded(settings.fontFamilyId, Array.from(new Set(weights)), words.map((w) => w.text).join(''))
  if (signal?.aborted) return never

  const board = boardSizeForPlot(plot)
  const boxes = words.map((word, i) => {
    const size = sizes[i]
    const width = measureTextWidth(word.text, size, settings, weights[i]) + settings.padding * 2
    return { width, height: size + settings.padding * 2 }
  })
  let fontScale = estimateFontScale(boxes, board)
  const cloudWords: CloudWord[] = words.map((word, index) => ({ ...word, index }))

  let result: AttemptResult | null = null
  for (let attempt = 0; attempt < MAX_CLOUD_ATTEMPTS; attempt += 1) {
    result = await runCloud(cloudWords, {
      board, settings, cssStack: font.cssStack, fontScale, sizes, weights, rotations,
    }, signal)
    if (!result || signal?.aborted) return never
    if (result.placed.length >= words.length) break
    if (attempt < MAX_CLOUD_ATTEMPTS - 1) fontScale *= FONT_SCALE_FACTOR
  }
  if (!result) return never

  // 'end' 後の x, y は配置盤の中心原点
  const rawBounds = unionBounds(result.placed.map((d) => ({
    x: d.x ?? 0,
    y: d.y ?? 0,
    bounds: d.tight ?? { left: 0, right: 0, top: 0, bottom: 0 },
  })))
  if (!rawBounds) return { words: [], unplaced: [...words] }
  // スプライトには余白ぶんの縁取り（線幅 padding × 2）が含まれるので、外周だけ取り除く。
  // 画面の文字描画（ヒンティング・アンチエイリアス）とスプライトの差で端がはみ出さないよう、少し内側に収める
  const fit = fitBoundsToRect(insetBounds(rawBounds, settings.padding), insetRect(plot, FIT_SAFETY_MARGIN))

  const layoutWords = result.placed
    .slice()
    .sort((a, b) => a.index - b.index)
    .map<LayoutWord>((d) => {
      const rotate = d.rotate ?? 0
      const fontWeight = weights[d.index] ?? settings.fontWeight
      // スプライトは size + 1 px で描かれているので、同じ大きさを等倍率で拡大して描く
      const fontSize = ((d.size ?? 0) + 1) * fit.scale
      const anchor = applyFit(fit, d.x ?? 0, d.y ?? 0)
      const center = baselineToCenter(
        anchor.x,
        anchor.y,
        rotate,
        measureCentralOffset(font.cssStack, fontWeight) * fontSize,
      )
      return {
        text: d.text,
        value: d.value,
        pos: d.pos,
        fontSize,
        fontWeight,
        radius: 0,
        x: center.x,
        y: center.y,
        rotate,
        width: measureTextWidth(d.text, fontSize, settings, fontWeight),
        height: fontSize,
        showLabel: true,
      }
    })

  const placedIndexes = new Set(result.placed.map((d) => d.index))
  return {
    words: layoutWords,
    unplaced: words.filter((_, index) => !placedIndexes.has(index)),
  }
}
