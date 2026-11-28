import { memo, type MouseEvent, type SVGProps } from 'react'
import type { Scene, SceneRect, SceneShape, SceneText, SceneWord } from './types'

/** 座標を小数第2位までに丸める（書き出し SVG を小さく保つ） */
const num = (value: number) => Math.round(value * 100) / 100

/** 画面専用: 語に付けるイベント。書き出しでは渡さない */
export interface SceneWordHandlers {
  onEnter: (word: SceneWord, event: MouseEvent<SVGGElement>) => void
  onMove: (word: SceneWord, event: MouseEvent<SVGGElement>) => void
  onLeave: (word: SceneWord, event: MouseEvent<SVGGElement>) => void
  onClick: (word: SceneWord, event: MouseEvent<SVGGElement>) => void
}

/** 画面専用の指定。渡さなければ書き出し用の素の SVG になる */
export interface SceneScreenOptions {
  handlers: SceneWordHandlers
  /** 各語の外接矩形を描く */
  showBoxes: boolean
}

export interface SceneSvgProps {
  scene: Scene
  /** true なら xmlns と論理 px の width / height を付けた単独で開ける SVG にする */
  standalone?: boolean
  screen?: SceneScreenOptions
  svgProps?: SVGProps<SVGSVGElement>
}

const textAttrs = (text: SceneText) => ({
  x: num(text.x),
  y: num(text.y),
  fontSize: num(text.fontSize),
  fontWeight: text.fontWeight,
  fill: text.fill,
  textAnchor: text.anchor,
  // Canvas の textBaseline = 'middle' に見た目を揃える
  dominantBaseline: text.baseline === 'middle' ? ('central' as const) : undefined,
})

const gradientId = (index: number) => `scene-gradient-${index}`

const RectShape = ({ rect, index }: { rect: SceneRect; index: number }) => {
  const { fill } = rect
  return (
    <rect
      x={num(rect.x)}
      y={num(rect.y)}
      width={num(rect.width)}
      height={num(rect.height)}
      rx={rect.radius || undefined}
      fill={typeof fill === 'string' ? fill : `url(#${gradientId(index)})`}
    />
  )
}

const GradientDef = ({ colors, index }: { colors: string[]; index: number }) => (
  <linearGradient id={gradientId(index)} x1="0" y1="0" x2="1" y2="0">
    {colors.map((color, i) => (
      <stop key={i} offset={colors.length > 1 ? i / (colors.length - 1) : 0} stopColor={color} />
    ))}
  </linearGradient>
)

const wordTransform = (word: SceneWord) => (
  word.rotate
    ? `translate(${num(word.x)} ${num(word.y)}) rotate(${num(word.rotate)})`
    : `translate(${num(word.x)} ${num(word.y)})`
)

/** 画面では CSS の transform にして、配置が変わったときに transition で動かす */
const wordCssTransform = (word: SceneWord) => (
  `translate(${num(word.x)}px, ${num(word.y)}px) rotate(${num(word.rotate)}deg)`
)

interface WordViewProps {
  word: SceneWord
  handlers?: SceneWordHandlers
  showBox: boolean
}

/** 1語ぶんの描画。props が変わらない限り再描画しない（ツールチップの移動で再描画しないため） */
const WordView = memo(({ word, handlers, showBox }: WordViewProps) => (
  <g
    className="word"
    transform={wordTransform(word)}
    style={handlers ? { transform: wordCssTransform(word) } : undefined}
    onMouseEnter={handlers && ((event) => handlers.onEnter(word, event))}
    onMouseMove={handlers && ((event) => handlers.onMove(word, event))}
    onMouseLeave={handlers && ((event) => handlers.onLeave(word, event))}
    onClick={handlers && ((event) => handlers.onClick(word, event))}
  >
    {/* 書き出した SVG でも語の出現回数を確かめられるようにする。画面では専用のツールチップを使う */}
    {!handlers && <title>{`${word.data.text}: ${word.data.value}`}</title>}
    {word.circle && <circle r={num(word.circle.r)} fill={word.circle.fill} />}
    {handlers && showBox && (
      <rect
        className="word-bbox"
        x={num(-word.box.width / 2)}
        y={num(-word.box.height / 2)}
        width={num(word.box.width)}
        height={num(word.box.height)}
        fill="rgba(59, 130, 246, 0.12)"
        stroke="#3b82f6"
        strokeWidth={0.8}
        pointerEvents="none"
      />
    )}
    {word.label && (
      <text
        textAnchor="middle"
        dominantBaseline="central"
        // 書き出した SVG を指定フォントのない環境で開いても語の幅が変わらないよう、実測した幅を持たせる。
        // クラウドの語だけが対象（box.width が実測のテキスト幅。バブルでは円の直径）
        {...(!handlers && !word.circle
          ? { textLength: num(word.box.width), lengthAdjust: 'spacingAndGlyphs' as const }
          : {})}
        fontSize={num(word.label.fontSize)}
        fontWeight={word.label.fontWeight}
        fill={word.label.fill}
      >
        {word.label.text}
      </text>
    )}
  </g>
))
WordView.displayName = 'WordView'

const LegendShape = ({ shape, index }: { shape: SceneShape; index: number }) => {
  if (shape.kind === 'text') return <text {...textAttrs(shape)}>{shape.text}</text>
  if (shape.kind === 'rect') return <RectShape rect={shape} index={index} />
  return <circle cx={num(shape.cx)} cy={num(shape.cy)} r={num(shape.r)} fill={shape.fill} />
}

/**
 * シーンを SVG として描く。画面の表示と SVG 書き出しの両方がこれを使う。
 * 図の内容はシーンだけで決まり、screen を渡したときだけ画面専用の要素・属性が付く。
 */
export const SceneSvg = memo(({ scene, standalone = false, screen, svgProps }: SceneSvgProps) => {
  const gradients = scene.legend.flatMap((shape, index) => (
    shape.kind === 'rect' && typeof shape.fill !== 'string' ? [{ colors: shape.fill.gradient, index }] : []
  ))

  return (
    <svg
      {...svgProps}
      {...(standalone ? { xmlns: 'http://www.w3.org/2000/svg', width: scene.width, height: scene.height } : {})}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      fontFamily={scene.fontFamily}
      // 画面では App.css の `svg { font-family }` より優先させる
      style={screen ? { fontFamily: scene.fontFamily } : undefined}
    >
      {gradients.length > 0 && (
        <defs>
          {gradients.map(({ colors, index }) => <GradientDef key={index} colors={colors} index={index} />)}
        </defs>
      )}
      {scene.background && (
        <rect
          className={screen ? 'canvas-bg' : undefined}
          x={0}
          y={0}
          width={scene.width}
          height={scene.height}
          fill={scene.background}
        />
      )}
      {scene.title && (
        <text className={screen ? 'chart-title' : undefined} {...textAttrs(scene.title)}>{scene.title.text}</text>
      )}
      {scene.source && (
        <text className={screen ? 'chart-source' : undefined} {...textAttrs(scene.source)}>{scene.source.text}</text>
      )}
      {scene.words.map((word) => (
        <WordView key={word.key} word={word} handlers={screen?.handlers} showBox={screen?.showBoxes ?? false} />
      ))}
      {scene.legend.map((shape, index) => <LegendShape key={index} shape={shape} index={index} />)}
    </svg>
  )
})
SceneSvg.displayName = 'SceneSvg'
