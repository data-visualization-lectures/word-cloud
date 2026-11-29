import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../constants/settings'
import { mulberry32 } from '../scales'
import {
  applyFit,
  baselineToCenter,
  boardSizeForPlot,
  estimateFontScale,
  fitBoundsToRect,
  insetBounds,
  insetRect,
  pickRotation,
  spriteBounds,
  unionBounds,
} from './cloud'
import { getLayoutSettingsKey } from './layoutKey'

/** 幅 width（32 の倍数）・rows 行のスプライトを作り、指定画素を立てる */
const makeSprite = (width: number, rows: number, pixels: [number, number][]) => {
  const w32 = width >> 5
  const sprite = new Array<number>(w32 * rows).fill(0)
  for (const [col, row] of pixels) {
    sprite[row * w32 + (col >> 5)] |= 1 << (31 - (col % 32))
  }
  return sprite
}

describe('spriteBounds', () => {
  it('インクのある画素の範囲を (x, y) 基準で返す', () => {
    // 幅 64 → 列 i は x - 32 + i。y0 = -10 → 行 j は y - 10 + j
    const sprite = makeSprite(64, 20, [[5, 2], [40, 15], [20, 7]])
    expect(spriteBounds(sprite, 64, -10, 20)).toEqual({
      left: 5 - 32,
      right: 41 - 32,
      top: -10 + 2,
      bottom: -10 + 16,
    })
  })

  it('32bit の最上位ビット（負の数になる）と最下位ビットを正しく扱う', () => {
    const sprite = makeSprite(32, 1, [[0, 0], [31, 0]])
    expect(sprite[0]).toBeLessThan(0)
    expect(spriteBounds(sprite, 32, 0, 1)).toEqual({ left: -16, right: 16, top: 0, bottom: 1 })
  })

  it('空のスプライトなら null', () => {
    expect(spriteBounds(makeSprite(32, 4, []), 32, -2, 4)).toBeNull()
  })
})

describe('unionBounds / insetBounds', () => {
  it('各語の位置と相対範囲から全体の外接範囲を求める', () => {
    const bounds = unionBounds([
      { x: 0, y: 0, bounds: { left: -10, right: 10, top: -5, bottom: 2 } },
      { x: 30, y: -20, bounds: { left: -4, right: 4, top: -10, bottom: 10 } },
    ])
    expect(bounds).toEqual({ left: -10, right: 34, top: -30, bottom: 2 })
  })

  it('空なら null', () => {
    expect(unionBounds([])).toBeNull()
  })

  it('各辺を内側へ縮め、潰れないようにする', () => {
    expect(insetBounds({ left: 0, right: 100, top: 0, bottom: 50 }, 2))
      .toEqual({ left: 2, right: 98, top: 2, bottom: 48 })
    const tiny = insetBounds({ left: 0, right: 3, top: 0, bottom: 3 }, 10)
    expect(tiny.right - tiny.left).toBeCloseTo(1)
    expect(tiny.bottom - tiny.top).toBeCloseTo(1)
  })
})

describe('insetRect', () => {
  it('各辺を内側へ縮め、潰れないようにする', () => {
    expect(insetRect({ x: 24, y: 24, width: 100, height: 50 }, 4)).toEqual({ x: 28, y: 28, width: 92, height: 42 })
    expect(insetRect({ x: 0, y: 0, width: 3, height: 3 }, 10).width).toBeCloseTo(1)
  })
})

describe('fitBoundsToRect', () => {
  const plot = { x: 24, y: 60, width: 1232, height: 576 }

  it('横長のクラウドは幅いっぱいに拡大し、中央に置く', () => {
    const bounds = { left: -100, right: 300, top: -50, bottom: 50 }
    const fit = fitBoundsToRect(bounds, plot)
    expect(fit.scale).toBeCloseTo(1232 / 400)
    const topLeft = applyFit(fit, bounds.left, bounds.top)
    const bottomRight = applyFit(fit, bounds.right, bounds.bottom)
    expect(topLeft.x).toBeCloseTo(plot.x)
    expect(bottomRight.x).toBeCloseTo(plot.x + plot.width)
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(plot.y + plot.height / 2)
    expect(topLeft.y).toBeGreaterThanOrEqual(plot.y)
    expect(bottomRight.y).toBeLessThanOrEqual(plot.y + plot.height)
  })

  it('縦長のクラウドは高さで決まり、大きすぎれば縮小する', () => {
    const bounds = { left: 0, right: 500, top: 0, bottom: 2000 }
    const fit = fitBoundsToRect(bounds, plot)
    expect(fit.scale).toBeCloseTo(576 / 2000)
    const top = applyFit(fit, 0, 0)
    const bottom = applyFit(fit, 500, 2000)
    expect(top.y).toBeCloseTo(plot.y)
    expect(bottom.y).toBeCloseTo(plot.y + plot.height)
    expect(top.x).toBeGreaterThan(plot.x)
    expect(bottom.x).toBeLessThan(plot.x + plot.width)
  })
})

