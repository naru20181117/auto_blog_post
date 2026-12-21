---
name: post-info
description: Brighty Infoにお知らせ/リリースノートを投稿
allowed-tools: Bash(pnpm run publish:info:*), Bash(pnpm tsx scripts/publish-info.ts:*), Bash(pnpm run capture:*), Bash(pnpm run fetch-pr-media:*), Bash(pnpm run to-gif:*), Bash(magick:*), Bash(ffmpeg:*), Bash(gh pr:*), Read, Edit, Write
---

# Brighty Infoにお知らせ/リリースノートを投稿

info.brighty.site にお知らせやリリースノートを投稿します。

## 動作ルール
- JSONファイルの編集は確認なしで即座に反映すること
- 「Do you want to make this edit?」などの確認質問はしない
- サービス名は「ブライティー」とカタカナで表記（「Brighty」は使用しない）
- **本文にはスクショかGIFを2つ以上入れる**（`config/media-guidelines.md` に従う）

## 入力
- $ARGUMENTS: お知らせの内容（タイトルや概要）

## 手順

1. **タイプを判断**
   内容に応じて以下から選択:
   - `リリース`: 新機能・機能改善・アップデート
   - `お知らせ`: 運営からの告知・キャンペーン・重要なお知らせ

2. **JSONファイルを作成**
   `info/pending/` に以下の形式でJSONファイルを作成:

   ```json
   {
     "title": "機能名やお知らせのタイトル",
     "slug": "keyword-keyword",
     "type": ["リリース"],
     "published_at": "YYYY-MM-DD",
     "body": [
       { "type": "p", "text": "概要説明" },
       { "type": "h2", "text": "見出し" },
       { "type": "p", "text": "" },
       { "type": "p", "text": "詳細説明" },
       { "type": "image", "text": "", "file": "assets/keyword-keyword/demo.gif", "alt": "操作の様子の説明" }
     ],
     "metaDescription": "SEO用の説明（160文字以内）",
     "excerpt": "一覧表示用の要約（200文字以内）",
     "tags": ["新機能"],
     "important": false
   }
   ```

3. **slug命名規則**
   - 形式: `keyword-keyword`（日付は不要）
   - 例: `plan-search-release`, `footprint-update`
   - 半角英小文字、数字、ハイフンのみ
   - 3〜5単語程度

4. **tags（必須）**
   以下から選択（複数可）:
   - 新機能, UI改善, 検索機能, カレンダー連携, 通知機能
   - プロフィール, メッセージ, セッション管理, クライアント管理
   - AI機能, SNS連携, 決済・換金, キャンペーン, お知らせ
   - プラン機能, ダッシュボード, 外部連携, モニター募集

5. **metaDescription作成**
   - 形式: `ブライティー[タイプ]: [タイトルの要約]`
   - 160文字以内
   - 例: `ブライティーリリース: プラン検索機能をリリースしました。コーチのプランを条件で絞り込み検索できます。`

6. **スクショ・GIFを用意（必須）**
   `config/media-guidelines.md` に従い、2つ以上の素材を `info/assets/[slug]/` に用意する。

   - **リリースの場合は元のPRを特定する**（`gh pr list --repo OpenMi-co-jp/brighty --state merged --search "..."`）
   - **ログイン不要の画面**（検索・一覧・LPなど）→ 本番を撮る
     ```bash
     pnpm run capture --scenario="media/scenarios/[slug].json"   # 操作のGIFや複数枚
     pnpm run capture --url="https://www.brighty.site/..." --out="info/assets/[slug]/xxx.png"
     ```
   - **ログインが必要な画面**（コーチの設定画面など）→ PRに貼られたスクショ・動画を使う
     ```bash
     pnpm run fetch-pr-media --pr=[PR番号,...] --out="info/assets/[slug]/pr"
     ```
     テスト用の仮入力が写っていたら切り抜く。今の画面と違わないか最新のPRと見比べる
   - 操作の流れは GIF、1画面の説明はスクショ。見出しごとに1つが目安
   - 保存した画像は必ず開いて確認する（GIFはフレームを書き出して確認）

