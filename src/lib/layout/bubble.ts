import { forceSimulation, type SimulationNodeDatum } from 'd3-force'
import type { WordCloudSettings } from '../../types'
import { fontWeightForValue, getValueExtent, measureTextWidth, mulberry32 } from '../scales'
import type { Rect } from './frame'
import type { LayoutInput, LayoutResult, LayoutWord } from './types'

/** ラベルを出す最小の文字サイズ（px） */
export const MIN_BUBBLE_LABEL_SIZE = 12

/** 初期配置で見込む充填率（円の総面積 ÷ 配置領域の面積） */
const INITIAL_DENSITY = 0.62
const FIRST_TICKS = 260
const REFINE_TICKS = 90
const REFINE_ROUNDS = 5

interface BubbleNode extends SimulationNodeDatum {
  index: number
  /** 頻度の平方根。最終的な半径はこれに共通の倍率を掛けたもの */
  base: number
  /** 中心へ引く強さ（大きい円ほど強く引き、中央に集める） */
  pull: number
  x: number
  y: number
}

interface Placement {
  xs: Float64Array
  ys: Float64Array
  /** 半径 = base × scale */
  scale: number
}

/**
 * 中心へ引く力。等高線が配置領域と同じ縦横比の超楕円 u⁴ + v⁴ = c になるポテンシャルの勾配に沿って引く。
 * 楕円（u² + v²）より角まで円が広がり、横長・縦長の領域を使い切りやすい。
 */
const forceShape = (cx: number, cy: number, halfW: number, halfH: number) => {
  let nodes: BubbleNode[] = []
  const scale = halfW * halfH
  const force = (alpha: number) => {
    for (const node of nodes) {
      const u = (node.x - cx) / halfW
      const v = (node.y - cy) / halfH
      // ρ = (u⁴ + v⁴)^(1/4)。勾配 ρ∇ρ = (u³, v³) / ρ²
      const u2 = u * u
      const v2 = v * v
      const rho2 = Math.sqrt(u2 * u2 + v2 * v2)
      if (rho2 < 1e-12) continue
      const k = (node.pull * alpha * scale) / rho2
      node.vx = (node.vx ?? 0) - (k * u2 * u) / halfW
      node.vy = (node.vy ?? 0) - (k * v2 * v) / halfH
    }
  }
  force.initialize = (next: BubbleNode[]) => {
    nodes = next
  }
  return force
}

/**
 * 衝突の力。d3.forceCollide と同じく次の位置（x + vx）で重なりを見て速度を補正するが、
 * 半径の差が大きい円の集まりでは四分木より x 方向の掃引のほうが速いので、掃引で近傍を探す。
 */
const forceSweepCollide = (radius: (node: BubbleNode) => number, strength: number, iterations: number) => {
  let nodes: BubbleNode[] = []
  let radii = new Float64Array(0)
  let order: number[] = []
  const px = { value: new Float64Array(0) }
  const force = () => {
    const count = nodes.length
    const xs = px.value
    for (let iter = 0; iter < iterations; iter += 1) {
      for (let i = 0; i < count; i += 1) xs[i] = nodes[i].x + (nodes[i].vx ?? 0) - radii[i]
      // 前回の並びはほぼ整列しているので挿入ソートで十分速い
      for (let i = 1; i < count; i += 1) {
        const item = order[i]
        const key = xs[item]
        let j = i - 1
        while (j >= 0 && xs[order[j]] > key) {
          order[j + 1] = order[j]
          j -= 1
        }
        order[j + 1] = item
      }
      for (let a = 0; a < count; a += 1) {
        const i = order[a]
        const ni = nodes[i]
        const ri = radii[i]
        const xi = ni.x + (ni.vx ?? 0)
        const yi = ni.y + (ni.vy ?? 0)
        const right = xi + ri
        for (let b = a + 1; b < count; b += 1) {
          const j = order[b]
          if (xs[j] >= right) break
          const nj = nodes[j]
          const rj = radii[j]
          let dx = xi - nj.x - (nj.vx ?? 0)
          let dy = yi - nj.y - (nj.vy ?? 0)
          const r = ri + rj
          let d2 = dx * dx + dy * dy
          if (d2 >= r * r) continue
          if (d2 < 1e-12) {
            const angle = ((i * 2.399963 + j) % 6.283185307179586)
            dx = Math.cos(angle) * 1e-3
            dy = Math.sin(angle) * 1e-3
            d2 = 1e-6
          }
          const d = Math.sqrt(d2)
          const l = ((r - d) / d) * strength
          const wi = (rj * rj) / (ri * ri + rj * rj)
          ni.vx = (ni.vx ?? 0) + dx * l * wi
          ni.vy = (ni.vy ?? 0) + dy * l * wi
          nj.vx = (nj.vx ?? 0) - dx * l * (1 - wi)
          nj.vy = (nj.vy ?? 0) - dy * l * (1 - wi)
        }
      }
    }
  }
  force.initialize = (next: BubbleNode[]) => {
    nodes = next
    radii = Float64Array.from(nodes, radius)
    order = nodes.map((_, i) => i)
    px.value = new Float64Array(nodes.length)
  }
  return force
}

