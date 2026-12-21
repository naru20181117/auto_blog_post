/**
 * Webページのスクリーンショット・操作GIFを撮影するスクリプト（Playwright + ffmpeg）
 *
 * 使い方:
 *   # シナリオファイルでまとめて撮る（推奨）
 *   pnpm run capture --scenario="media/scenarios/[slug].json"
 *
 *   # 1枚だけ撮る
 *   pnpm run capture --url="https://www.brighty.site/monitors" --out="info/assets/[slug]/monitors.png"
 *     [--selector="role=dialog"] [--width=1100] [--height=800] [--mobile] [--full]
 *
 * シナリオファイルの形式は media/scenarios/example.json を参照。
 * ログインが必要な画面は撮れない（認証情報は扱わない）。PRのスクショ（fetch-pr-media）を使う。
 */

import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { chromium, devices, type Page, type BrowserContext } from "playwright";
import { videoToGif, GIF_DEFAULTS } from "./lib/gif.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

type Step =
  | { click: string }
  | { hover: string }
  | { fill: string; value: string }
  | { scrollTo: string }
  | { scroll: number }
  | { wait: number }
  | { waitFor: string };

interface Shot {
  name: string; // 出力ファイル名（拡張子なし）
  url: string;
  mode?: "screenshot" | "gif";
  mobile?: boolean; // iPhone 13 相当
  viewport?: { width: number; height: number };
  setup?: Step[]; // 撮影前の準備（GIFには含まれない）
  steps?: Step[]; // screenshot: 撮影前の操作 / gif: 録画する操作
  selector?: string; // screenshot: この要素だけを切り抜く
  fullPage?: boolean;
  hold?: number; // gif: 最後の静止時間（ms）
  gif?: { width?: number; fps?: number };
}

interface Scenario {
  outDir: string; // リポジトリルートからの相対パス（例: info/assets/[slug]）
  shots: Shot[];
}

// 撮影の邪魔になる追従バナーなどを自動で閉じる
const DISMISS_SELECTORS = ['button[aria-label="マッチング診断バナーを閉じる"]'];

function parseArgs(): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const arg of process.argv.slice(2)) {
    const m = arg.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) out[m[1]] = m[2] ?? true;
  }
  return out;
}

async function runSteps(page: Page, steps: Step[] = []): Promise<void> {
  for (const step of steps) {
    if ("click" in step) {
      const loc = page.locator(step.click).first();
      await loc.scrollIntoViewIfNeeded();
      await loc.hover();
      await page.waitForTimeout(350);
      await loc.click();
      await page.waitForTimeout(600);
    } else if ("hover" in step) {
      await page.locator(step.hover).first().hover();
      await page.waitForTimeout(400);
    } else if ("fill" in step) {
      await page.locator(step.fill).first().pressSequentially(step.value, { delay: 60 });
    } else if ("scrollTo" in step) {
      await page.locator(step.scrollTo).first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
    } else if ("scroll" in step) {
      await page.mouse.wheel(0, step.scroll);
      await page.waitForTimeout(600);
    } else if ("wait" in step) {
      await page.waitForTimeout(step.wait);
    } else if ("waitFor" in step) {
      await page.locator(step.waitFor).first().waitFor();
    }
  }
}

function contextOptions(shot: Shot) {
  if (shot.mobile) return { ...devices["iPhone 13"] };
  return { viewport: shot.viewport ?? { width: 1100, height: 800 } };
}

async function newContext(browser: Awaited<ReturnType<typeof chromium.launch>>, shot: Shot, extra = {}): Promise<BrowserContext> {
  const ctx = await browser.newContext({ ...contextOptions(shot), ...extra });
  await ctx.addInitScript((selectors: string[]) => {
    setInterval(() => {
      for (const s of selectors) (document.querySelector(s) as HTMLElement | null)?.click();
    }, 150);
  }, DISMISS_SELECTORS);
  if ("recordVideo" in extra) {
    // 画面が静止すると録画のフレームが更新されず、表示の切り替わりが映らないことがある。
    // 見えない要素を動かし続けて、毎フレーム描画させる
    await ctx.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const el = document.createElement("div");
        el.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:2147483647";
        document.body.appendChild(el);
        let n = 0;
        const tick = () => {
          el.style.transform = `translateX(${(n = 1 - n)}px)`;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    });
  }
  return ctx;
}