7. **body構成**
   - `p`: 段落
   - `h2`: 大見出し
   - `h3`: 小見出し
   - `image`: 画像・GIF（その画像を説明する段落の直後に置く）
     ```json
     { "type": "image", "text": "", "file": "assets/[slug]/demo.gif", "alt": "画面の説明" }
     ```
     `file` は `info/` からの相対パス（png/jpg/gif/webp、10MBまで）。`alt` は必須。
     投稿時にContentfulアセットとして自動アップロード・埋め込みされる
   - **見出し（h2/h3）の直後には空のp要素を入れて改行する**（読みやすさのため）
   - リンクを含める場合:
     ```json
     {
       "type": "p",
       "text": "",
       "segments": [
         { "text": "詳細は" },
         { "text": "こちら", "link": { "url": "https://..." } },
         { "text": "をご覧ください。" }
       ]
     }
     ```

8. **Contentfulに投稿（下書き）**
   ```bash
   pnpm tsx scripts/publish-info.ts --file="[slug].json"
   ```

   ※ デフォルトは下書き状態。ユーザー確認後に公開を依頼された場合のみ:
   ```bash
   pnpm tsx scripts/publish-info.ts --file="[slug].json" --publish
   ```

   投稿済みの記事を直す（画像の追加・差し替えを含む）ときは `--update` を付ける。

9. **結果を報告**
   - Contentful URL
   - 設定したSEO項目のサマリー
   - 入れた画像・GIFの一覧と出どころ（本番で撮影 / PR #番号のスクショ）。実在のコーチ・ユーザーが写る場合や、PRの画像が今の画面と違う可能性がある場合はその旨
   - info.brighty.site での公開URL（`https://info.brighty.site/[エントリーID]`）

10. **SNS投稿文を生成・提示**
   `config/sns.ts` のガイドラインに従い、X/Threads用の投稿文を生成して提示する。

   **ガイドライン要点:**
   - 記事の焦点を1〜2点に絞る（全部盛り込まない）
   - 箇条書きで簡潔に
   - ユーザー視点のベネフィットを明示
   - 機能のベネフィットを優先する。`config/sns.ts` の `keywords` は、クライアント向け機能で悩みと直結するときだけ冒頭に1つ入れる（無理に入れない）
   - ハッシュタグ `#コーチング` を付ける（合計2個まで）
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
   {公開URL}
   ─────────────────────────────

   ※ 記事に入れたGIF・画像（info/assets/[slug]/）を添付して投稿してください
   ```

## 例

```bash
# ユーザー入力
/post-info プラン検索機能をリリースしました

# 生成されるJSON
{
  "title": "新機能「プラン検索」がリリースされました",
  "slug": "plan-search-release",
  "type": ["リリース"],
  "published_at": "2026-02-22",
  "body": [
    { "type": "p", "text": "コーチのプランを条件で絞り込み検索できる「プラン検索」機能をリリースしました。" },
    { "type": "image", "text": "", "file": "assets/plan-search-release/plan-search.png", "alt": "プラン検索ページの検索条件と検索結果" },
    { "type": "h2", "text": "主な機能" },
    { "type": "p", "text": "" },
    { "type": "p", "text": "・カテゴリで絞り込み" },
    { "type": "p", "text": "・価格帯で絞り込み" },
    { "type": "p", "text": "・キーワード検索" },
    { "type": "image", "text": "", "file": "assets/plan-search-release/filter.gif", "alt": "カテゴリと価格帯で絞り込む様子" }
  ],
  "metaDescription": "ブライティーリリース: プラン検索機能をリリースしました。コーチのプランを条件で絞り込み検索できます。",
  "tags": ["新機能", "検索機能", "プラン機能"],
  "important": false
}
```
