// LEONIDAS — Chinese ink wash film. Engine: ink.js/comp.js/land.js from Lemo-Opuscar ink-wash demo (MIT).
import { layerSet } from './comp.js';
import { mk, draw, drawSeq, blot, mass, TONE, reseed } from './ink.js';
import { ridgeFn, mountainLayer, cun, cliff, pine, reed } from './land.js';
import { clamp, lerp, mulberry, vnoise } from '/core/lib.js';

const q = new URLSearchParams(location.search);
const screen = document.getElementById('c').getContext('2d');
// Canvas2D compositor (software WebGL shader was ~4.6s/frame on this machine):
// procedural rice paper pre-rendered once, wet layer bled with blur, dry layer sharp,
// ink-bloom transition as an expanding noisy-edged circular reveal.
const PAPER = (() => {
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
  const c = cv.getContext('2d'); const img = c.createImageData(1920, 1080); const D = img.data;
  const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f*f*(3-2*f), v = g*g*(3-2*g);
    return (h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v) + (h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v; };
  for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) {
    const cloud = vn(x*.004, y*.004)*.6 + vn(x*.016+9, y*.016)*.4;
    const fiber = Math.max(0, vn(x*.02, y*.9)-.78) + Math.max(0, vn(x*.9, y*.02+31)-.8);
    const grain = vn(x*.9, y*.9) - .5;
    let m = .94 + cloud*.09 + grain*.03 + fiber*.10;
    const dx = (x-960)/1150, dy = (y-540)/700; m *= 1 - .13*(dx*dx+dy*dy);
    const i = (y*1920+x)*4;
    D[i] = 242*m; D[i+1] = 236*m; D[i+2] = 222*m; D[i+3] = 255;
  }
  c.putImageData(img, 0, 0); return cv;
})();
function drawPicture(L, o, paperOff) {
  screen.drawImage(PAPER, 0, 0);
  screen.save();
  screen.globalAlpha = .5; screen.filter = 'blur(5px)';
  screen.drawImage(L.wet, 0, 0);
  screen.restore();
  screen.save(); screen.globalAlpha = .96; screen.drawImage(L.wet, 0, 0); screen.restore();
  screen.drawImage(L.dry, 0, 0);
  screen.drawImage(L.col, 0, 0);
}
function comp(A, B, o = {}) {
  screen.setTransform(1,0,0,1,0,0); screen.globalAlpha = 1; screen.filter = 'none';
  drawPicture(A, o, o.paper || [0,0,1]);
  const tr = o.trans;
  if (B && tr && tr[3] > .5 && tr[2] > 4) {
    screen.save();
    screen.beginPath();
    const R = tr[2];
    for (let i = 0; i <= 40; i++) {
      const a = i/40*Math.PI*2, rr = R * (.86 + .2*vnoise(i*1.7 + R*.004));
      const x = tr[0] + Math.cos(a)*rr, y = tr[1] + Math.sin(a)*rr*.82;
      i ? screen.lineTo(x,y) : screen.moveTo(x,y);
    }
    screen.closePath(); screen.clip();
    drawPicture(B, o, o.paperB || [0,0,1]);
    screen.restore();
    if (R < 2200) { // dark tide-line at bloom front
      screen.save(); screen.globalAlpha = .28; screen.strokeStyle = '#1a1712'; screen.lineWidth = 10;
      screen.beginPath(); screen.ellipse(tr[0], tr[1], R*.96, R*.79, 0, 0, 7); screen.stroke(); screen.restore();
    }
  }
}
const A = layerSet(), B = layerSet();
await document.fonts.load('italic 40px NotoSerif');
await document.fonts.load('40px NotoSerifSB');

export const P = [0, 6.7, 17.6, 29.3, 39.7, 50.5, 61.0, 70.7, 79.5, 88.5, 101.1, 116.1, 125.0, 138.1];
const DUR = 141.5;
const VERM = [176, 46, 34];
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (t, a, b) => ss((t - a) / (b - a));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);

// ---------- cached landscapes ----------
const MTN = {};
function mtn(key, W, peaks, base, depth, tone, seed, mist = .8) {
  if (!MTN[key]) MTN[key] = mountainLayer({ W, H: 1080, ridge: ridgeFn(peaks, base, seed, 26), depth, tone, rim: .75, rimW: 16, mist, seed });
  return MTN[key];
}
const farSparta = () => mtn('fs', 2600, [[300, 330, 170], [620, 430, 150], [980, 300, 180], [1400, 380, 160], [1850, 260, 190], [2250, 340, 170]], 700, 330, .17, 3, .85);
const midSparta = () => mtn('ms', 2600, [[150, 240, 150], [520, 330, 140], [2100, 300, 160], [2450, 220, 140]], 820, 260, .4, 7, .65);
const farPass = () => mtn('fp', 2600, [[250, 300, 160], [700, 210, 180], [1900, 260, 170], [2350, 330, 150]], 640, 300, .15, 11, .9);
const nightMtn = () => mtn('nm', 2600, [[350, 520, 220], [900, 380, 200], [1500, 460, 210], [2150, 360, 190]], 860, 420, .5, 17, .5);

