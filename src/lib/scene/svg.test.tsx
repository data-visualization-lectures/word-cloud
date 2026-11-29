// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { LayoutWord } from '../layout/types'
import { sceneToSvgString } from './svg'
import type { Scene, SceneWord } from './types'

const layoutWord = (overrides: Partial<LayoutWord>): LayoutWord => ({
  text: '可視化',
  value: 12,
  x: 300,
  y: 200,
  rotate: 90,
  fontSize: 48,
  fontWeight: 700,
  radius: 0,
  width: 144,
  height: 48,
  showLabel: true,
  ...overrides,
})

const sceneWord = (data: LayoutWord, extra: Partial<SceneWord> = {}): SceneWord => ({
  key: data.text,
  data,
  x: data.x,
  y: data.y,
  rotate: data.rotate,
  circle: null,
  label: { text: data.text, fontSize: data.fontSize, fontWeight: data.fontWeight, fill: '#2563eb' },
  box: { width: data.width, height: data.height },
  ...extra,
})

const bubble = layoutWord({ text: '色', value: 3, x: 800, y: 400, rotate: 0, radius: 40 })

const scene: Scene = {
  width: 1280,
  height: 720,
  background: '#ffffff',
  fontFamily: "'Noto Sans JP', sans-serif",
  title: { text: '見出し<&>', x: 40, y: 60, fontSize: 32, fontWeight: 700, fill: '#0f172a', anchor: 'start', baseline: 'alphabetic' },
  source: { text: '出典: テスト', x: 1240, y: 700, fontSize: 14, fontWeight: 500, fill: '#64748b', anchor: 'end', baseline: 'alphabetic' },
  words: [
    sceneWord(layoutWord({})),
    sceneWord(bubble, { circle: { r: 40, fill: '#f59e0b' }, label: null }),
  ],
  legend: [
    { kind: 'text', text: '出現回数', x: 40, y: 640, fontSize: 14, fontWeight: 700, fill: '#0f172a', anchor: 'start', baseline: 'middle' },
    { kind: 'rect', x: 40, y: 660, width: 140, height: 10, fill: { gradient: ['#dbeafe', '#2563eb'] }, radius: 3 },
    { kind: 'rect', x: 200, y: 660, width: 12, height: 12, fill: '#ef4444' },
    { kind: 'circle', cx: 240, cy: 666, r: 6, fill: '#22c55e' },
  ],
}

describe('sceneToSvgString', () => {
  const svg = sceneToSvgString(scene)

  it('単独で開ける SVG のルート属性を持つ', () => {
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain('width="1280"')
    expect(svg).toContain('height="720"')
    expect(svg).toContain('viewBox="0 0 1280 720"')
    expect(svg).toMatch(/font-family="[^"]*Noto Sans JP/)
  })

  it('背景・タイトル・出典を描く（特殊文字はエスケープされる）', () => {
    expect(svg).toContain('fill="#ffffff"')
    expect(svg).toContain('見出し&lt;&amp;&gt;')
    expect(svg).toContain('出典: テスト')
    expect(svg).toContain('text-anchor="end"')
  })

  it('凡例の文字・グラデーション・矩形・円を描く', () => {
    expect(svg).toContain('出現回数')
    expect(svg).toContain('dominant-baseline="central"')
    expect(svg).toContain('<linearGradient')
    expect(svg).toContain('fill="url(#scene-gradient-1)"')
    expect(svg).toContain('rx="3"')
    expect(svg).toContain('fill="#ef4444"')
    expect(svg).toContain('<circle cx="240" cy="666" r="6" fill="#22c55e"')
  })

  it('語を g.word に描き、位置は transform 属性で表す', () => {
    expect(svg.match(/<g class="word"/g)).toHaveLength(2)
    expect(svg).toContain('transform="translate(300 200) rotate(90)"')
    expect(svg).toContain('transform="translate(800 400)"')
    expect(svg).toContain('<title>可視化: 12</title>')
    expect(svg).toContain('<title>色: 3</title>')
    expect(svg).toContain('<text text-anchor="middle" dominant-baseline="central" textLength="144" lengthAdjust="spacingAndGlyphs" font-size="48" font-weight="700" fill="#2563eb">可視化</text>')
    expect(svg).toContain('<circle r="40" fill="#f59e0b"')
  })

  it('画面専用の要素・属性を含まない', () => {
    expect(svg).not.toContain('word-bbox')
    expect(svg).not.toContain('<rect class')
    expect(svg).not.toMatch(/\bon[A-Za-z]+=/)
    expect(svg).not.toContain('style=')
    expect(svg).not.toContain('<style')
    expect(svg).not.toContain('class="canvas-bg"')
    expect(svg).not.toContain('cursor')
  })

  it('背景が透明なら背景の矩形を描かない', () => {
    const transparent = sceneToSvgString({ ...scene, background: null, legend: [], title: null, source: null })
    expect(transparent).not.toMatch(/<rect[^>]*width="1280"/)
  })
})
