# 記事に入れるスクショ・GIFのガイドライン

ブログ記事・Info記事を下書きするときは、**画像かGIFを2つ以上**本文に入れる。
文字だけの記事にしない。どの画面で何ができるのかが一目で伝わるようにする。

## 何を入れるか

| 記事 | 入れるもの |
|------|-----------|
| Info（リリース・お知らせ） | 変更された画面のスクショ＋操作の流れが分かるGIF。見出しごとに1つが目安 |
| note転載（/post-note） | note本文の画像（fetch-note が自動で `image` ブロックにする）。足りなければ関連するブライティーの画面 |
| YouTube（/post-youtube） | 動画のサムネイル、話に出てくるブライティーの画面のスクショ・GIF |

- 操作の流れ（ボタンを押す → 画面が変わる）は **GIF**、1つの画面の説明は **スクショ**
- 変更箇所が分かる範囲に切り抜く（ページ全体は変更が全体に及ぶときだけ）
- 同じ画面を並べて枚数を稼がない

## 素材の集め方（上から優先）

### 1. 本番の公開ページを撮る（ログイン不要の画面）

```bash
# 1枚だけ
pnpm run capture --url="https://www.brighty.site/monitors" --out="info/assets/[slug]/monitors.png"

# 操作のGIFや複数枚はシナリオファイルで（形式は media/scenarios/example.json）
pnpm run capture --scenario="media/scenarios/[slug].json"
```

- `mode: "gif"` のとき `setup` は録画前の準備、`steps` が録画される操作
- データの読み込みを待つときは `waitFor`（要素が出るまで待つ）のあとに `wait` で間を取る
- マッチング診断の追従バナーは自動で閉じる
- スマホ表示は `"mobile": true`

### 2. 開発時にPRへ貼られたスクショ・動画を使う（ログインが必要な画面）

コーチの設定画面など、ログインが必要な画面は本番で撮らない（認証情報は扱わない）。
PRに貼られた画像を取得する。動画は自動でGIFに変換される。

```bash
pnpm run fetch-pr-media --pr=3299,3285 --out="info/assets/[slug]/pr"
```

- `index.json` に PR番号と alt が出るので、使う画像を選ぶ
- 開発環境のテストデータ（「fdfd」などの仮入力、テスト用の名前）が写っていたら切り抜くか使わない
- 後から画面が変わっていないか、最新のPRと見比べる
- 切り抜き・縮小は ImageMagick で行う: `magick in.png -crop 幅x高さ+X+Y -resize 1200x out.png`

### 3. 手元の画面収録をGIFにする

```bash
pnpm run to-gif --in="~/Desktop/画面収録.mov" --out="info/assets/[slug]/demo.gif" --start=2 --duration=8
```

## 本文への入れ方

素材は `info/assets/[slug]/`（Info）または `articles/assets/[slug]/`（ブログ）に置き、body に `image` ブロックを書く。

```json
{ "type": "image", "text": "", "file": "assets/[slug]/demo.gif", "alt": "「カレンダーで選ぶ」から日付を選ぶ様子" }
```

- `file`: `info/` または `articles/` からの相対パス（png/jpg/gif/webp、10MBまで）
- `url`: リモート画像を直接指定する場合（note の画像など。投稿時にダウンロード）
- `alt`: 何が写っているかの説明（必須）
- `caption`: ブログで画像の下に出す説明（任意）
- 置き場所は、その画像を説明する段落の直後
- 投稿時（`publish` / `publish-info.ts`）にContentfulへ自動アップロードされる。同じファイルは再利用される

## 確認すること

- 保存した画像・GIFは**必ず開いて中身を確認**する（GIFはフレームを書き出して確認: `ffmpeg -i x.gif -vf fps=1 /tmp/f_%02d.png`）
- 実在のコーチ・ユーザーの顔や名前が写る場合は、結果報告でその旨を伝える
- GIFは1つ5MB以内を目安（`--width` や秒数を減らすと軽くなる）
- 結果報告では、各画像の出どころ（本番で撮影 / PR #番号のスクショ）を明記する