async function captureScreenshot(browser: Awaited<ReturnType<typeof chromium.launch>>, shot: Shot, outDir: string) {
  const ctx = await newContext(browser, shot, shot.mobile ? {} : { deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(shot.url, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await runSteps(page, [...(shot.setup ?? []), ...(shot.steps ?? [])]);
  const out = path.join(outDir, `${shot.name}.png`);
  if (shot.selector) {
    await page.locator(shot.selector).first().screenshot({ path: out });
  } else {
    await page.screenshot({ path: out, fullPage: shot.fullPage });
  }
  console.log(`  📸 スクショ: ${path.relative(ROOT_DIR, out)}`);
  await ctx.close();
}

async function captureGif(browser: Awaited<ReturnType<typeof chromium.launch>>, shot: Shot, outDir: string) {
  const videoDir = fs.mkdtempSync(path.join(os.tmpdir(), "capture-"));
  const size = shot.mobile ? devices["iPhone 13"].viewport : (shot.viewport ?? { width: 1100, height: 800 });
  const ctx = await newContext(browser, shot, { recordVideo: { dir: videoDir, size } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(shot.url, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await runSteps(page, shot.setup);
  await page.waitForTimeout(500);
  const start = (Date.now() - t0) / 1000;
  await page.waitForTimeout(800); // 冒頭の静止
  await runSteps(page, shot.steps);
  await page.waitForTimeout(shot.hold ?? 2500);
  const video = page.video();
  await ctx.close();

  const out = path.join(outDir, `${shot.name}.gif`);
  videoToGif(await video!.path(), out, {
    start,
    width: shot.gif?.width ?? (shot.mobile ? 390 : GIF_DEFAULTS.width),
    fps: shot.gif?.fps,
  });
  if (process.env.CAPTURE_KEEP_VIDEO) console.log(`  🎥 元動画: ${await video!.path()}（start=${start}s）`);
  else fs.rmSync(videoDir, { recursive: true, force: true });
}

async function main() {
  const args = parseArgs();
  let scenario: Scenario;

  if (typeof args.scenario === "string") {
    scenario = JSON.parse(fs.readFileSync(path.resolve(ROOT_DIR, args.scenario), "utf-8"));
  } else if (typeof args.url === "string" && typeof args.out === "string") {
    const out = path.resolve(ROOT_DIR, args.out);
    const shot: Shot = {
      name: path.basename(out, path.extname(out)),
      url: args.url,
      mode: out.endsWith(".gif") ? "gif" : "screenshot",
      mobile: args.mobile === true,
      viewport: { width: Number(args.width ?? 1100), height: Number(args.height ?? 800) },
      selector: typeof args.selector === "string" ? args.selector : undefined,
      fullPage: args.full === true,
    };
    scenario = { outDir: path.relative(ROOT_DIR, path.dirname(out)), shots: [shot] };
  } else {
    console.error('❌ --scenario="..." か --url="..." --out="..." を指定してください');
    process.exit(1);
  }

  const outDir = path.resolve(ROOT_DIR, scenario.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  try {
    for (const shot of scenario.shots) {
      console.log(`\n🎬 ${shot.name}: ${shot.url}`);
      if (shot.mode === "gif") {
        await captureGif(browser, shot, outDir);
      } else {
        await captureScreenshot(browser, shot, outDir);
      }
    }
  } finally {
    await browser.close();
  }
  console.log("\n✅ 撮影完了。保存した画像は必ず開いて内容を確認してください");
}

main().catch((error) => {
  console.error("❌ エラーが発生しました:", error);
  process.exit(1);
});
