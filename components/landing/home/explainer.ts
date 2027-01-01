/**
 * The home page explainer. Every frame is a pure function of time, so the player, the
 * tap-through steps and the exported videos all draw from this one file.
 * The race is an example: 100 runners split 10/16/27/32/15.
 */

type Ctx = CanvasRenderingContext2D;
type Runner = {
  /** Finish order, 0 = first across the line. */
  i: number;
  team: number;
  /** Place on the team, from 1. */
  place: number;
  col: number;
  row: number;
  /** Runners in this column. */
  n: number;
  lane: number;
  sx: number;
  off: number;
  tf: number;
};
type FigureOptions = { effort?: number; stand?: number; cheer?: number; build?: number; hair?: boolean; cap?: boolean };
type TextOptions = { w?: number; f?: string; a?: CanvasTextAlign };

export const TEAMS = [
  { name: 'Alpha', n: 10, cols: [2, 1, 2, 2, 3], c: '#f5222d', bg: '#4a0b0e' },
  { name: 'Bravo', n: 16, cols: [4, 5, 7], c: '#1aa7ec', bg: '#0d2f4a' },
  { name: 'Charlie', n: 27, cols: [8, 9, 10], c: '#35d02b', bg: '#0c3a14' },
  { name: 'Delta', n: 32, cols: [10, 8, 8, 6], c: '#ff8a1e', bg: '#4a2608' },
  { name: 'Echo', n: 15, cols: [5, 3, 2, 2, 1, 2], c: '#b43cff', bg: '#2f0d47' },
];
/** Places on every team's podium. */
export const PODIUM = 5;
const NAVY = '#0b2236', ORANGE = '#f26822', TAU = Math.PI * 2;
const TINT = ['#f4f8fc', '#c3d3e4', '#9db4cc', '#dfe9f3', '#7f9ab6'];
const img: Record<string, HTMLImageElement> = {};
// next/font renames the families, so the page passes in the real names.
let disp = 'Oswald, sans-serif', body = 'Inter, sans-serif';
export const setFonts = (display: string, text: string) => { disp = display; body = text; };
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ss = (a: number, b: number, t: number) => { const x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const pop = (a: number, b: number, t: number) => { const x = cl((t - a) / (b - a)) - 1; return x === -1 ? 0 : 1 + 2.4 * x * x * x + 1.4 * x * x; };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// The field, fastest first. Column = finish time, row = stack height in that column.
export const FIELD: Runner[] = [];
const YOU = 28;
{ let col = 0;
  TEAMS.forEach((T, ti) => { let place = 0;
    T.cols.forEach(n => { for (let r = 0; r < n; r++) FIELD.push({ i: FIELD.length, team: ti, place: ++place, col, row: r, n, lane: 0, sx: 0, off: 0, tf: 0 }); col++; });
  });
  FIELD.forEach(f => { f.lane = f.i === YOU ? .9 : rnd(f.i + 3); f.sx = rnd(f.i + 50); f.off = rnd(f.i + 90) * TAU;
    f.tf = 7.2 + (f.col + .15 + .7 * (f.row + .5) / f.n) / 21 * 8.3; });
}
const ORDER = [...FIELD].sort((a, b) => Number(a.i === YOU) - Number(b.i === YOU) || a.lane - b.lane); // you draw on top

// One articulated runner. y is the ground, h the height, ph the stride phase.
function figure(c: Ctx, x: number, y: number, h: number, ph: number, col: string, o: FigureOptions = {}) {
  const e = o.effort ?? 1, st = o.stand || 0, up = o.cheer || 0, B = o.build ?? 1, g = 1 - st;
  const bob = Math.abs(Math.sin(ph)) * .035 * h * g, lean = .13 * e * g;
  const hx = x, hy = y - .485 * h - bob, sx = hx + Math.sin(lean) * .3 * h, sy = hy - Math.cos(lean) * .3 * h;
  c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = 'round';
  const limb = (x0: number, y0: number, a1: number, l1: number, a2: number, l2: number, w1: number, w2: number, foot = false) => {
    const x1 = x0 + Math.sin(a1) * l1 * h, y1 = y0 + Math.cos(a1) * l1 * h;
    const x2 = x1 + Math.sin(a2) * l2 * h, y2 = y1 + Math.cos(a2) * l2 * h;
    c.lineWidth = w1 * h * B; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.lineWidth = w2 * h; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    if (foot) c.lineTo(x2 + Math.cos(a2 * .8) * .075 * h, y2 - Math.sin(a2 * .8) * .075 * h + .008 * h);
    c.stroke();
  };
  const leg = (p: number, side: number) => { p = ((p % TAU) + TAU) % TAU;
    const th = (.2 + .72 * Math.cos(p)) * e * g + side * .1 * st, d = p - 1.42 * Math.PI;
    const kn = (.28 + 1.65 * Math.exp(-d * d / .75) * e) * g;
    limb(hx, hy, th, .245, th - kn, .235, .1, .068, true); };
  const arm = (p: number, side: number) => {
    const a = mix((-.12 + .72 * Math.cos(p)) * e * g + side * .16 * st, side * 2.5, up), b = mix(a + 1.65 * g + .1 * st, side * 2.85, up);
    limb(sx + side * .035 * h * st, sy + .035 * h, a, .16, b, .15, .06, .05); };
  arm(ph, -1); leg(ph + Math.PI, -1);
  c.lineWidth = .15 * h * B; c.beginPath(); c.moveTo(hx, hy - .02 * h); c.lineTo(sx, sy + .06 * h); c.stroke();
  leg(ph, 1); arm(ph + Math.PI, 1);
  const kx = sx + .035 * h * g, ky = sy - .105 * h;
  c.beginPath(); c.arc(kx, ky, .074 * h, 0, TAU); c.fill();
  if (o.hair) { c.lineWidth = .04 * h; c.beginPath(); c.moveTo(kx - .05 * h, ky - .02 * h); c.quadraticCurveTo(kx - .13 * h, ky - .03 * h, kx - .16 * h, ky + (.06 + .04 * Math.sin(ph * 2)) * h); c.stroke(); }
  if (o.cap) { c.lineWidth = .03 * h; c.beginPath(); c.moveTo(kx, ky - .035 * h); c.lineTo(kx + .125 * h, ky - .025 * h); c.stroke(); }
}

// Sunrise over a ridge, with the whole pack on it. Used by the hero and the end card.
export function sunrise(c: Ctx, W: number, H: number, t: number, o: { size?: number; sunX?: number; ground?: number } = {}) {
  const S = o.size || Math.max(56, Math.min(112, W * .078)), base = H - S * (o.ground ?? .95), sc = t * S * .55;
  const g = c.createLinearGradient(0, 0, 0, base); g.addColorStop(0, '#f26822'); g.addColorStop(.55, '#f7813a'); g.addColorStop(1, '#ffc27c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const X = W * (o.sunX ?? .74), R = Math.min(W * .3, H * .3), Y = base - R * .62;
  c.fillStyle = 'rgba(255,226,176,.22)'; c.beginPath(); c.arc(X, Y, R * 1.45, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,226,176,.3)'; c.beginPath(); c.arc(X, Y, R * 1.2, 0, TAU); c.fill();
  c.fillStyle = '#ffe9c6'; c.beginPath(); c.arc(X, Y, R, 0, TAU); c.fill();
  const hill = (col: string, y0: number, amp: number, len: number, spd: number, seed: number) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) { const u = (x + sc * spd) / (len * S) + seed; c.lineTo(x, y0 - amp * S * (Math.sin(u) + .5 * Math.sin(u * 2.3 + 1) + .25 * Math.sin(u * 4.1))); }
    c.lineTo(W, H); c.fill(); };
  hill('#ee8a48', base - S * .95, .5, 2.6, .06, 1); hill('#cf5a26', base - S * .5, .42, 1.9, .14, 4); hill('#7e3524', base - S * .1, .3, 1.5, .3, 2);
  // pines on the middle ridge
  c.fillStyle = '#5b2a26';
  const gap = S * .62, k0 = Math.floor(sc * .5 / gap) - 1;
  for (let k = k0; k < k0 + W / gap + 3; k++) { if (rnd(k + 400) < .42) continue;
    const x = k * gap - sc * .5 + rnd(k) * gap * .7, h = S * (.45 + rnd(k + 9) * .6), y = base + S * .15;
    c.beginPath(); for (let j = 0; j < 3; j++) { const q = j * .24, w = h * (.13 + j * .06); c.moveTo(x, y - h * (1 - q)); c.lineTo(x - w, y - h * (.58 - q)); c.lineTo(x + w, y - h * (.58 - q)); c.closePath(); } c.rect(x - h * .03, y - h * .2, h * .06, h * .3); c.fill(); }
  const gy = (x: number) => base + S * .1 * Math.sin((x + sc) / (S * 4.2)) + S * .05 * Math.sin((x + sc) / (S * 1.7));
  c.fillStyle = NAVY; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) c.lineTo(x, gy(x)); c.lineTo(W, H); c.fill();
  c.strokeStyle = NAVY; c.lineWidth = Math.max(1.2, S * .016); c.beginPath();
  const tg = S * .2, t0 = Math.floor(sc / tg);
  for (let k = t0; k < t0 + W / tg + 2; k++) { const x = k * tg - sc + rnd(k) * tg, q = rnd(k + 7) * S * .1; if (q < S * .03) continue; const y = gy(x) + 1; c.moveTo(x, y); c.lineTo(x - q * .3, y - q); c.moveTo(x + 3, y); c.lineTo(x + 3 + q * .4, y - q * .8); } c.stroke();
  const n = Math.max(5, Math.round(W / (S * 1.28)));
  for (let i = 0; i < n; i++) {
    const u = (i + .5 + .3 * (rnd(i + 21) - .5)) / n, x = u * W + Math.sin(t * .23 + i * 2.1) * S * .28, e = mix(.68, 1.08, rnd(i + 5));
    figure(c, x, gy(x) + S * .02, S * mix(.86, 1.08, rnd(i + 31)), t * mix(7.4, 9, e - .4) + i * 1.9, NAVY, { effort: e, build: mix(.88, 1.35, rnd(i + 61)), hair: rnd(i + 71) > .55, cap: rnd(i + 81) > .6 });
  }
}

