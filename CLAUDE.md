# Brighty ブログ記事自動投稿

Contentful Management API を使用してBrightyブログに記事を投稿するツール。

## コマンド

```bash
pnpm run fetch-note --url="[URL]" --category="[category]"  # note記事取得
pnpm run fetch-youtube --url="[URL]"                        # YouTube動画から記事生成
pnpm run validate --file="[filename]"                       # JSON検証
pnpm run publish --file="[filename]"                        # ドラフト投稿
pnpm run publish:live --file="[filename]"                   # 公開投稿
pnpm run publish:info --file="[filename]"                   # Info記事投稿
pnpm run post:x --title="..." --url="..."                   # X投稿
pnpm run post:sns --title="..." --url="..."                 # X+Threads同時投稿

# 記事に入れるスクショ・GIF（config/media-guidelines.md）
pnpm run capture --scenario="media/scenarios/[slug].json"   # 本番ページのスクショ・操作GIF
pnpm run capture --url="[URL]" --out="info/assets/[slug]/x.png"
pnpm run fetch-pr-media --pr=[番号,...] --out="info/assets/[slug]/pr"  # PRのスクショ・動画を取得
pnpm run to-gif --in="[動画]" --out="[出力.gif]"            # 動画をGIFに変換
```

## カスタムコマンド（スキル）

- `/post-note [URL]` - note記事をContentfulに投稿
- `/post-youtube [URL]` - YouTube動画から記事生成・投稿
- `/post-info [内容]` - Brighty Infoにお知らせ/リリースノート投稿

お知らせは定時タスクで10日ごとに候補をSlackへ出し、返信で選んだものを下書きにする（`config/info-automation.md`、状態は `info/automation/state.json`）。

## カテゴリ

| ID | 用途 |
|----|------|
| `coaching-basics` | コーチング入門（コーチングとは・料金・無料体験） |
| `coach-selection` | コーチ選び・サービス比較 |
| `career` | キャリア・転職・働き方の悩み |
| `psychology` | 心理学・コミュニケーション |
| `coaching-story` | 体験談・創業ストーリー |
| `analysis-report` | 分析・レポート（独自調査・公的調査・白書・事例の数字を読み解く記事） |
| `coach-learning` | コーチ向け学習（スキル・資格・スクール・集客） |
| `interview` | インタビュー・利用者の声 |

## ディレクトリ

- `articles/pending/` - 投稿待ちJSON
- `articles/published/` - 投稿済みログ
- `info/pending/` - Info記事待ち
- `info/assets/[slug]/`・`articles/assets/[slug]/` - 本文に入れる画像・GIF
- `media/scenarios/` - 撮影シナリオ（capture用）
- `templates/` - JSONスキーマ・テンプレート
- `config/` - 設定ファイル（SEOルール、SNS投稿ガイドライン等）
- `.claude/skills/` - スキル定義（/post-note等）

## 注意事項

- パッケージマネージャは `pnpm` を使用
- 環境変数は `.env.local` に設定（gitignore対象）
- JSONファイル編集時は確認なしで即座に反映
- slug: 半角英小文字・数字・ハイフンのみ、3〜5単語
- 記事（ブログ・Info）の下書きには、スクショかGIFを2つ以上入れる（`config/media-guidelines.md`）