// ---------- helpers ----------
function xf(L, cam, depth = 1) {
  const s = cam.s * (1 + (depth - 1) * .12);
  const tx = 960 - (960 + cam.x * depth) * s, ty = 540 - (540 + cam.y * depth) * s;
  L.xf(s, tx, ty);
}
const STROKE_CACHE = new Map();
function stroke(L, pts, o = {}, p = 1, am = 1) {
  o = { nb: 14, ...o };
  const key = JSON.stringify([pts.map(q => [Math.round(q[0]), Math.round(q[1])]), o.w, o.tone, o.dry, o.wet, o.prof, o.seed, o.color, o.side, o.darkDir]);
  let st = STROKE_CACHE.get(key);
  if (!st) { st = mk(pts, o); if (STROKE_CACHE.size > 4000) STROKE_CACHE.clear(); STROKE_CACHE.set(key, st); }
  draw(L.ink, st, p, am);
}
function groundLine(L, x0, x1, y, am = .8, seed = 5) {
  stroke(L, [[x0, y], [(x0 + x1) / 2, y + 6], [x1, y - 3]], { w: 7, tone: TONE.zhong, dry: .55, wet: .3, prof: 'brush', seed }, 1, am);
  stroke(L, [[x0 + 60, y + 26], [(x0 + x1) / 2, y + 32], [x1 - 80, y + 22]], { w: 4, tone: TONE.dan, dry: .7, wet: .2, prof: 'brush', seed: seed + 1 }, 1, am * .8);
}
function mist(L, t, y, am = .5, seed = 2) {
  for (let i = 0; i < 5; i++) {
    const x = ((i * 520 + t * (14 + i * 5) + seed * 300) % 2600) - 340;
    mass(L.cw, [[x, y + i * 14], [x + 420, y - 16 + i * 14], [x + 760, y + 8 + i * 14], [x + 380, y + 34 + i * 14]], .10 * am, 26, seed + i);
  }
}
function birds(L, t, am = .7) {
  for (let i = 0; i < 5; i++) {
    const x = 300 + i * 260 + Math.sin(t * .3 + i) * 30 + t * 6 % 200, y = 190 + (i % 3) * 46 + Math.sin(t * .8 + i * 2) * 8;
    const f = Math.sin(t * 6 + i * 1.7) * 7;
    stroke(L, [[x - 16, y + f], [x, y], [x + 16, y + f]], { w: 3, tone: TONE.nong, dry: .4, prof: 'tip', seed: 40 + i }, 1, am);
  }
}
// Hoplite figure, xieyi: pale body mass, loaded strokes, vermilion cloak for Leonidas.
function hoplite(L, x, y, h, o = {}) {
  const dir = o.dir ?? 1, am = o.am ?? 1, tq = o.tq ?? 0;
  const fall = o.fall ?? 0; // 0 standing, 1 fallen
  const step = o.step ? Math.sin(tq * 7 + (o.phase || 0)) : 0;
  const bob = o.step ? Math.abs(Math.cos(tq * 7 + (o.phase || 0))) * h * .012 : Math.sin(tq * 1.4 + (o.phase || 0)) * h * .004;
  const lean = (o.lean ?? 0) + fall * 1.25;
  const hipY = y - h * .52 + bob + fall * h * .34, hipX = x + fall * dir * h * .22;
  const shX = hipX + Math.sin(lean) * h * .34 * dir, shY = hipY - Math.cos(lean) * h * .34;
  const hdX = shX + Math.sin(lean) * h * .13 * dir, hdY = shY - Math.cos(lean) * h * .13;
  // cloak (vermilion, only Leonidas) behind body, flowing opposite facing
  if (o.cloak) {
    const fl = Math.sin(tq * 2.2) * h * .03, spread = o.cloakSpread ?? 0;
    const poly = [[shX - dir * h * .02, shY], [hipX - dir * h * (.20 + spread * .55), hipY + h * (.16 + spread * .18) + fl],
      [hipX - dir * h * (.13 + spread * .8), y - h * .015 + fl * .5], [hipX + dir * h * (.02 + spread * .45), y - h * .02],
      [hipX + dir * h * .05, hipY + h * .12]];
    const c = L.cc; c.save(); c.globalAlpha = .92 * am; c.fillStyle = `rgb(${VERM.join(',')})`;
    c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); c.restore();
    stroke(L, [[shX, shY + 4], [hipX - dir * h * .2, hipY + h * .22], [hipX - dir * h * .1, y - h * .05]],
      { w: h * .045, tone: .5, dry: .35, prof: 'robe', color: [128, 30, 22], seed: 77 }, 1, am);
  }
  // legs
  const sw = step * h * .13;
  stroke(L, [[hipX, hipY], [x + sw - h * .04, y - h * .24], [x + sw * 1.3 - h * .05, y]], { w: h * .055, tone: TONE.nong, dry: .35, prof: 'press', seed: 81 }, 1, am);
  stroke(L, [[hipX, hipY], [x - sw + h * .05, y - h * .24], [x - sw * 1.3 + h * .07, y]], { w: h * .055, tone: TONE.zhong, dry: .35, prof: 'press', seed: 82 }, 1, am);
  // body mass (cuirass + skirt)
  mass(L.cw, [[shX - h * .11, shY], [shX + h * .11, shY], [hipX + h * .13, hipY + h * .1], [hipX - h * .13, hipY + h * .1]], .5 * am, h * .02, 83);
  stroke(L, [[shX - h * .1, shY + 2], [hipX - h * .12, hipY + h * .08]], { w: h * .05, tone: TONE.nong, dry: .4, darkDir: [-dir, 0], side: .8, prof: 'robe', seed: 84 }, 1, am);
  stroke(L, [[shX + h * .1, shY + 2], [hipX + h * .12, hipY + h * .08]], { w: h * .04, tone: TONE.zhong, dry: .4, prof: 'robe', seed: 85 }, 1, am);
  // skirt strips
  for (let i = -2; i <= 2; i++) stroke(L, [[hipX + i * h * .05, hipY + h * .08], [hipX + i * h * .06, hipY + h * .2]], { w: h * .028, tone: TONE.zhong, dry: .5, prof: 'tip', seed: 86 + i }, 1, am);
  // head + Corinthian helmet with crest
  blot(L.cd, hdX, hdY, h * .075, .82 * am, 0, 1.15, 87);
  stroke(L, [[hdX - dir * h * .1, hdY - h * .1], [hdX, hdY - h * .16], [hdX + dir * h * .11, hdY - h * .09]],
    { w: h * .075, tone: TONE.jiao, dry: .3, prof: 'lens', seed: 88 }, 1, am); // crest
  stroke(L, [[hdX + dir * h * .07, hdY - h * .06], [hdX + dir * h * .075, hdY + h * .05]], { w: h * .03, tone: TONE.jiao, dry: .3, prof: 'tip', seed: 89 }, 1, am); // nose guard
  // shield (round, lambda mark for Spartans)
  if (o.shield !== false) {
    const sx = shX + dir * h * .17, sy = hipY - h * .06, r = h * .21;
    const c = L.cd; c.save(); c.globalAlpha = .34 * am; c.fillStyle = '#000';
    c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill(); c.restore();
    const ring = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; ring.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r]); }
    stroke(L, ring, { w: h * .035, tone: TONE.jiao, dry: .35, prof: 'even', seed: 90 }, 1, am);
    if (o.lambda) {
      stroke(L, [[sx - r * .34, sy + r * .42], [sx, sy - r * .45], [sx + r * .34, sy + r * .42]], { w: h * .04, tone: TONE.jiao, dry: .3, prof: 'even', seed: 91 }, 1, am);
    }
  }
  // spear arm + spear
  const sa = o.spearAngle ?? -.5, thrust = (o.thrust ?? 0) * h * .12;
  const hx = shX + dir * h * .16 + Math.cos(sa) * thrust * dir, hy = shY + h * .1 + Math.sin(sa) * thrust;
  stroke(L, [[shX, shY + h * .04], [hx, hy]], { w: h * .045, tone: TONE.nong, dry: .35, prof: 'press', seed: 92 }, 1, am);
  if (o.spear !== false) {
    const L2 = h * 1.35, dx = Math.cos(sa) * dir, dy = Math.sin(sa);
    stroke(L, [[hx - dx * L2 * .38, hy - dy * L2 * .38], [hx + dx * L2 * .62, hy + dy * L2 * .62]],
      { w: h * .022, tone: TONE.jiao, dry: .3, prof: 'even', seed: 93 }, 1, am);
    stroke(L, [[hx + dx * L2 * .62, hy + dy * L2 * .62], [hx + dx * L2 * .72, hy + dy * L2 * .72]],
      { w: h * .045, tone: TONE.jiao, dry: .25, prof: 'lens', seed: 94 }, 1, am);
  }
}
function persian(L, x, y, h, o = {}) {
  const dir = o.dir ?? -1, am = o.am ?? 1, tq = o.tq ?? 0;
  const step = o.step ? Math.sin(tq * 7.5 + (o.phase || 0)) : 0;
  const hipY = y - h * .5, shY = y - h * .84, hdY = y - h * .97;
  // long robe mass
  mass(L.cw, [[x - h * .1, shY], [x + h * .1, shY], [x + h * .17, y], [x - h * .17, y]], .55 * am, h * .02, 101);
  stroke(L, [[x - h * .1, shY], [x - h * .16, y]], { w: h * .045, tone: TONE.nong, dry: .45, prof: 'robe', seed: 102 }, 1, am);
  stroke(L, [[x + h * .1, shY], [x + h * .16, y]], { w: h * .04, tone: TONE.zhong, dry: .45, prof: 'robe', seed: 103 }, 1, am);
  blot(L.cd, x, hdY, h * .07, .85 * am, 0, 1.1, 104);
  stroke(L, [[x - h * .09, hdY - h * .05], [x + h * .09, hdY - h * .05]], { w: h * .06, tone: TONE.jiao, dry: .4, prof: 'lens', seed: 105 }, 1, am); // soft cap / tiara
  const sw = step * h * .1;
  stroke(L, [[x, hipY], [x + sw, y]], { w: h * .04, tone: TONE.zhong, dry: .4, prof: 'tip', seed: 106 }, 1, am);
  // spear held upright-ish
  const hx = x + dir * h * .14, hy = shY + h * .16;
  stroke(L, [[x, shY + h * .05], [hx, hy]], { w: h * .04, tone: TONE.nong, dry: .4, prof: 'press', seed: 107 }, 1, am);
  stroke(L, [[hx, hy + h * .42], [hx + dir * h * .06, hy - h * .62]], { w: h * .018, tone: TONE.jiao, dry: .3, prof: 'even', seed: 108 }, 1, am);
}
function column(L, x, yBase, h, am = .85, seed = 3) {
  stroke(L, [[x, yBase], [x, yBase - h]], { w: 15, tone: TONE.zhong, dry: .5, wet: .3, prof: 'even', seed }, 1, am);
  stroke(L, [[x - 20, yBase - h], [x + 20, yBase - h]], { w: 9, tone: TONE.nong, dry: .45, prof: 'even', seed: seed + 1 }, 1, am);
  stroke(L, [[x - 18, yBase], [x + 18, yBase]], { w: 8, tone: TONE.nong, dry: .45, prof: 'even', seed: seed + 2 }, 1, am);
}
function sealLambda(L, x, y, S, am = 1) {
  const c = L.cc; c.save(); c.translate(x, y);
  c.globalAlpha = clamp(am); c.fillStyle = `rgb(${VERM.join(',')})`;
  c.beginPath();
  for (let i = 0; i < 28; i++) {
    const t = i / 28 * 4, side = Math.floor(t), u = t - side;
    let px, py;
    if (side === 0) { px = u * S; py = 0; } else if (side === 1) { px = S; py = u * S; }
    else if (side === 2) { px = S - u * S; py = S; } else { px = 0; py = S - u * S; }
    px += (vnoise(3 + i * 1.3) - .5) * S * .036; py += (vnoise(43 + i * 1.3) - .5) * S * .036;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineWidth = S * .1;
  c.beginPath(); c.moveTo(S * .28, S * .78); c.lineTo(S * .5, S * .24); c.lineTo(S * .72, S * .78); c.stroke();
  for (let i = 0; i < 60; i++) {
    c.globalAlpha = .4 + .5 * vnoise(i * 1.1);
    c.beginPath(); c.arc(vnoise(i * 3.7) * S, vnoise(91 + i * 2.9) * S, S * (.004 + .01 * vnoise(i * 5.3)), 0, 7); c.fill();
  }
  c.restore();
}
function textInk(L, txt, x, y, size, am, align = 'left', font = 'NotoSerifSB') {
  const c = L.cd; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = clamp(am * .92); c.fillStyle = '#141210'; c.font = `${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'alphabetic';
  txt.split('\n').forEach((ln, i) => c.fillText(ln, x, y + i * size * 1.25));
  c.restore();
}

// ---------- scenes ----------
function scene1(L, t) { // Sparta, agoge (0–17.6)
  const tq = Math.floor(t * 12) / 12;
  const cam = { x: lerp(-60, 40, seg(t, 0, 17.6)), y: lerp(30, -10, seg(t, 0, 17.6)), s: lerp(.94, 1.08, seg(t, 0, 17.6)) };
  const reveal = seg(t, .4, 3.2);
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = reveal; L.cw.drawImage(farSparta(), -340, -60); L.cw.restore();
  xf(L, cam, .6); L.cw.save(); L.cw.globalAlpha = reveal * .9; L.cw.drawImage(midSparta(), -340, 0); L.cw.restore();
  mist(L, t, 640, .8, 2);
  xf(L, cam, 1);
  // ink drop blooming at start
  if (t < 3.4) { const r = ease(seg(t, .2, 2.6)) * 130; blot(L.cw, 760, 430, r, .5 * (1 - seg(t, 2.2, 3.4)), 0, .7, 9); }
  // Sparta: columns + roofs at mountain foot
  const cityA = seg(t, 2.2, 5);
  for (let i = 0; i < 6; i++) column(L, 420 + i * 74, 780, 150 - (i % 2) * 18, cityA * .8, 10 + i);
  stroke(L, [[380, 618], [640, 576], [910, 618]], { w: 16, tone: TONE.nong, dry: .5, wet: .3, prof: 'brush', seed: 21 }, seg(t, 2.6, 4.4), cityA);
  for (let i = 0; i < 4; i++) {
    const x = 1080 + i * 150;
    stroke(L, [[x, 800], [x + 55, 742], [x + 112, 800]], { w: 11, tone: TONE.zhong, dry: .55, wet: .25, prof: 'brush', seed: 30 + i }, seg(t, 3 + i * .5, 5 + i * .5), cityA * .85);
    stroke(L, [[x + 14, 800], [x + 14, 846], [x + 98, 846], [x + 98, 800]], { w: 6, tone: TONE.dan, dry: .6, prof: 'even', seed: 40 + i }, 1, cityA * .7);
  }
  groundLine(L, 180, 1780, 880, .85, 5);
  // training ground: boys drilling, young Leonidas front with red cloak
  const drill = seg(t, 5.5, 8);
  for (let i = 0; i < 4; i++) {
    const x = 520 + i * 190, ph = i * 1.3;
    hoplite(L, x, 872, 150, { tq, am: drill * .75, thrust: Math.max(0, Math.sin(tq * 3.4 + ph)), spearAngle: -.12, shield: i % 2 === 0, phase: ph });
  }
  const grow = seg(t, 12, 17.4); // child grows toward adult across agoge line
  hoplite(L, lerp(1010, 1060, grow), 892, lerp(168, 252, grow), {
    tq, cloak: true, lambda: true, thrust: Math.max(0, Math.sin(tq * 3.4)), spearAngle: -.1, am: seg(t, 4.6, 6.4)
  });
  pine(L.ink, 1660, 880, 1.15, 5, t, .6, -1);
  birds(L, t, .55 * seg(t, 6, 9));
  // vertical title
  const titleA = seg(t, 3.4, 6);
  'LEONIDAS'.split('').forEach((ch, i) => {
    const a = titleA * seg(t, 3.6 + i * .32, 4.4 + i * .32);
    if (a > 0) textInk(L, ch, 1768, 190 + i * 74, 58, a, 'center');
  });
  if (titleA > 0) { xf(L, { x: 0, y: 0, s: 1 }, 1); sealLambda(L, 1732, 806, 72, titleA * seg(t, 6.4, 7.6)); }
  mist(L, t + 40, 930, .55, 8);
}

function scene2(L, t) { // throne (17.6–29.3)
  const lt = t - 17.6, tq = Math.floor(t * 12) / 12;
  const cam = { x: lerp(-140, 60, seg(lt, 0, 11.7)), y: 0, s: lerp(1.0, 1.1, seg(lt, 0, 11.7)) };
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = .8; L.cw.drawImage(farSparta(), -340, -40); L.cw.restore();
  xf(L, cam, .6); mist(L, t, 620, .7, 3);
  xf(L, cam, 1);
  // colonnade receding
  for (let i = 0; i < 7; i++) column(L, 260 + i * 230, 860, 380 - i * 12, .55 + i * .05, 50 + i);
  stroke(L, [[170, 462], [960, 420], [1760, 462]], { w: 20, tone: TONE.nong, dry: .5, wet: .3, prof: 'brush', seed: 61 }, seg(lt, .4, 2.6), .9);
  // throne: steps + high seat, empty
  const thA = seg(lt, 1.2, 3.4);
  for (let i = 0; i < 3; i++) stroke(L, [[1180 - i * 46, 872 - i * 34], [1520 + i * 46, 872 - i * 34]], { w: 13, tone: TONE.zhong, dry: .5, prof: 'even', seed: 64 + i }, 1, thA);
  mass(L.cw, [[1280, 770], [1420, 770], [1420, 560], [1280, 560]], .3 * thA, 8, 68);
  stroke(L, [[1272, 560], [1350, 508], [1428, 560]], { w: 15, tone: TONE.jiao, dry: .4, prof: 'brush', seed: 69 }, seg(lt, 2.4, 4), thA);
  stroke(L, [[1280, 770], [1280, 560], [1420, 560], [1420, 770]], { w: 8, tone: TONE.nong, dry: .45, prof: 'even', seed: 70 }, 1, thA * .9);
  groundLine(L, 140, 1800, 892, .85, 7);
  // Leonidas walks in and stops before throne
  const walk = seg(lt, .6, 6.4), x = lerp(330, 1030, ease(walk));
  const walking = walk > 0 && walk < 1;
  hoplite(L, x, 888, 300, { tq, cloak: true, lambda: true, step: walking, spearAngle: -1.25, phase: 0 });
  // crown stroke painted above head once he stops
  const crownP = seg(lt, 7.2, 9.2);
  if (crownP > 0) {
    const hx = x + 14, hy = 888 - 300 * 1.13;
    drawSeq(L.ink, [
      mk([[hx - 44, hy], [hx - 30, hy - 34], [hx - 8, hy - 8]], { w: 9, tone: TONE.jiao, dry: .35, prof: 'brush', seed: 71 }),
      mk([[hx - 8, hy - 8], [hx + 8, hy - 42], [hx + 26, hy - 8]], { w: 9, tone: TONE.jiao, dry: .35, prof: 'brush', seed: 72 }),
      mk([[hx + 26, hy - 8], [hx + 44, hy - 32], [hx + 48, hy]], { w: 9, tone: TONE.jiao, dry: .35, prof: 'brush', seed: 73 }),
    ], crownP, .95);
  }
  birds(L, t, .4);
  mist(L, t + 20, 940, .5, 5);
}

const FLOOD = (() => { const R = mulberry(7), pts = []; for (let i = 0; i < 900; i++) pts.push([R(), R(), R()]); return pts; })();
function scene3(L, t) { // Persian flood + march north (29.3–50.5)
  const lt = t - 29.3, tq = Math.floor(t * 12) / 12;
  const cam = { x: lerp(80, -40, seg(lt, 0, 21.2)), y: lerp(10, -16, seg(lt, 0, 21.2)), s: lerp(1.02, 1.12, seg(lt, 0, 21.2)) };
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = .75; L.cw.drawImage(farPass(), -340, -30); L.cw.restore();
  xf(L, cam, .6); mist(L, t, 600, .6, 4);
  xf(L, cam, 1);
  groundLine(L, 120, 1820, 884, .8, 9);
  // ink flood from the east (right): mass + thousands of soldier dots/lines
  const flood = seg(lt, 1.2, 9.5);           // front advances leftward
  const frontX = lerp(2050, 880, ease(flood));
  const wave = Math.sin(t * 1.7) * 26;
  mass(L.cw, [[frontX + wave, 470], [1500, 400], [1980, 430], [1980, 884], [frontX + 160, 884], [frontX - 60 + wave, 700]],
    .5, 34, 201, [frontX, 0, 1980, 0, .25, 1.25]);
  for (const [u, v, w] of FLOOD) {
    const x = frontX + 30 + u * (1980 - frontX), y = 500 + v * 370;
    if (x > 1960) continue;
    const a = clamp((x - frontX) / 260) * (.35 + w * .55);
    if (w > .945) { // banner poles in the mass
      stroke(L, [[x, y], [x + 3, y - 74]], { w: 3.4, tone: TONE.jiao, dry: .4, prof: 'tip', seed: 210 + u * 90 }, 1, a);
      stroke(L, [[x + 3, y - 74], [x + 42, y - 62], [x + 4, y - 48]], { w: 8, tone: TONE.nong, dry: .5, prof: 'lens', seed: 220 + u * 90 }, 1, a * .9);
    } else blot(L.cd, x, y, 3.4 + w * 4.6, a, 0, 1.25, u * 80);
  }
  // front-rank Persians, readable figures
  const rankA = seg(lt, 4.5, 7.5);
  for (let i = 0; i < 6; i++) {
    const x = frontX + 90 + i * 128 + Math.sin(tq * 2 + i) * 6;
    persian(L, x, 884, 215 - (i % 2) * 22, { tq, am: rankA * .92, step: lt > 5 && lt < 12, phase: i * 1.1 });
  }
  // ships on blank sea, lower right, arriving
  const shipA = seg(lt, 3, 7);
  for (let i = 0; i < 3; i++) {
    const x = lerp(2150, 1420 + i * 230, ease(seg(lt, 3 + i * 1.4, 10 + i * 1.4))), y = 934 + i * 26;
    stroke(L, [[x - 95, y], [x, y + 26], [x + 105, y - 6]], { w: 13, tone: TONE.nong, dry: .5, wet: .3, prof: 'brush', seed: 240 + i }, 1, shipA * .9);
    stroke(L, [[x, y], [x, y - 118]], { w: 5, tone: TONE.jiao, dry: .4, prof: 'tip', seed: 245 + i }, 1, shipA);
    mass(L.cw, [[x + 4, y - 116], [x + 74, y - 88], [x + 6, y - 52]], .42 * shipA, 7, 250 + i);
    for (let k = 0; k < 4; k++) stroke(L, [[x - 60 + k * 36, y + 16], [x - 84 + k * 36, y + 52]], { w: 3.4, tone: TONE.zhong, dry: .55, prof: 'tip', seed: 255 + i * 9 + k }, 1, shipA * .8);
  }
  // Leonidas small at left, facing flood; then marches right during P5
  const march = seg(lt, 11, 19.5);
  const lx = lerp(430, 700, ease(march));
  hoplite(L, lx, 888, 272, { tq, cloak: true, lambda: true, step: march > 0 && march < 1, spearAngle: -1.2 });
  for (let i = 0; i < 4; i++) hoplite(L, lx - 150 - i * 118, 884, 232, { tq, am: .8, step: march > 0 && march < 1, phase: i * 1.4, spearAngle: -1.25 });
  // coast map line + red point at Thermopylae, painted late in P5
  const mapP = seg(lt, 15.5, 19.8);
  if (mapP > 0) {
    stroke(L, [[300, 300], [620, 250], [900, 292], [1180, 226], [1500, 272]], { w: 6, tone: TONE.zhong, dry: .55, wet: .25, prof: 'brush', seed: 270 }, mapP, .85);
    const dotA = seg(lt, 18.6, 19.6);
    if (dotA > 0) { const c = L.cc; c.save(); c.globalAlpha = dotA; c.fillStyle = `rgb(${VERM.join(',')})`; c.beginPath(); c.arc(1052, 258, 13 + Math.sin(t * 3) * 2.4, 0, 7); c.fill(); c.restore(); }
  }
  birds(L, t, .35);
  mist(L, t + 9, 945, .5, 6);
}

function shieldWall(L, t, cx, baseY, am = 1, rows = 3, cols = 7, h = 215) {
  const tq = Math.floor(t * 12) / 12;
  for (let r = rows - 1; r >= 0; r--) {
    for (let i = 0; i < cols; i++) {
      const x = cx + (i - (cols - 1) / 2) * 118 + r * 44, y = baseY - r * 52;
      const brace = Math.sin(tq * 2.4 + i + r) * .02;
      hoplite(L, x, y, h - r * 16, { tq, am: am * (1 - r * .3), lean: brace + .05, spearAngle: -.42, lambda: r === 0, phase: i + r * 2 });
    }
  }
}
function scene4(L, t) { // Thermopylae, Molon labe, two days (50.5–79.5)
  const lt = t - 50.5, tq = Math.floor(t * 12) / 12;
  const still = lt > 10.5 && lt < 19.5; // Molon labe stillness
  const cam = { x: still ? 0 : lerp(-50, 46, seg(lt, 0, 29)), y: lerp(6, -12, seg(lt, 0, 29)), s: lerp(1.03, 1.13, seg(lt, 0, 29)) };
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = .8; L.cw.drawImage(farPass(), -340, -20); L.cw.restore();
  xf(L, cam, .62); mist(L, t, 590, .65, 7);
  xf(L, cam, 1);
  // pass walls: cliffs left and right, sea blank far right
  cliff(L.ink, -90, 300, 2.5, 3, 1);
  cliff(L.ink, 1560, 260, 2.3, 8, -1);
  pine(L.ink, 240, 318, .9, 5, t, .5, 1);
  groundLine(L, 150, 1800, 890, .85, 11);
  // sea streaks right
  for (let i = 0; i < 5; i++) stroke(L, [[1560 + i * 30, 905 + i * 26], [1830, 898 + i * 26]], { w: 3.6, tone: TONE.dan, dry: .7, prof: 'brush', seed: 300 + i }, 1, .55);
  const wallA = seg(lt, .5, 3);
  shieldWall(L, t, 730, 888, wallA, 2, 6, 208);
  hoplite(L, 760, 902, 292, { tq, cloak: true, lambda: true, lean: .04, spearAngle: -.3, am: wallA });
  // Persian waves: advance & break, twice (before stillness small, after big)
  const wavePhase = lt < 10.5 ? seg(lt, 3.5, 10.5) : seg(lt, 20, 28.6);
  const adv = Math.sin(clamp(wavePhase) * Math.PI); // in then out
  const frontX = lerp(1620, 1090, ease(adv));
  if (lt > 3.2) {
    mass(L.cw, [[frontX, 520], [1560, 460], [1960, 500], [1960, 890], [frontX + 130, 890], [frontX - 40, 720]],
      .46, 30, 310, [frontX, 0, 1960, 0, .3, 1.2]);
    for (let i = 0; i < 7; i++) {
      const x = frontX + 70 + i * 112;
      persian(L, x, 888, 208 - (i % 2) * 18, { tq, am: .9, step: adv > .08 && adv < .92, phase: i * 1.2, lean: 0 });
    }
    // arrows arcing onto shields during advance
    if (adv > .25 && adv < .95) {
      for (let i = 0; i < 14; i++) {
        const u = ((t * .55 + i / 14) % 1), x = lerp(1420, 830 + (i % 5) * 60, u), y = lerp(430, 700, u) - Math.sin(u * Math.PI) * 190;
        stroke(L, [[x + 26, y - 14], [x, y]], { w: 3, tone: TONE.jiao, dry: .4, prof: 'tip', seed: 320 + i }, 1, .8);
      }
    }
  }
  // MOLON LABE painted large in blank sky during stillness
  const ml = seg(lt, 12.2, 17.8);
  if (ml > 0) {
    const txt = 'MOLON LABE', size = 118;
    const c = L.cd; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.font = `${size}px NotoSerifSB`; c.textAlign = 'left'; c.fillStyle = '#141210';
    let x = 960 - c.measureText(txt).width / 2;
    txt.split('').forEach((ch, i) => {
      const a = seg(ml, i / txt.length, (i + 1.6) / txt.length);
      c.globalAlpha = a * .94; c.fillText(ch, x, 300);
      x += c.measureText(ch).width;
    });
    c.restore();
    const sub = seg(lt, 17.2, 18.4) * (1 - seg(lt, 19.2, 20.2));
    if (sub > 0) textInk(L, 'datang dan ambillah', 960, 372, 44, sub, 'center', 'NotoSerif');
  }
  mist(L, t + 14, 948, .5, 9);
}

function scene5(L, t) { // Ephialtes, allies dismissed (79.5–101.1)
  const lt = t - 79.5, tq = Math.floor(t * 12) / 12;
  const dawn = seg(lt, 8.6, 13);
  const cam = { x: lerp(-70, 50, seg(lt, 0, 21.6)), y: lerp(-24, 8, seg(lt, 0, 21.6)), s: lerp(1.06, 1.12, seg(lt, 0, 21.6)) };
  xf(L, cam, .35);
  L.cw.save(); L.cw.globalAlpha = lerp(.95, .62, dawn); L.cw.drawImage(nightMtn(), -340, -30); L.cw.restore();
  // night wash upper frame, lifting at dawn
  mass(L.cw, [[-200, -60], [2120, -60], [2120, 330], [-200, 430]], .34 * (1 - dawn * .8), 60, 401);
  // moon: blank paper circle ringed by ink
  const moonA = 1 - dawn * .75;
  const ring = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; ring.push([1560 + Math.cos(a) * 74, 210 + Math.sin(a) * 74]); }
  stroke(L, ring, { w: 7, tone: TONE.zhong, dry: .55, wet: .3, prof: 'even', seed: 402 }, 1, moonA * .8);
  xf(L, cam, .62); mist(L, t, 640, .8, 11);
  xf(L, cam, 1);
  cliff(L.ink, -70, 330, 2.4, 4, 1);
  groundLine(L, 150, 1820, 892, .85, 13);
  // mountain path diagonal + Ephialtes climbing, Persian file behind
  const pathP = seg(lt, 1, 6);
  stroke(L, [[520, 860], [820, 640], [1120, 470], [1460, 330]], { w: 5, tone: TONE.dan, dry: .75, prof: 'brush', seed: 410 }, pathP, .8);
  const climb = seg(lt, 2, 9.5);
  const ex = lerp(560, 1380, ease(climb)), ey = lerp(848, 362, ease(climb));
  persian(L, ex, ey, 128, { tq, dir: 1, step: climb > 0 && climb < 1, am: .95 });
  for (let i = 0; i < 6; i++) {
    const u = clamp(climb - .07 * (i + 1));
    persian(L, lerp(520, 1340, ease(u)), lerp(856, 380, ease(u)), 118, { tq, dir: 1, step: climb > 0 && climb < 1, phase: i, am: .55 + .06 * i });
  }
  // Greek position below left
  shieldWall(L, t, 520, 890, .9, 2, 5, 200);
  hoplite(L, 560, 900, 278, { tq, cloak: true, lambda: true, spearAngle: -.3 });
  // allies walk away into mist at dawn (P10), remaining circle stays
  const leave = seg(lt, 10.5, 19.5);
  for (let i = 0; i < 6; i++) {
    const x = lerp(820 + i * 96, 420 - i * 130, ease(clamp(leave * 1.15 - i * .03)));
    hoplite(L, x, 886, 218, { tq, dir: -1, step: leave > 0 && leave < 1, phase: i * 1.3, spearAngle: -1.3, am: (1 - seg(leave, .55, 1)) * .85 });
  }
  if (leave > .3) {
    // circle of remaining around Leonidas
    const circA = seg(lt, 15, 19);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + .4;
      hoplite(L, 560 + Math.cos(a) * 215, 892 + Math.sin(a) * 26, 205, { tq, dir: Math.cos(a) > 0 ? 1 : -1, spearAngle: -.5, am: circA * .9, phase: i });
    }
  }
  mist(L, t + 30, 950, .65, 12);
}

function scene6(L, t) { // third day, death (101.1–116.1)
  const lt = t - 101.1, tq = Math.floor(t * 12) / 12;
  const death = seg(lt, 10.6, 12.4);
  const cam = { x: lerp(-30, 0, seg(lt, 0, 15)), y: lerp(0, 26, seg(lt, 0, 15)), s: lerp(1.08, 1.24, seg(lt, 0, 13)) };
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = .7; L.cw.drawImage(farPass(), -340, -10); L.cw.restore();
  xf(L, cam, .62); mist(L, t, 620, .55, 13);
  xf(L, cam, 1);
  cliff(L.ink, -110, 300, 2.5, 3, 1);
  cliff(L.ink, 1580, 270, 2.3, 8, -1);
  groundLine(L, 150, 1800, 894, .85, 15);
  // ink masses closing from both sides
  const close = seg(lt, .6, 10.5);
  const lx = lerp(60, 430, ease(close)), rx = lerp(1860, 1180, ease(close));
  mass(L.cw, [[-80, 500], [lx, 560], [lx + 90, 730], [lx - 30, 894], [-80, 894]], .34, 32, 501, [lx, 0, -80, 0, .3, 1.2]);
  mass(L.cw, [[2000, 490], [rx, 550], [rx - 90, 730], [rx + 30, 894], [2000, 894]], .34, 32, 502, [rx, 0, 2000, 0, .3, 1.2]);
  for (let i = 0; i < 5; i++) {
    persian(L, lx + 30 + i * 46, 888, 205, { tq, dir: 1, step: close < 1, phase: i, am: .92 });
    persian(L, rx - 30 - i * 46, 888, 205, { tq, dir: -1, step: close < 1, phase: i + 3, am: .92 });
  }
  // remaining Greeks fighting, falling one by one
  const fighters = [[700, 1], [820, 1], [1080, -1], [960, -1], [640, 1], [1140, -1]];
  fighters.forEach(([x, dir], i) => {
    const f = seg(lt, 5.5 + i * 1.15, 7 + i * 1.15);
    hoplite(L, x, 894, 238, {
      tq, dir, fall: f, thrust: f < 1 ? Math.max(0, Math.sin(tq * 5 + i * 2)) : 0,
      spearAngle: -.2, spear: f < .6, shield: f < .75, phase: i * 1.7, am: .95 - f * .25
    });
  });
  // broken spears on ground
  for (let i = 0; i < 6; i++) {
    const x = 620 + i * 110, a = seg(lt, 4 + i, 5 + i);
    if (a > 0) stroke(L, [[x, 902], [x + 74, 888]], { w: 4, tone: TONE.jiao, dry: .45, prof: 'tip', seed: 510 + i }, a, .8);
  }
  // Leonidas center: fights, falls, cloak spreads
  hoplite(L, 905, 900, 300, {
    tq, cloak: true, lambda: true, fall: death, cloakSpread: death,
    thrust: death < 1 ? Math.max(0, Math.sin(tq * 5.2)) : 0, spearAngle: -.18, spear: death < .5
  });
  // great black stroke crossing at the fall
  const slash = seg(lt, 10.4, 11.1);
  if (slash > 0 && lt < 13.4) {
    stroke(L, [[560, 470], [960, 640], [1400, 820]], { w: 15, tone: TONE.jiao, dry: .5, wet: .3, prof: 'nail', seed: 520 },
      slash, .55 * (1 - seg(lt, 12.2, 13.4)));
  }
  // ink splatter settling
  if (lt > 11) for (let i = 0; i < 26; i++) {
    const R = mulberry(600 + i), x = 700 + R() * 520, y = 760 + R() * 150;
    blot(L.cd, x, y, 2 + R() * 6, .5 * seg(lt, 11, 12.6), R() * 3, .7, i);
  }
  // single ink drop in the stillness after
  if (lt > 13.2) {
    const dy = lerp(300, 820, ease(seg(lt, 13.2, 14.3)));
    blot(L.cd, 960, dy, 9, .9, 0, 1.5, 42);
    if (lt > 14.3) { const r = (lt - 14.3) * 90; stroke(L, (() => { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2; p.push([960 + Math.cos(a) * r, 838 + Math.sin(a) * r * .22]); } return p; })(),
      { w: 4, tone: TONE.zhong, dry: .6, prof: 'even', seed: 530 }, 1, clamp(1 - (lt - 14.3) / .7) * .8); }
  }
  mist(L, t + 50, 955, .5, 14);
}

function scene7(L, t) { // gravestone, scroll pull-back, seal (116.1–141.5)
  const lt = t - 116.1, tq = Math.floor(t * 12) / 12;
  const pull = seg(lt, 12.5, 21);
  const cam = { x: 0, y: lerp(10, 0, pull), s: lerp(1.14, .82, ease(pull)) };
  xf(L, cam, .35); L.cw.save(); L.cw.globalAlpha = .72; L.cw.drawImage(farPass(), -340, -20); L.cw.restore();
  xf(L, cam, .62); mist(L, t, 610, .75, 15);
  xf(L, cam, 1);
  cliff(L.ink, -90, 310, 2.4, 3, 1);
  cliff(L.ink, 1570, 280, 2.2, 8, -1);
  groundLine(L, 150, 1800, 892, .8, 17);
  // Persian ships fading away far right
  const shipA = (1 - seg(lt, 2, 9)) * .8;
  if (shipA > .02) for (let i = 0; i < 3; i++) {
    const x = 1420 + i * 210 + lt * 26, y = 950 + i * 28;
    stroke(L, [[x - 85, y], [x, y + 22], [x + 95, y - 5]], { w: 11, tone: TONE.zhong, dry: .55, prof: 'brush', seed: 700 + i }, 1, shipA);
    stroke(L, [[x, y], [x, y - 100]], { w: 4.4, tone: TONE.zhong, dry: .5, prof: 'tip', seed: 705 + i }, 1, shipA);
    mass(L.cw, [[x + 4, y - 98], [x + 64, y - 74], [x + 6, y - 44]], .3 * shipA, 6, 710 + i);
  }
  // gravestone painted in
  const graveP = seg(lt, 8.8, 12.5);
  if (graveP > 0) {
    mass(L.cw, [[880, 892], [880, 700], [920, 648], [1000, 648], [1040, 700], [1040, 892]], .34 * graveP, 9, 720);
    stroke(L, [[880, 892], [880, 700], [920, 648], [1000, 648], [1040, 700], [1040, 892]],
      { w: 8, tone: TONE.nong, dry: .5, wet: .25, prof: 'even', seed: 721 }, graveP, .92);
    stroke(L, [[930, 800], [960, 722], [990, 800]], { w: 9, tone: TONE.jiao, dry: .4, prof: 'even', seed: 722 }, seg(lt, 11, 12.4), .9);
    // dry grass
    for (let i = 0; i < 22; i++) {
      const R = mulberry(730 + i), x = 760 + R() * 420, sway = Math.sin(t * 1.6 + i) * 7;
      stroke(L, [[x, 894], [x + sway, 894 - 34 - R() * 42]], { w: 3, tone: TONE.zhong, dry: .65, prof: 'tip', seed: 740 + i }, 1, graveP * .8);
    }
  }
  // fallen cloak remnant shrinking toward seal position as pull-back proceeds
  const cloakA = (1 - seg(lt, 9, 13)) * .9;
  if (cloakA > .02) {
    const c = L.cc; c.save(); c.globalAlpha = cloakA; c.fillStyle = `rgb(${VERM.join(',')})`;
    c.beginPath(); c.moveTo(820, 896); c.lineTo(905, 862); c.lineTo(1030, 884); c.lineTo(1080, 900); c.lineTo(900, 906); c.closePath(); c.fill(); c.restore();
  }
  pine(L.ink, 300, 892, 1.0, 6, t, .8, 1);
  birds(L, t, .5 * seg(lt, 6, 10));
  mist(L, t + 70, 950, .6, 16);
  // scroll mount + seal + inscription, screen space as pull-back completes
  if (pull > 0) {
    const c = L.cc; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = pull * .92; c.fillStyle = '#2b2620';
    c.fillRect(0, 0, 1920, 54 * pull); c.fillRect(0, 1080 - 54 * pull, 1920, 54 * pull);
    c.fillStyle = '#4a3f30'; c.fillRect(0, 54 * pull, 1920, 5); c.fillRect(0, 1080 - 54 * pull - 5, 1920, 5);
    c.restore();
    const sealA = seg(lt, 17.5, 20);
    if (sealA > 0) { xf(L, { x: 0, y: 0, s: 1 }, 1); sealLambda(L, 1620, 828, 118, sealA); }
    const insA = seg(lt, 18.5, 21.5);
    if (insA > 0) {
      textInk(L, 'LEONIDAS', 280, 246, 54, insA, 'left');
      textInk(L, 'Thermopylae · 480 SM', 282, 300, 36, insA * .85, 'left', 'NotoSerif');
    }
  }
  // final fade to blank paper
  const fadeA = seg(t, 139.6, 141.5);
  if (fadeA > 0) { const c = L.cd; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = fadeA; c.fillStyle = '#f2ecde'; c.fillRect(0, 0, 1920, 1080); c.restore(); }
}

const SCENES = [
  { from: 0, to: 17.6, fn: scene1, cx: 900, cy: 520 },
  { from: 17.6, to: 29.3, fn: scene2, cx: 1050, cy: 560 },
  { from: 29.3, to: 50.5, fn: scene3, cx: 1300, cy: 600 },
  { from: 50.5, to: 79.5, fn: scene4, cx: 760, cy: 620 },
  { from: 79.5, to: 101.1, fn: scene5, cx: 700, cy: 560 },
  { from: 101.1, to: 116.1, fn: scene6, cx: 905, cy: 640 },
  { from: 116.1, to: DUR, fn: scene7, cx: 960, cy: 700 },
];

// subtitles: inscription style, two chunks per paragraph
const SUBS = [
  ['Di Sparta, seorang anak tidak dilahirkan\nuntuk dirinya sendiri.', 'Ia dilahirkan untuk kota.'],
  ['Leonidas tumbuh dalam agoge — latihan keras\nyang menempa anak Sparta menjadi prajurit.', 'Ia bukan anak sulung.\nTakhta tidak pernah dijanjikan kepadanya.'],
  ['Tetapi ketika kakaknya, Raja Cleomenes,\nwafat tanpa pewaris, Leonidas naik takhta.', 'Sparta kini dipimpin seorang raja yang tahu\nbetul harga sebuah perintah.'],
  ['Tahun 480 sebelum Masehi,\nbadai datang dari timur.', 'Xerxes, raja agung Persia, membawa pasukan\nterbesar yang pernah dilihat Yunani.'],
  ['Kota-kota Yunani bersatu, dan memilih\nLeonidas memimpin mereka.', 'Ia berangkat ke utara, ke celah sempit\nThermopylae — gerbang panas di antara gunung dan laut.'],
  ['Bersamanya hanya tiga ratus prajurit Sparta,\ndan beberapa ribu sekutu.', 'Di celah sesempit itu, jumlah Persia yang\ntak terhitung tidak berarti apa-apa.'],
  ['Konon, ketika Xerxes menuntut senjata\nmereka diserahkan,', 'Leonidas menjawab dua kata: Molon labe.\nDatang dan ambillah.'],
  ['Dua hari, gelombang demi gelombang Persia\npecah di dinding perisai Yunani.', 'Bahkan pasukan elite Immortals\ndipukul mundur.'],
  ['Lalu seorang pengkhianat, Ephialtes,\nmenunjukkan jalan setapak gunung kepada Persia.', 'Saat fajar, Yunani akan terkepung.'],
  ['Leonidas memerintahkan sebagian besar sekutu\npulang, agar mereka bisa berperang di hari lain.', 'Ia sendiri tinggal — bersama tiga ratus Spartanya,\ndan tujuh ratus orang Thespiae yang menolak pergi.'],
  ['Di hari ketiga, mereka bertempur sampai tombak\npatah, lalu dengan pedang, lalu dengan tangan.', 'Leonidas gugur, dan orang-orangnya bertempur\nmemperebutkan jasadnya sampai yang terakhir roboh.'],
  ['Thermopylae kalah. Tetapi pengorbanan itu\nmembeli waktu — dan membakar keberanian Yunani.', 'Setahun kemudian, Persia terusir selamanya.'],
  ['Di celah itu kini hanya ada batu dan angin.', 'Dan pesan yang dititipkan Leonidas kepada yang lewat:\npergilah, katakan kepada Sparta, kami terbaring\ndi sini, menaati perintahnya.'],
];
function subtitle(L, t) {
  if (q.has('nosub')) return;
  for (let i = 0; i < 13; i++) {
    const a = P[i], b = P[i + 1], mid = a + (b - a) * .52;
    const chunk = t < mid ? 0 : 1;
    const ca = chunk ? mid : a, cb = chunk ? b : mid;
    if (t < ca || t > cb) continue;
    const txt = SUBS[i][chunk];
    const alpha = Math.min(seg(t, ca, ca + .45), 1 - seg(t, cb - .45, cb));
    if (alpha <= 0) continue;
    const size = 41, x = 150, lines = txt.split('\n');
    const y = 1018 - (lines.length - 1) * size * 1.28;
    const c = L.cd; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    // soft paper halo for legibility, no box
    c.globalAlpha = alpha * .38; c.fillStyle = '#f2ecde';
    c.font = `italic ${size}px NotoSerif`;
    lines.forEach((ln, j) => { for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) c.fillText(ln, x + 34 + dx, y + j * size * 1.28 + dy); });
    c.globalAlpha = alpha * .98; c.fillStyle = '#100e0c';
    lines.forEach((ln, j) => c.fillText(ln, x + 34, y + j * size * 1.28));
    c.restore();
    const cc = L.cc; cc.save(); cc.setTransform(1, 0, 0, 1, 0, 0);
    cc.globalAlpha = alpha * .92; cc.fillStyle = `rgb(${VERM.join(',')})`;
    cc.fillRect(x, y - size * .78, 15, 15); cc.restore();
  }
}

function render(t) {
  t = clamp(t, 0, DUR - .001);
  reseed(12345);
  A.clear(); B.clear();
  let idx = SCENES.findIndex(s => t >= s.from && t < s.to);
  if (idx < 0) idx = SCENES.length - 1;
  const cur = SCENES[idx];
  const transDur = 1.7, transStart = cur.to - transDur;
  let o = { bleed: 6, rim: .8, vig: .2, warm: .5 };
  if (idx < SCENES.length - 1 && t >= transStart) {
    const nxt = SCENES[idx + 1];
    cur.fn(A, t);
    nxt.fn(B, Math.max(t, nxt.from));
    const u = seg(t, transStart, cur.to);
    o.trans = [nxt.cx, nxt.cy, ease(u) * 2500, 1];
    o.paperB = [idx * 700, idx * 130, 1];
    subtitle(B, t);
  } else {
    cur.fn(A, t);
    subtitle(A, t);
  }
  o.paper = [idx * 700, idx * 130, 1];
  // poster mode: title inscription
  if (q.has('poster')) {
    textInk(A, 'LEONIDAS', 170, 900, 92, .95, 'left');
    textInk(A, 'Thermopylae · 480 SM', 174, 962, 40, .85, 'left', 'NotoSerif');
    xf(A, { x: 0, y: 0, s: 1 }, 1); sealLambda(A, 1560, 820, 120, .95);
  }
  comp(A, B, o);
}
const FROM = parseFloat(q.get('from') || 0), TO = parseFloat(q.get('to') || DUR);
window.DUR = TO - FROM;
window.render = t => render(t + FROM);
window.READY = true;