describe('baselineToCenter', () => {
  it('回転なしなら上へずらす', () => {
    const p = baselineToCenter(100, 100, 0, 10)
    expect(p.x).toBeCloseTo(100)
    expect(p.y).toBeCloseTo(90)
  })

  it('時計回り 90° なら文字の上は右を向く', () => {
    const p = baselineToCenter(100, 100, 90, 10)
    expect(p.x).toBeCloseTo(110)
    expect(p.y).toBeCloseTo(100)
  })

  it('反時計回り 90° なら左へずらす', () => {
    const p = baselineToCenter(100, 100, -90, 10)
    expect(p.x).toBeCloseTo(90)
    expect(p.y).toBeCloseTo(100)
  })
})

describe('pickRotation', () => {
  it('並んだ角度だけを、符号を変えずに使う', () => {
    const rng = mulberry32(7)
    const picks = new Set(Array.from({ length: 200 }, () => pickRotation(rng, [0, 90])))
    expect([...picks].sort((a, b) => a - b)).toEqual([0, 90])
  })

  it('同じシードなら同じ並びになる', () => {
    const a = mulberry32(3)
    const b = mulberry32(3)
    const seqA = Array.from({ length: 50 }, () => pickRotation(a, [0, 45, -30]))
    const seqB = Array.from({ length: 50 }, () => pickRotation(b, [0, 45, -30]))
    expect(seqA).toEqual(seqB)
  })

  it('角度がなければ 0', () => {
    expect(pickRotation(() => 0.5, [])).toBe(0)
  })
})

describe('estimateFontScale / boardSizeForPlot', () => {
  it('語の面積が配置盤に対して大きいほど縮める', () => {
    const board = { width: 1000, height: 500 }
    const few = estimateFontScale([{ width: 100, height: 40 }], board)
    const many = estimateFontScale(Array.from({ length: 400 }, () => ({ width: 100, height: 40 })), board)
    expect(many).toBeLessThan(few)
    // 400 × 4000 = 1.6M、目標 0.4 × 0.5M = 0.2M → √(0.125)
    expect(many).toBeCloseTo(Math.sqrt(0.125))
  })

  it('最大の語が配置盤に収まる倍率にする', () => {
    const scale = estimateFontScale([{ width: 2000, height: 100 }], { width: 1000, height: 500 })
    expect(2000 * scale).toBeLessThanOrEqual(500 * 0.9 + 1e-9)
  })

  it('配置盤は plot と同じ縦横比で、幅は 32 の倍数', () => {
    for (const plot of [
      { x: 0, y: 0, width: 1232, height: 576 },
      { x: 0, y: 0, width: 912, height: 1172 },
      { x: 0, y: 0, width: 1032, height: 1032 },
    ]) {
      const board = boardSizeForPlot(plot)
      expect(board.width % 32).toBe(0)
      expect(board.width / board.height).toBeCloseTo(plot.width / plot.height, 1)
      expect(Math.max(board.width, board.height)).toBeLessThanOrEqual(2048)
    }
  })
})

describe('getLayoutSettingsKey', () => {
  const base = DEFAULT_SETTINGS
  const key = getLayoutSettingsKey(base, 'cloud')

  it('配色・背景色・タイトルの文言だけの変更ではキーが変わらない', () => {
    expect(getLayoutSettingsKey({ ...base, colorSchemeId: 'other', colorRule: 'pos' }, 'cloud')).toBe(key)
    expect(getLayoutSettingsKey({ ...base, canvasBackground: 'dark' }, 'cloud')).toBe(key)
    const titled = { ...base, chartTitle: 'A' }
    expect(getLayoutSettingsKey({ ...titled, chartTitle: 'B' }, 'cloud')).toBe(getLayoutSettingsKey(titled, 'cloud'))
  })

  it('配置に関係する設定が変わるとキーが変わる', () => {
    const changes: Partial<typeof base>[] = [
      { fontSizeRange: [10, 60] },
      { padding: 5 },
      { rotationAngles: [0, 90] },
      { fontFamilyId: 'serif' },
      { fontWeight: 900 },
      { layoutSeed: 2 },
      { aspectRatio: 'square' },
      { sizeScale: 'log' },
      { sizeBaseline: 'min' },
      { showLegend: !base.showLegend },
      { chartTitle: 'タイトル' },
      { chartSource: '出典' },
      { spiral: 'rectangular' },
      { weightByFrequency: !base.weightByFrequency },
    ]
    for (const change of changes) {
      expect(getLayoutSettingsKey({ ...base, ...change }, 'cloud')).not.toBe(key)
    }
    expect(getLayoutSettingsKey(base, 'bubble')).not.toBe(key)
  })
})
