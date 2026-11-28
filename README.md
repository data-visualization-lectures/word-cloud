# Japanese Word Cloud (React + Vite)

ブラウザで日本語文章を貼り付けると Kuromoji.js で形態素解析し、SVG ベースのワードクラウド／ワードバブルを生成するアプリです。

主な機能:

- 複合名詞の結合、品詞フィルタ、ノイズ品詞の除外、基本形／表層形の切替
- 語リスト（頻度の横棒つき）からの除外・結合、クラウド上の語クリックでストップワード追加
- 頻度CSVの直接入力、レポート／プレゼン／ダークのスタイルプリセット
- ゴシック／明朝／丸ゴシック、頻度に応じたウェイトと連続配色、白／濃色／透明のキャンバス
- 図の中の凡例（出現回数の範囲と色の対応、品詞の色）。書き出した図にも入ります
- ワードバブルは円の面積が頻度に比例。キャンバスの縦横比に沿って広がり、ラベルは円に収まるときだけ表示
- SVG / 高解像度PNG / CSV 書き出し、再配置、タイトルと出典

## 表現上の設計

- **固定の論理キャンバス**: 配置は縦横比ごとの固定サイズ（横長 1280×720、正方形 1080×1080、縦長 960×1280）で計算し、画面では拡縮して表示します。ウィンドウ幅によらず同じ配置になり、書き出しの画素数も一定です（PNG は 1〜3 倍）。
- **同じシードなら同じ配置**: 配置の乱数は設定の `layoutSeed` だけから作ります。「再配置」はシードを進めます。
- **文字サイズの基準**: 既定は頻度 0 を大きさ 0 とみなす「ゼロ基準」で、頻度の比が文字サイズの比として保たれます（最小サイズは可読性のための下限）。詳細設定で、最小頻度を最小サイズに割り当てて差を強調する「最小値基準」に切り替えられます。以前に保存したプロジェクトは、保存時の見た目を保つため最小値基準・凡例なしで開きます（品詞で色分けしていた場合は、当時図の下に出していた品詞の凡例に代えて、図の中の凡例ありで開きます）。
- **配色**: 連続配色・品詞色・単語ごとの色は、どれも背景に対して WCAG のコントラスト比 3:1 以上です（`src/lib/color.test.ts` が全組み合わせを検査します）。品詞色は色覚多様性に配慮した Okabe-Ito の配色です。
- **画面と書き出しの一致**: 図の内容は `Scene`（色・座標まで確定したデータ）に一度まとめ、画面の SVG・書き出し SVG・PNG がすべて同じ `Scene` から描きます。
- **書き出した SVG のフォント**: フォントは埋め込みません。Noto Sans JP などが入っていない環境で開くと代替フォントで表示されます。ワードクラウドの各語には実測した幅（`textLength`）を持たせているので、ブラウザ（Chromium で確認）では語の幅と配置が保たれますが、字形は変わります。`textLength` に対応していないアプリでは語の幅も変わります。見た目をそのまま渡したい場合は PNG を使ってください。

## コードの構成

| 場所 | 役割 |
|---|---|
| `src/App.tsx` | 画面全体の組み立て。状態は `hooks/useProjectState`、外部ヘッダー連携は `hooks/useToolHeader`、URL からの読み込みは `hooks/useProjectFromUrl` |
| `src/lib/textProcessing.ts` | 形態素解析（`tokenizeText`）と集計（`aggregateFrequencies`）、頻度CSVの解析 |
| `src/lib/layout/` | 配置計算。`cloud.ts`（d3-cloud）、`bubble.ts`（d3-force）、`frame.ts`（タイトル・出典・凡例・配置領域の割り付け） |
| `src/lib/color.ts`, `src/constants/colors.ts` | 配色とコントラスト計算 |
| `src/lib/scene/` | `buildScene`（図の内容の確定）、`legend`（凡例）、`SceneSvg`（SVG 描画）、`canvas`（PNG 描画） |
| `src/components/controls/` | 操作パネルの各セクションと入力部品 |
| `src/components/preview/` | プレビューのツールバー・図・ツールチップ |
| `src/constants/settings.ts` | 既定値、プリセット、保存データの検証（`normalizeSettings`） |

保存データ（`ProjectData` / `WordCloudSettings`）のキー名と値の語彙は、保存済みプロジェクトとの互換性のため変更しないでください。

## Kuromoji の読み込み方法

現在は `public/vendor/kuromoji/` にスクリプトと辞書を同梱し、`src/hooks/useKuromojiTokenizer.ts` で `import.meta.env.BASE_URL` を考慮した相対パスから読み込んでいます。

- `public/vendor/kuromoji/kuromoji.js` と `public/vendor/kuromoji/dict/` は `node_modules/kuromoji` からコピーした成果物です。**依存バージョンを更新した際は、必ず同じ手順で再コピーしてコミットしてください。**（例：`cp node_modules/kuromoji/build/kuromoji.js public/vendor/kuromoji/` / `cp -R node_modules/kuromoji/dict public/vendor/kuromoji/`）
- こうすることで GitHub Pages / Netlify / Vercel などセルフホスト環境でも CDN 依存なしで動作します。
- 必要に応じて `withBasePath()` の引数（`vendor/kuromoji/...`）を書き換えることで別パスへの配置にも対応できます。
- Vite の dev/preview サーバーは `.gz` 辞書をそのまま配信するために `vite.config.ts` のカスタムプラグインで `Content-Encoding: identity` を設定しています。通常の静的ホスティングでも追加設定なしで同じ挙動になります。

## 形態素解析で取得できる属性

kuromoji が返す `IpadicFeatures` には以下のようなフィールドが含まれます。`src/lib/textProcessing.ts` ではこの情報を元に品詞フィルタリングや基本形（`basic_form`）への正規化を行っています。

- `surface_form` / `basic_form`: 元の表記と辞書上の基本形。
- `pos`, `pos_detail_1`〜`pos_detail_3`: 名詞・動詞などの品詞と階層的な詳細分類。
- `conjugated_type`, `conjugated_form`: 活用の種類とその形。
- `reading`, `pronunciation`: カタカナ読み・発音（語により欠損あり）。
- そのほか `word_id`, `word_type`, `word_position` など辞書参照用のメタデータ。

これらの属性を活用することで、不要な品詞の除外や読み情報を利用した表記ゆれ吸収など、追加の可視化ロジックにも拡張しやすくなっています。

## 開発・ビルド

```bash
npm install
npm run dev   # Vite dev サーバー（辞書配信ヘッダーを忘れずに）
npm test      # 単体テスト（vitest）
npm run lint  # ESLint
npm run build # 本番ビルド（docs/ に出力）
```

開発サーバーは http://localhost:5173/ です。未ログインのまま画面を確認するときは http://localhost:5173/?auth_debug を開きます（ログイン画面への転送を止めます）。

## URL Parameters

アプリケーションは以下のURLパラメータをサポートしています。

- `projectId`: 指定されたUUIDのプロジェクトを自動的にサーバーから読み込み、表示します。
  - 例: `https://word-cloud.dataviz.jp/?projectId=a55cbec0-8338-4656-bf7f-a39dd4873518`
