import { renderToStaticMarkup } from 'react-dom/server'
import { SceneSvg } from './SceneSvg'
import type { Scene } from './types'

/** シーンを、単独で開ける SVG ファイルの文字列にする */
export const sceneToSvgString = (scene: Scene): string => (
  `<?xml version="1.0" encoding="UTF-8"?>\n${renderToStaticMarkup(<SceneSvg scene={scene} standalone />)}`
)
