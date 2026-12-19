// Render satu segmen film dari proyek canvas: node tools/render-segment.mjs
//   --project leonidas --start 0 --end 1062 --fps 60 --width 1920 --height 1080 --out seg_0.mp4
// Kontrak proyek: projects/<project>/index.html mengekspos window.render(tDetik),
// window.DUR (detik), window.READY = true. Frame f dirender pada t = f / fps.
import fs from 'fs'; import path from 'path'; import http from 'http';
import { spawn } from 'child_process';
import { chromium } from 'playwright-core';
import ffmpegStatic from 'ffmpeg-static';
// Runner GitHub tidak menyediakan ffmpeg; pakai binary dari npm (ffmpeg-static),
// fallback ke ffmpeg sistem bila ada.
const FFMPEG = (ffmpegStatic && fs.existsSync(ffmpegStatic)) ? ffmpegStatic : 'ffmpeg';
const fail = msg => { console.error(`::error::render-segment: ${msg}`); process.exit(1); };
process.on('unhandledRejection', e => fail(e?.stack || String(e)));

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PROJECT = opt('--project'), START = +opt('--start', 0), END = +opt('--end', 0);
const FPS = +opt('--fps', 60), W = +opt('--width', 1920), H = +opt('--height', 1080);
const OUT = path.resolve(opt('--out', 'segment.mp4'));
if (!PROJECT || !(END > START) || !(FPS > 0)) { console.error('argumen tidak valid'); process.exit(2); }
const ROOT = process.cwd();
if (!fs.existsSync(path.join(ROOT, 'projects', PROJECT, 'index.html'))) {
  console.error(`projects/${PROJECT}/index.html tidak ada`); process.exit(2);
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
let failed = null;
page.on('pageerror', e => { failed = e.message; });
page.on('response', r => { if (r.status() >= 400 && ['script', 'document'].includes(r.request().resourceType())) failed = `${r.status()} ${r.url()}`; });
await page.goto(`http://127.0.0.1:${port}/projects/${PROJECT}/index.html`);
await page.waitForFunction(() => window.READY === true, null, { timeout: 60000 });
if (failed) fail('halaman error: ' + failed);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
let ffDead = null, ffDone;
const ffClosed = new Promise(r => { ffDone = r; });
ff.on('close', c => ffDone(c));
ff.on('error', e => { ffDead = e.message; ffDone(-1); });
ff.stdin.on('error', () => { ffDead ??= 'ffmpeg menutup input'; });

const t0 = Date.now();
for (let f = START; f < END && !ffDead && !failed; f++) {
  await page.evaluate(t => window.render(t), f / FPS);
  const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
  if (!ff.stdin.write(buf)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), ffClosed]);
  if ((f - START) % 120 === 0) console.log(`frame ${f - START}/${END - START} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
ff.stdin.end();
const code = await ffClosed;
await browser.close(); server.close();
if (failed || ffDead || code !== 0) fail(failed || ffDead || `ffmpeg exit ${code}`);
console.log(`selesai ${OUT} frame ${START}-${END - 1} dalam ${((Date.now() - t0) / 1000).toFixed(1)}s`);