/**
 * 重なり（間隔 gap を含む）が残っていれば押し広げる。近傍は x 方向の掃引で探す。
 * 掃引の並びは各回の始めに作るので見落としがありうるが、間隔の保証は finalize が全組で行う。
 */
const separate = (nodes: BubbleNode[], scale: number, gap: number, passes: number) => {
  const count = nodes.length
  const order = nodes.map((_, i) => i)
  const left = new Float64Array(count)
  for (let pass = 0; pass < passes; pass += 1) {
    let moved = false
    for (let i = 0; i < count; i += 1) left[i] = nodes[i].x - nodes[i].base * scale
    order.sort((p, q) => left[p] - left[q] || p - q)
    for (let ai = 0; ai < count; ai += 1) {
      const i = order[ai]
      const a = nodes[i]
      const ra = a.base * scale
      for (let bi = ai + 1; bi < count; bi += 1) {
        const j = order[bi]
        if (left[j] >= a.x + ra + gap) break
        const b = nodes[j]
        const rb = b.base * scale
        const need = ra + rb + gap
        let dx = b.x - a.x
        let dy = b.y - a.y
        const d2 = dx * dx + dy * dy
        if (d2 >= need * need) continue
        let d = Math.sqrt(d2)
        if (d < 1e-9) {
          // 同じ位置に重なった円は、添字から決まる向きへ離す（乱数を使わず再現性を保つ）
          const angle = (i * 2.399963 + j) % (Math.PI * 2)
          dx = Math.cos(angle)
          dy = Math.sin(angle)
          d = 1
        }
        // 面積の小さい円ほど大きく動かす
        const wa = rb * rb
        const wb = ra * ra
        const total = wa + wb || 1
        const push = (need - d) * 1.0001 + 1e-6
        const ux = dx / d
        const uy = dy / d
        a.x -= ux * push * (wa / total)
        a.y -= uy * push * (wa / total)
        b.x += ux * push * (wb / total)
        b.y += uy * push * (wb / total)
        moved = true
      }
    }
    if (!moved) return
  }
}

/**
 * 中心を固定したまま、円どうしの間隔が gap 以上になる最大の半径倍率を求め、
 * そのうえで plot に収まる最大の大きさへ等倍率で拡大する。
 * 拡大は位置と半径に同じ倍率を掛けるので、間隔は広がるだけで重なりは生じない。
 */
const finalize = (nodes: BubbleNode[], scale: number, gap: number, plot: Rect): Placement => {
  const count = nodes.length
  // まず plot に合わせて位置と半径を等倍率で揃える（縮小もありうるので、間隔の確保はこのあと）
  const fitted = fitToPlot(
    nodes.map((node) => node.x),
    nodes.map((node) => node.y),
    nodes,
    scale,
    plot,
  )
  let radiusScale = fitted.scale
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      const dx = fitted.xs[j] - fitted.xs[i]
      const dy = fitted.ys[j] - fitted.ys[i]
      const d = Math.sqrt(dx * dx + dy * dy)
      const limit = ((d - gap) / (nodes[i].base + nodes[j].base)) * (1 - 1e-9)
      if (limit < radiusScale) radiusScale = limit
    }
  }
  radiusScale = Math.max(radiusScale, 1e-9)
  // 半径を縮めた分の余白を埋めるよう拡大する（倍率は 1 以上なので間隔は狭まらない）
  return fitToPlot(Array.from(fitted.xs), Array.from(fitted.ys), nodes, radiusScale, plot)
}

