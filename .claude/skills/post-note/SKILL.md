---
name: post-note
description: note記事をContentfulに投稿
allowed-tools: Bash(pnpm run fetch-note:*), Bash(pnpm run capture:*), Bash(pnpm run fetch-pr-media:*), Bash(pnpm run to-gif:*), Bash(magick:*), Bash(ffmpeg:*),, Bash(pnpm run publish:*), Bash(pnpm run validate:*), Bash(mv:*), WebFetch(domain:note.com), Read, Edit
---

# note記事をContentfulに投稿

noteのURLから記事を取得し、SEO最適化を行い、Contentfulに投稿します。

## 動作ルール
- JSONファイルの編集は確認なしで即座に反映すること
- 「Do you want to make this edit?」などの確認質問はしない
- **本文には画像かGIFを2つ以上入れる**（`config/media-guidelines.md` に従う）

## 入力
- $ARGUMENTS: noteのURL (例: https://note.com/brighty/n/nce9b4a364809)

## 手順

1. **カテゴリを判断**
   記事の内容に応じて以下から選択:
   - `coaching-basics`: コーチング入門（コーチングとは・料金・無料体験など）
   - `coach-selection`: コーチ選び・サービス比較
   - `career`: キャリア・転職・働き方の悩み
   - `psychology`: 心理学・コミュニケーション
   - `coaching-story`: 体験談・創業ストーリー
   - `analysis-report`: 分析・レポート（独自調査・公的調査・白書・事例の数字を読み解く記事）
   - `coach-learning`: コーチ向け学習（スキル・資格・スクール・集客）
   - `interview`: インタビュー・利用者の声

2. **記事を取得**
   ```bash
   pnpm run fetch-note --url="$ARGUMENTS" --category="[選択したカテゴリ]"
   ```

3. **SEO最適化**
   生成されたJSONファイル (`articles/pending/pending-*.json`) を読み込み、以下を設定:

   **slug** (config/seo.ts参照):
   - 半角英小文字、数字、ハイフンのみ
   - 3〜5単語で記事の主題を表現
   - 検索キーワードを含める

   **excerpt** (200文字以内):
   - 読者の悩み・関心に直接訴えかける
   - 記事を読むベネフィットを明示
   - 「〜とは」で終わる説明文ではなく誘導文に

   **metaDescription** (160文字以内):
   - 検索キーワードを自然に含める
   - ターゲット読者が「自分のことだ」と思える表現

   **tags** (3〜6個):
   - 検索されやすいキーワードを選定

   **body構成ルール**:
   - **見出し（h2/h3）の直後には空のp要素を入れて改行する**（読みやすさのため）

   **画像（2つ以上）**:
   - note本文の画像は `fetch-note` が `{ "type": "image", "url": "...", "alt": "..." }` として取り込む。投稿時にContentfulへ自動アップロードされる
   - `alt` が `[要設定]` のものは、画像の内容を見て説明を書く。図表の説明文は `caption` に入れる（画像の下に表示される）
   - 記事の内容と関係の薄い画像（noteの見出し画像の重複、広告的なバナー）は削除する
   - 画像が2つ未満なら、記事で触れているブライティーの画面を撮って `articles/assets/[slug]/` に置き、`file` で追加する
     ```bash
     pnpm run capture --url="https://www.brighty.site/..." --out="articles/assets/[slug]/xxx.png"
     ```
     ```json
     { "type": "image", "text": "", "file": "assets/[slug]/xxx.png", "alt": "画面の説明", "caption": "画像の下に出す説明" }
     ```

4. **ファイルをリネーム**
   ```bash
   mv articles/pending/pending-*.json articles/pending/[slug].json
   ```

5. **検証してContentfulに投稿（下書き）**
   ```bash
   pnpm run validate --file="[slug].json"
   pnpm run publish --file="[slug].json"
   ```
   画像を追加・差し替えたあとに投稿済みの記事を直すときは `--update` を付ける。

6. **結果を報告**
   - Contentful URL
   - 設定したSEO項目のサマリー
   - 入れた画像の一覧と出どころ（note本文 / ブライティーの画面を撮影）

7. **SNS投稿文を生成・提示**
   `config/sns.ts` のガイドラインに従い、X/Threads用の投稿文を生成して提示する。

   **ガイドライン要点:**
   - 記事の焦点を1〜2点に絞る（全部盛り込まない）
   - 箇条書きで簡潔に
   - ユーザー視点のベネフィットを明示
   - 冒頭1〜2文に、ターゲットが検索する言葉を1つ自然に入れる（`config/sns.ts` の `keywords`。例:「このままでいいのか」＋「30代」）。記事に合うものがなければ入れない。羅列しない
   - ハッシュタグ `#コーチング` を付ける（合計2個まで。2個目は `#キャリア迷子` など内容に合うもの）
   - リンクはリプライで貼るため、メイン投稿には含めない

   **提示フォーマット:**
   ```
   📱 SNS投稿文（メイン）
   ─────────────────────────────
   {投稿文}

   #コーチング
   ─────────────────────────────

   📎 リプライ用
   ─────────────────────────────
   詳しくはこちら👇
   https://www.brighty.site/blog/{slug}
   ─────────────────────────────

   ※ 記事に入れた画像を添付して投稿してください
   ```
