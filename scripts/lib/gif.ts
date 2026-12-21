/**
 * 動画（webm/mp4/mov）をGIFに変換する共通処理（ffmpeg を使用）
 */

import { execFileSync } from "child_process";
import fs from "fs";

export interface GifOptions {
  start?: number; // 開始秒
  duration?: number; // 切り出す秒数
  width?: number; // 出力幅（px）
  fps?: number;
}

// 記事に載せやすいサイズ（Contentful・表示速度の都合で1ファイル数MBに収める）
export const GIF_DEFAULTS = { width: 820, fps: 10 };

export function videoToGif(input: string, output: string, options: GifOptions = {}): void {
  const width = options.width ?? GIF_DEFAULTS.width;
  const fps = options.fps ?? GIF_DEFAULTS.fps;
  const args = ["-v", "error", "-y"];
  if (options.start) args.push("-ss", String(options.start));
  if (options.duration) args.push("-t", String(options.duration));
  args.push(
    "-i",
    input,
    "-vf",
    `fps=${fps},scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    output
  );
  execFileSync("ffmpeg", args, { stdio: "inherit" });

  const sizeMb = fs.statSync(output).size / 1024 / 1024;
  console.log(`  🎞️  GIF作成: ${output}（${sizeMb.toFixed(1)}MB）`);
  if (sizeMb > 5) {
    console.warn(`  ⚠️  5MBを超えています。--width や --duration を小さくすると軽くなります`);
  }
}
