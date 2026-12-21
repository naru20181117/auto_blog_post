/**
 * 動画ファイル（画面収録など）をGIFに変換するスクリプト
 *
 * 使い方:
 *   pnpm run to-gif --in="~/Desktop/画面収録.mov" --out="info/assets/[slug]/demo.gif"
 *     [--start=2] [--duration=8] [--width=820] [--fps=10]
 */

import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { videoToGif } from "./lib/gif.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const args: Record<string, string> = {};
for (const arg of process.argv.slice(2)) {
  const m = arg.match(/^--([^=]+)=(.*)$/);
  if (m) args[m[1]] = m[2];
}

if (!args.in || !args.out) {
  console.error('❌ --in="動画ファイル" --out="出力.gif" を指定してください');
  process.exit(1);
}

const num = (v?: string) => (v === undefined ? undefined : Number(v));

videoToGif(args.in.replace(/^~/, os.homedir()), path.resolve(ROOT_DIR, args.out), {
  start: num(args.start),
  duration: num(args.duration),
  width: num(args.width),
  fps: num(args.fps),
});