const fitToPlot = (
  inXs: number[],
  inYs: number[],
  nodes: BubbleNode[],
  radiusScale: number,
  plot: Rect,
): Placement => {
  const count = nodes.length
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < count; i += 1) {
    const r = nodes[i].base * radiusScale
    minX = Math.min(minX, inXs[i] - r)
    maxX = Math.max(maxX, inXs[i] + r)
    minY = Math.min(minY, inYs[i] - r)
    maxY = Math.max(maxY, inYs[i] + r)
  }
  const fit = Math.min(plot.width / (maxX - minX), plot.height / (maxY - minY))
  // 浮動小数の誤差で plot の外へ出ないよう、わずかに内側へ寄せる
  const f = fit * (1 - 1e-9)
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  const cx = plot.x + plot.width / 2
  const cy = plot.y + plot.height / 2
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  for (let i = 0; i < count; i += 1) {
    xs[i] = cx + (inXs[i] - midX) * f
    ys[i] = cy + (inYs[i] - midY) * f
  }
  return { xs, ys, scale: radiusScale * f }
}

/** 配置した円の集まりの外接矩形の縦横比（幅 ÷ 高さ） */
const aspectOf = ({ xs, ys, scale }: Placement, nodes: BubbleNode[]) => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  nodes.forEach((node, i) => {
    const r = node.base * scale
    minX = Math.min(minX, xs[i] - r)
    maxX = Math.max(maxX, xs[i] + r)
    minY = Math.min(minY, ys[i] - r)
    maxY = Math.max(maxY, ys[i] + r)
  })
  return (maxX - minX) / (maxY - minY)
}

const runSimulation = (
  nodes: BubbleNode[],
  scale: number,
  gap: number,
  plot: Rect,
  stretch: number,
  ticks: number,
  alpha: number,
  rng: () => number,
) => {
  const cx = plot.x + plot.width / 2
  const cy = plot.y + plot.height / 2
  const s = Math.sqrt(stretch)
  const simulation = forceSimulation<BubbleNode>(nodes)
    .randomSource(rng)
    .alpha(alpha)
    .alphaDecay(1 - Math.pow(0.001, 1 / ticks))
    .velocityDecay(0.35)
    .force('shape', forceShape(cx, cy, (plot.width / 2) * s, plot.height / 2 / s))
    .force('collide', forceSweepCollide((node) => node.base * scale + gap / 2, 0.9, 2))
    .stop()
  simulation.tick(ticks)
  for (const node of nodes) {
    node.vx = 0
    node.vy = 0
  }
}

/** 円の内側に収まる最大の文字サイズ。上限は fontSizeRange の最大値 */
export const fitLabelSize = (
  text: string,
  radius: number,
  settings: WordCloudSettings,
  fontWeight: number,
) => {
  const maxSize = settings.fontSizeRange[1]
  // 円の縁から少し内側に余白を取る
  const inner = radius - Math.max(2, radius * 0.08)
  if (inner <= 0 || !text) return 0
  const reference = 100
  const ratio = measureTextWidth(text, reference, settings, fontWeight) / reference
  // 文字の外接矩形（幅 ratio·s、高さ s）の対角線が内側の円の直径に収まる大きさ
  let size = Math.min(maxSize, Math.floor((2 * inner) / Math.sqrt(ratio * ratio + 1)))
  const fits = (s: number) => {
    const w = measureTextWidth(text, s, settings, fontWeight)
    return (w / 2) ** 2 + (s / 2) ** 2 <= inner * inner
  }
  while (size >= MIN_BUBBLE_LABEL_SIZE && !fits(size)) size -= 1
  return size >= MIN_BUBBLE_LABEL_SIZE ? size : 0
}

