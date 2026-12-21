/**
 * GitHubのPR本文に貼られたスクリーンショット・動画をダウンロードするスクリプト
 *
 * ログインが必要な画面（コーチの設定画面など）は本番で撮れないため、
 * 開発時にPRへ貼られた画像を記事の素材として使う。動画はGIFに変換する。
 *
 * 使い方:
 *   pnpm run fetch-pr-media --pr=3299,3159 --out="info/assets/[slug]/pr"
 *     [--repo=OpenMi-co-jp/brighty]
 *
 * 出力: 画像ファイルと index.json（ファイル名・PR番号・alt の一覧）
 * 前提: gh CLI でログイン済み（private リポジトリの添付ファイル取得にトークンを使う）
 */

import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { videoToGif } from "./lib/gif.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const EXT_BY_TYPE: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
};

interface MediaRef {
  url: string;
  alt: string;
}

function parseArgs() {
  const args: Record<string, string> = {};
  for (const arg of process.argv.slice(2)) {
    const m = arg.match(/^--([^=]+)=(.*)$/);
    if (m) args[m[1]] = m[2];
  }
  if (!args.pr || !args.out) {
    console.error('❌ --pr=番号[,番号] --out="info/assets/[slug]/pr" を指定してください');
    process.exit(1);
  }
  return { prs: args.pr.split(",").map((s) => s.trim()), out: args.out, repo: args.repo || "OpenMi-co-jp/brighty" };
}

/**
 * PR本文から <img>・<video>・Markdown画像・添付URL単体の行を抜き出す
 */
function extractMedia(body: string): MediaRef[] {
  const refs: MediaRef[] = [];
  const seen = new Set<string>();
  const push = (url: string, alt: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    refs.push({ url, alt: alt.trim() });
  };

  for (const m of body.matchAll(/<img\b[^>]*>/g)) {
    const src = m[0].match(/src="([^"]+)"/)?.[1];
    const alt = m[0].match(/alt="([^"]*)"/)?.[1] ?? "";
    if (src) push(src, alt === "image" ? "" : alt);
  }
  for (const m of body.matchAll(/<video\b[^>]*src="([^"]+)"/g)) push(m[1], "");
  for (const m of body.matchAll(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g)) push(m[2], m[1]);
  for (const m of body.matchAll(/^\s*(https:\/\/github\.com\/user-attachments\/assets\/[\w-]+)\s*$/gm)) push(m[1], "");
  return refs;
}

async function main() {
  const { prs, out, repo } = parseArgs();
  const outDir = path.resolve(ROOT_DIR, out);
  fs.mkdirSync(outDir, { recursive: true });
  const token = execFileSync("gh", ["auth", "token"], { encoding: "utf-8" }).trim();

  const index: Array<{ file: string; pr: string; alt: string }> = [];

  for (const pr of prs) {
    const body = execFileSync("gh", ["pr", "view", pr, "--repo", repo, "--json", "body", "--jq", ".body"], {
      encoding: "utf-8",
    });
    const refs = extractMedia(body);
    console.log(`\n📥 PR #${pr}: ${refs.length}件`);

    for (const [i, ref] of refs.entries()) {
      const isGithub = ref.url.startsWith("https://github.com/");
      const res = await fetch(ref.url, { headers: isGithub ? { Authorization: `token ${token}` } : {} });
      const type = (res.headers.get("content-type") || "").split(";")[0];
      const ext = EXT_BY_TYPE[type];
      if (!res.ok || !ext) {
        console.warn(`  ⚠️  スキップ（${res.status} ${type}）: ${ref.url}`);
        continue;
      }
      const file = `pr${pr}-${String(i + 1).padStart(2, "0")}${ext}`;
      fs.writeFileSync(path.join(outDir, file), Buffer.from(await res.arrayBuffer()));

      if (type.startsWith("video/")) {
        const gif = file.replace(ext, ".gif");
        videoToGif(path.join(outDir, file), path.join(outDir, gif));
        index.push({ file: gif, pr, alt: ref.alt });
      } else {
        index.push({ file, pr, alt: ref.alt });
      }
      console.log(`  ✅ ${file}  ${ref.alt}`);
    }
  }

  fs.writeFileSync(path.join(outDir, "index.json"), JSON.stringify(index, null, 2));
  console.log(`\n📄 一覧: ${path.relative(ROOT_DIR, path.join(outDir, "index.json"))}`);
  console.log("⚠️  開発環境のテストデータが写っていないか、今の画面と違わないかを必ず目視で確認してください");
}

main().catch((error) => {
  console.error("❌ エラーが発生しました:", error);
  process.exit(1);
});
