// 撮影専用環境（brighty の auth-screen-env.sh）でログインが必要な画面を録画するための共通処理。config/info-automation.md を参照
import { chromium } from 'playwright';
import fs from 'fs';
// 撮影専用環境の URL（auth-screen-env.sh start が表示したもの）
export const base = process.env.CAPTURE_BASE || 'http://localhost:3152';
const W = '/Users/narupro/openmi/brighty-servies/worktrees/info-capture/frontend/src/components/loginNoticeModal';
const keys = fs.readdirSync(W).flatMap(f => [...fs.readFileSync(`${W}/${f}`, 'utf8').matchAll(/^\s*key: '([^']+)'/gm)].map(m => m[1]));
export async function open({ width = 1280, height = 820, video, scale = 1, role = 'coach' } = {}) {
  const b = await chromium.launch();
  const opts = { viewport: { width, height }, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', deviceScaleFactor: scale };
  if (video) opts.recordVideo = { dir: video, size: { width, height } };
  const ctx = await b.newContext(opts);
  await ctx.addInitScript(k => localStorage.setItem('brighty_seen_login_notice_modals', JSON.stringify(k)), keys);
  await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = 'nextjs-portal{display:none!important}'; document.head.append(s);
    const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;pointer-events:none;z-index:2147483647'; document.body.append(el);
    let n = 0; const t = () => { el.style.transform = `translateX(${n = 1 - n}px)`; requestAnimationFrame(t); }; requestAnimationFrame(t);
  }));
  if (video) await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:-50px;top:-50px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(234,88,12,.35);border:2px solid rgba(234,88,12,.9);pointer-events:none;z-index:2147483647;transition:transform .12s';
    document.body.append(c);
    addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => c.style.transform = 'scale(.7)', true);
    addEventListener('mouseup', () => c.style.transform = 'scale(1)', true);
  }));
  const p = await ctx.newPage();
  const r = await p.request.post(base + '/api/e2e/login', { data: { role } });
  if (!r.ok()) throw new Error('login ' + r.status());
  return { b, ctx, p };
}
export async function moveTo(p, loc, steps = 18) {
  await loc.scrollIntoViewIfNeeded();
  const bb = await loc.boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps });
  await p.waitForTimeout(250);
  return bb;
}
export async function clickSmooth(p, loc, pause = 700) {
  await moveTo(p, loc);
  await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up();
  await p.waitForTimeout(pause);
}