export const computeBubbleLayout = ({ words, settings, plot }: LayoutInput): LayoutResult => {
  const positive = words.filter((word) => word.value > 0 && Number.isFinite(word.value))
  const unplaced = words.filter((word) => !(word.value > 0 && Number.isFinite(word.value)))
  if (!positive.length || plot.width <= 0 || plot.height <= 0) {
    return { words: [], unplaced: [...unplaced, ...positive] }
  }

  const rng = mulberry32(settings.layoutSeed)
  // 同じ頻度の語の並びをシードで決める（シャッフルしてから安定ソート）
  const ordered = [...positive]
  for (let i = ordered.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[ordered[i], ordered[j]] = [ordered[j], ordered[i]]
  }
  ordered.sort((a, b) => b.value - a.value)

  const gap = Math.max(0, settings.padding)
  const cx = plot.x + plot.width / 2
  const cy = plot.y + plot.height / 2
  const bases = ordered.map((word) => Math.sqrt(word.value))
  const maxBase = bases[0]
  const totalBaseArea = bases.reduce((sum, b) => sum + Math.PI * b * b, 0)

  // 初期の半径倍率は、円の総面積が配置領域のおよそ INITIAL_DENSITY を占める大きさ
  let scale = Math.sqrt((INITIAL_DENSITY * plot.width * plot.height) / totalBaseArea)

  // 大きい順に、領域と同じ縦横比の楕円上へ内側から外側へ並べる（大きい円ほど中央）
  const halfW = plot.width / 2
  const halfH = plot.height / 2
  const golden = Math.PI * (3 - Math.sqrt(5))
  const phase = rng() * Math.PI * 2
  let cumulative = 0
  const nodes: BubbleNode[] = ordered.map((_, i) => {
    const area = Math.PI * bases[i] * bases[i]
    const rho = Math.sqrt((cumulative + area / 2) / totalBaseArea) * Math.sqrt(INITIAL_DENSITY)
    cumulative += area
    const angle = phase + i * golden + (rng() - 0.5) * 0.3
    return {
      index: i,
      base: bases[i],
      pull: 0.04 * (0.35 + 0.65 * (bases[i] / maxBase)),
      x: cx + Math.cos(angle) * rho * halfW,
      y: cy + Math.sin(angle) * rho * halfH,
    }
  })

  let best: Placement | null = null
  let stretch = 1
  if (nodes.length === 1) {
    nodes[0].x = cx
    nodes[0].y = cy
    best = finalize(nodes, scale, gap, plot)
  } else {
    for (let round = 0; round <= REFINE_ROUNDS; round += 1) {
      const first = round === 0
      runSimulation(nodes, scale, gap, plot, stretch, first ? FIRST_TICKS : REFINE_TICKS, first ? 1 : 0.4, rng)
      separate(nodes, scale, gap, 60)
      const placement = finalize(nodes, scale, gap, plot)
      if (!best || placement.scale > best.scale) best = placement
      // 集まりの縦横比が plot より細ければ、寄せる形をその分だけ引き伸ばして次の回に詰め直す
      // （大きい円が少ないと、円の粒の粗さのせいで集まりが縦横比どおりに広がらない）
      const achieved = aspectOf(placement, nodes)
      const target = plot.width / plot.height
      stretch *= Math.min(1.5, Math.max(1 / 1.5, target / achieved)) ** 0.8
      // 求まった大きさで円を置き直し、もう一度詰める
      nodes.forEach((node, i) => {
        node.x = placement.xs[i]
        node.y = placement.ys[i]
      })
      scale = placement.scale
    }
  }

  const placement = best as Placement
  const [minValue, maxValue] = getValueExtent(positive)
  const laidOut: LayoutWord[] = ordered.map((word, i) => {
    const radius = bases[i] * placement.scale
    const fontWeight = fontWeightForValue(word.value, minValue, maxValue, settings)
    const fontSize = fitLabelSize(word.text, radius, settings, fontWeight)
    return {
      text: word.text,
      value: word.value,
      pos: word.pos,
      x: placement.xs[i],
      y: placement.ys[i],
      rotate: 0,
      fontSize,
      fontWeight,
      radius,
      width: radius * 2,
      height: radius * 2,
      showLabel: fontSize > 0,
    }
  })

  return { words: laidOut, unplaced }
}