export const END = 45.5;
export const CHAPTERS = [
  { t: 0, still: 2.2, name: 'Start together' },
  { t: 4.6, still: 10.4, name: 'Run your pace' },
  { t: 18.2, still: 24.6, name: 'Teams form' },
  { t: 26, still: 30.5, name: 'Five podiums' },
  { t: 33, still: 38, name: 'Your result' },
];
const CAPS: [number, number, string, string][] = [
  [.3, 4.5, 'One start line. Every pace.', '100 runners go off together.'],
  [4.7, 8.1, 'Run your race.', 'Training run, all-out effort or struggle bus. It doesn\u2019t matter.'],
  [8.3, 11.7, 'Alpha\u2019s podium fills first.', 'First five across the line. Everyone else is still racing for theirs.'],
  [11.9, 18, 'Every finish time counts.', 'Each dot is one runner. Fastest on the left.'],
  [18.3, 21.9, 'Now the lines get drawn.', 'Bravo to Echo come from the whole field. No line to see, no way to sandbag.'],
  [22.1, 25.9, 'Five teams take shape.', 'You land with the runners who ran like you.'],
  [26.1, 32.9, 'Five teams. Five podiums.', 'First to fifth on every team. That\u2019s 25 runners on a podium.'],
];

export function draw(c: Ctx, PW: number, PH: number, t: number) {
  const land = PW > PH, k = land ? PH / 900 : PW / 900, W = PW / k, H = PH / k;
  c.save(); c.scale(k, k); c.textBaseline = 'alphabetic';
  const text = (s: string, x: number, y: number, size: number, col: string, o: TextOptions = {}) => { c.font = `${o.w || 700} ${size}px ${o.f || disp}`; c.fillStyle = col; c.textAlign = o.a || 'left'; c.fillText(s, x, y); };
  const wrap = (s: string, x: number, y: number, size: number, lh: number, max: number, col: string, o: TextOptions = {}) => { c.font = `${o.w || 700} ${size}px ${o.f || disp}`; let l = '', n = 0;
    for (const w of s.split(' ')) { if (l && c.measureText(l + ' ' + w).width > max) { text(l, x, y + n++ * lh, size, col, o); l = w; } else l = l ? l + ' ' + w : w; }
    text(l, x, y + n * lh, size, col, o); return y + n * lh; };
  c.fillStyle = '#12263f'; c.fillRect(0, 0, W, H);

  const M = land ? 90 : 50, split = ss(18.2, 19.4, t), pod = ss(26, 27.2, t), you = ss(32.9, 33.6, t), end = ss(40.6, 41.4, t);
  // Road
  const ry0 = land ? 285 : 330, ry1 = land ? 545 : 330 + (H - 330) * .37, x0 = land ? 265 : 215, x1 = W - (land ? 170 : 130);
  const roadA = 1 - ss(16.6, 17.8, t);
  if (roadA > 0) { c.globalAlpha = roadA;
    c.fillStyle = '#1d3b5c'; c.fillRect(0, ry0 - 26, W, ry1 - ry0 + 52);
    c.fillStyle = '#2b5078'; c.fillRect(0, ry0 - 30, W, 5); c.fillRect(0, ry1 + 25, W, 5);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x0, ry0 - 26, 7, ry1 - ry0 + 52);
    const q = 13; for (let y = ry0 - 26, r = 0; y < ry1 + 25; y += q, r++) for (let j = 0; j < 3; j++) { c.fillStyle = (r + j) % 2 ? '#fff' : '#0b1a2c'; c.fillRect(x1 + j * q, y, q, Math.min(q, ry1 + 26 - y)); }
    text('Start', x0 + 3, ry0 - 42, 26, '#c9d8e8', { a: 'center', w: 600 }); text('Finish', x1 + 20, ry0 - 42, 26, '#c9d8e8', { a: 'center', w: 600 });
    c.globalAlpha = 1; }

  // Dot curve geometry, small under the road then large for the split
  const pA = land ? 25 : 37, pB = land ? 43 : 33.5, gapB = land ? 30 : 25;
  const p = mix(pA, pB, split), g = gapB * ss(19.2, 20.6, t), hw = 21 * p + 4 * g, hx = (W - hw) / 2 + p / 2;
  const botA = land ? 852 : H - 62, botB = land ? 676 : H - 285, bot = mix(botA, botB, split);
  const dot = (f: Runner) => [hx + f.col * p + f.team * g, bot - f.row * p];
  const on = (i: number) => ss(19.9 + i * .75, 20.4 + i * .75, t);
  // Podium geometry
  const PS = land ? 1 : .95, pw = land ? 55 : 53, pc = TEAMS.map((_, i) => land ? [W / 2 + (i - 2) * 292, 610] : [i < 3 ? W / 2 + (i - 1) * 285 : W / 2 + (i - 3.5) * 300, i < 3 ? H * .47 : H * .85]);
  const blk = [[0, 120], [-1, 98], [1, 78], [-2, 59], [2, 42]]; // 4 2 1 3 5, left to right
  const spot = (f: Runner) => { const [cx, cy] = pc[f.team], [s, h] = blk[f.place - 1]; return [cx + s * pw, cy - h * PS]; };

  const fade = 1 - you;
  if (fade > 0 && t > 26) { c.globalAlpha = pod * fade;
    TEAMS.forEach((T, i) => { const [cx, cy] = pc[i], r = pop(26.4 + i * .18, 27.1 + i * .18, t);
      blk.forEach(([s, h], j) => { const hh = h * PS * cl(r); c.fillStyle = T.c; c.fillRect(cx + s * pw - pw / 2 + 1, cy - hh, pw - 2, hh);
        c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(cx + s * pw - pw / 2 + 1, cy - hh, pw - 2, 7);
        if (r > .8) text(String(j + 1), cx + s * pw, cy - 11, 30, '#0b1a2c', { a: 'center' }); });
      badge(i, cx, cy + (land ? 104 : 92), (land ? 200 : 180) * r); });
    c.globalAlpha = 1; }

  // Runners, then dots, then podium finishers: the same 100 people throughout
  if (fade > 0) for (const f of ORDER) {
    const me = f.i === YOU, T = TEAMS[f.team], sx = mix(me ? x0 - 34 : 28, x0 - (me ? 34 : 24), me ? 1 : f.sx), gy = mix(ry0, ry1, f.lane), go = 2.7;
    const run = cl((t - go) / (f.tf - go)), fh = mix(54, 78, f.lane) * (me ? 1.25 : 1), fly = ss(f.tf, f.tf + .75, t), [dx, dy] = dot(f);
    const winner = f.place <= PODIUM;
    if (fly < 1) { const x = mix(sx, x1 + 20, run), stand = 1 - ss(go - .1, go + .25, t), effort = mix(1.08, .62, f.col / 20);
      c.globalAlpha = 1 - ss(0, .55, fly);
      figure(c, x + fly * 26, gy, fh * (1 - .5 * fly), t * mix(9.4, 7.6, f.col / 20) + f.off, me ? ORANGE : TINT[Math.floor(rnd(f.i + 11) * 5)], { stand, effort, build: mix(.9, 1.3, rnd(f.i + 61)), hair: rnd(f.i + 71) > .55 });
      if (me && fly < .3) { c.fillStyle = ORANGE; c.beginPath(); c.roundRect(x - 34, gy - fh * 1.12 - 42, 72, 42, 8); c.fill(); text('You', x + 2, gy - fh * 1.12 - 11, 30, NAVY, { a: 'center' }); }
      c.globalAlpha = 1; }
    if (fly > 0) { let x = mix(x1 + 30, dx, fly), y = mix(gy - 30, dy, fly) - Math.sin(fly * Math.PI) * 40, a = ss(.1, .6, fly) * fade;
      const r = p * .39;
      if (pod > 0) { if (winner) { const [qx, qy] = spot(f), z = ss(26.2 + f.team * .1, 27.4 + f.team * .1, t); x = mix(x, qx, z); y = mix(y, qy - 50, z) - Math.sin(z * Math.PI) * 60; a *= 1 - ss(.75, 1, z);
          if (z > .7) { c.globalAlpha = ss(.7, 1, z) * fade; figure(c, qx, qy, 116 * PS, 0, me ? '#fff' : T.c, { stand: 1, cheer: ss(27.4, 28, t) * (1 - .05 * Math.sin(t * 7 + f.i)), build: 1.05 });
            if (me) text('You', qx + 6, qy - 138 * PS, 30, '#fff', { a: 'center' }); } }
        else a *= 1 - pod; }
      if (a > .01) { c.globalAlpha = a; c.fillStyle = me ? ORANGE : '#dce7f2'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
        const z = f.i < PODIUM ? ss(f.tf + .7, f.tf + 1.1, t) : on(f.team); if (z > 0) { c.globalAlpha = a * z; c.fillStyle = T.c; c.beginPath(); c.arc(x, y, r * (1 + .5 * Math.sin(z * Math.PI)), 0, TAU); c.fill(); }
        if (z > 0 && winner) { c.globalAlpha = a * z; text(String(f.place), x, y + p * .2, p * .56, '#0b1a2c', { a: 'center' }); }
        if (me && fly === 1) { c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = p * .16; c.beginPath(); c.arc(x, y, r * 1.12, 0, TAU); c.stroke();
          if (pod < .2) { // leader runs between the columns, so it never crosses another runner's dot
            const lx = x - p / 2, ty = bot - (f.n - 1) * p - r - p * .55; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - r * 1.2, y); c.lineTo(lx, y); c.lineTo(lx, ty); c.stroke(); text('You', lx + 4, ty - 9, 28, '#fff', { a: 'center' }); } } }
      c.globalAlpha = 1; }
  }
  // Team badge and head count under each slice of the curve
  if (split > 0 && pod < 1) { let col = 0; TEAMS.forEach((T, i) => { const cx = hx + (col + (T.cols.length - 1) / 2) * p + i * g; col += T.cols.length;
    const z = pop(20 + i * .75, 20.6 + i * .75, t); c.globalAlpha = (1 - pod) * cl(z * 2); badge(i, cx, bot + (land ? 96 : 92), (land ? 146 : 120) * z); text(String(T.n), cx, bot + (land ? 200 : 196), land ? 44 : 42, '#fff', { a: 'center' }); c.globalAlpha = 1; });
    }

  // Clock
  const ck = ss(2.4, 2.8, t) * (1 - ss(17, 17.8, t));
  if (land && ck > 0) { const m = Math.round(cl((Math.min(t, 15.5) - 2.7) / 12.8) * 163.5), s = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); c.globalAlpha = ck;
    text(s, W - M, 130, 84, '#fff', { a: 'right' }); c.globalAlpha = 1; }

  CAPS.forEach(([a, b, h, s]) => { const z = ss(a, a + .5, t) * (1 - ss(b - .35, b, t)); if (!z) return; c.globalAlpha = z; const dy = (1 - ss(a, a + .5, t)) * 24;
    const y = wrap(h, M, (land ? 122 : 108) + dy, land ? 74 : 72, 80, land ? W * .78 : W - 2 * M, '#fff'); wrap(s, M, y + (land ? 54 : 56), land ? 33 : 34, 44, W - 2 * M, '#c9d8e8', { f: body, w: 500 }); c.globalAlpha = 1; });

  if (you > 0) { const T = TEAMS[2]; c.globalAlpha = you; c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
    const bx = land ? W * .3 : W / 2, by = land ? H * .5 : H * .3, gl = c.createRadialGradient(bx, by, 0, bx, by, 620); gl.addColorStop(0, 'rgba(53,208,43,.34)'); gl.addColorStop(1, 'rgba(53,208,43,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const v = t - 34 - rnd(i) * 1.2; if (v < 0) continue; const x = rnd(i + 200) * W + Math.sin(v * 2 + i) * 26, y = -30 + v * (150 + rnd(i + 300) * 190); if (y > H) continue;
      c.save(); c.translate(x, y); c.rotate(v * 3 + i); c.fillStyle = [T.c, '#fff', ORANGE][i % 3]; c.fillRect(-9, -5, 18, 10 * Math.abs(Math.cos(v * 4 + i))); c.restore(); }
    badge(2, bx, by, (land ? 560 : 580) * pop(33.3, 34.1, t));
    const tx = land ? W * .56 : W / 2, al: TextOptions = { a: land ? 'left' : 'center' }, ty = land ? 300 : H * .55, q = (a: number, f: () => void) => { c.globalAlpha = you * ss(a, a + .5, t); f(); c.globalAlpha = you; };
    q(34, () => text('You ran 1:42:18.', tx, ty, 38, '#cfeecb', { ...al, f: body, w: 500 }));
    q(34.7, () => text('3rd', tx, ty + 200, 210, '#fff', al));
    q(35, () => text('on Team Charlie', tx, ty + 285, 70, '#fff', al));
    q(36.2, () => { wrap('29th overall. On the podium with the runners who ran like you.', tx, ty + 350, 32, 45, land ? 560 : W - 2 * M, '#cfeecb', { ...al, f: body, w: 500 }); });
    c.globalAlpha = 1; }

  if (end > 0) { c.globalAlpha = end; c.save(); sunrise(c, W, H, t, { size: land ? 128 : 124, sunX: land ? .74 : .6, ground: land ? .9 : 1.1 }); c.restore(); c.globalAlpha = end;
    if (img.navy) { const w = land ? 250 : 260; c.drawImage(img.navy, M, land ? 70 : 90, w, w * 493 / 960); }
    const y = land ? 335 : 390; text('Run your race.', M, y, land ? 104 : 112, NAVY); text('Your race, your pace.', M, y + (land ? 116 : 122), land ? 104 : 90, NAVY);
    text('peerracing.com', M, y + (land ? 186 : 200), 40, NAVY, { f: body, w: 600 }); c.globalAlpha = 1; }
  else if (t > 1 && you < 1 || you === 1) { c.globalAlpha = .8; if (!(split > 0 && !land && pod < 1)) text('Example race', W - 26, H - 20, 22, '#c9d8e8', { a: 'right', f: body, w: 500 }); c.globalAlpha = 1; }
  c.restore();
  function badge(i: number, x: number, y: number, w: number) { const m = img[TEAMS[i].name]; if (!m || w <= 0) return; const h = w * m.naturalHeight / m.naturalWidth; c.drawImage(m, x - w / 2, y - h / 2, w, h); }
}

/** Team badges and the end card logo. A missing picture is skipped, never fatal. */
export const loadImages = () =>
  Promise.all(
    [...TEAMS.map((T) => [T.name, `${T.name.toLowerCase()}.webp`]), ['navy', 'logo-navy.svg']].map(
      ([key, file]) =>
        new Promise<void>((done) => {
          const m = new Image();
          m.onload = () => { img[key] = m; done(); };
          m.onerror = () => done();
          m.src = `/home/${file}`;
        }),
    ),
  );
