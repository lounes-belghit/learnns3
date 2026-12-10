/* Isometric drawing. World units: x runs down-right, y runs down-left, z is up.
   Everything returns SVG strings so a scene is a pure function of (nodes, time, size). */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => 1 - (1 - clamp(k, 0, 1)) ** 3;

const PAL = {
  cream: ['#fff8e1', '#ecdcae', '#d6c28a'], yellow: ['#ffdb5c', '#eab31f', '#c99400'],
  sky: ['#a9d8ff', '#6db4ee', '#4a93d1'], violet: ['#d8c2ff', '#b093ee', '#8f70d4'],
  coral: ['#ff9c83', '#f06f52', '#cf5238'], mint: ['#c3f2d5', '#88d7a8', '#62b887'],
  slate: ['#70877f', '#4d645d', '#394d47'], white: ['#ffffff', '#e3e9e6', '#c8d2ce']
};
const INK = '#10231f';

class Iso {
  /* box: world bounds [x0,y0,x1,y1,zTop]; pad: pixels kept free for labels */
  constructor(W, H, box, pad) {
    const [x0, y0, x1, y1, zt] = box;
    const w = ((x1 - x0) + (y1 - y0)) * 0.866, h = ((x1 - x0) + (y1 - y0)) * 0.5 + zt;
    this.U = clamp(Math.min((W - pad.l - pad.r) / w, (H - pad.t - pad.b) / h), 10, 92);
    this.W = W; this.H = H;
    this.ox = pad.l + ((W - pad.l - pad.r) - w * this.U) / 2 - (x0 - y1) * 0.866 * this.U;
    this.oy = pad.t + ((H - pad.t - pad.b) - h * this.U) / 2 - ((x0 + y0) * 0.5 - zt) * this.U;
    this.small = W < 560;
  }
  p(x, y, z = 0) { return [this.ox + (x - y) * 0.866 * this.U, this.oy + (x + y) * 0.5 * this.U - z * this.U]; }
  s(x, y, z) { const a = this.p(x, y, z); return a[0].toFixed(1) + ' ' + a[1].toFixed(1); }
  /* screen point to ground coordinates */
  inv(sx, sy) { const a = (sx - this.ox) / (0.866 * this.U), b = (sy - this.oy) / (0.5 * this.U); return [(a + b) / 2, (b - a) / 2]; }
  poly(pts, fill, extra = '') { return `<path d="M${pts.map(q => this.s(...q)).join('L')}Z" fill="${fill}" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round" ${extra}/>`; }
  line(pts, stroke, w, extra = '') { return `<path d="M${pts.map(q => this.s(...q)).join('L')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`; }
  /* a box centred on x,y standing on z */
  prism(x, y, z, w, d, h, c) {
    const [t, l, r] = PAL[c] || PAL.cream, a = x - w / 2, b = x + w / 2, e = y - d / 2, f = y + d / 2, k = z + h;
    return this.poly([[a, f, z], [b, f, z], [b, f, k], [a, f, k]], l) + this.poly([[b, e, z], [b, f, z], [b, f, k], [b, e, k]], r) + this.poly([[a, e, k], [b, e, k], [b, f, k], [a, f, k]], t);
  }
  shadow(x, y, w, d) { return `<path d="M${[[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]].map(q => this.s(q[0] + .16, q[1] + .16, 0)).join('L')}Z" fill="#000" opacity=".2"/>`; }
  ellipse(x, y, z, r, attr) { const c = this.p(x, y, z); return `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="${(r * 1.2247 * this.U).toFixed(1)}" ry="${(r * .7071 * this.U).toFixed(1)}" ${attr}/>`; }
  drum(x, y, z, r, h, c) {
    const [t, l, rr] = PAL[c], a = this.p(x, y, z), b = this.p(x, y, z + h), rx = r * 1.2247 * this.U, ry = r * .7071 * this.U;
    return `<path d="M${a[0] - rx} ${b[1]}V${a[1]}A${rx} ${ry} 0 0 0 ${a[0] + rx} ${a[1]}V${b[1]}Z" fill="${l}" stroke="${INK}" stroke-width="1.600"/><path d="M${a[0]} ${b[1]}V${a[1] + ry}A${rx} ${ry} 0 0 0 ${a[0] + rx} ${a[1]}V${b[1]}Z" fill="${rr}"/><path d="M${a[0] - rx} ${b[1]}V${a[1]}A${rx} ${ry} 0 0 0 ${a[0] + rx} ${a[1]}V${b[1]}" fill="none" stroke="${INK}" stroke-width="1.600"/><ellipse cx="${b[0]}" cy="${b[1]}" rx="${rx}" ry="${ry}" fill="${t}" stroke="${INK}" stroke-width="1.600"/>`;
  }
  /* a label pill in screen space; anchor: m, s (text starts at the point) or e */
  pill(sx, sy, text, o = {}) {
    const fs = o.fs || (this.small ? 12 : 14), w = String(text).length * fs * (o.mono ? .62 : .54) + fs * 1.3, h = fs * 1.72;
    let x = o.a === 's' ? sx : o.a === 'e' ? sx - w : sx - w / 2;
    x = clamp(x, 4, Math.max(4, this.W - w - 4));
    return `<g class="pill"><rect x="${x.toFixed(1)}" y="${(sy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(h / 2).toFixed(1)}" fill="${o.fill || '#fff'}" stroke="${INK}" stroke-width="1.400"/><text x="${(x + w / 2).toFixed(1)}" y="${(sy + fs * .35).toFixed(1)}" text-anchor="middle" font-size="${fs}" fill="${o.ink || INK}" ${o.mono ? 'class="mono"' : ''}>${esc(text)}</text></g>`;
  }
  /* the cutting mat the devices stand on */
  mat() {
    const c = this.inv(this.W / 2, this.H / 2), n = Math.ceil((this.W * .6 + this.H) / this.U) + 1, cx = Math.round(c[0]), cy = Math.round(c[1]);
    let a = '', b = '';
    for (let i = -n; i <= n; i++) {
      const s = `M${this.s(cx + i, cy - n)}L${this.s(cx + i, cy + n)}M${this.s(cx - n, cy + i)}L${this.s(cx + n, cy + i)}`;
      if (i % 5 === 0) b += s; else a += s;
    }
    return `<path d="${a}" class="g1"/><path d="${b}" class="g2"/>`;
  }
}

/* Devices. Each is drawn at (x,y) from a few prisms; top gives the height labels sit at. */
const KIND = {
  pc: { r: .95, top: 1.5, d: (i, n) => i.shadow(n.x, n.y, 1.6, 1.6) + i.prism(n.x, n.y, 0, 1.6, 1.6, .16, 'white') + i.prism(n.x - .38, n.y, .16, .14, 1.2, .95, n.c || 'sky') + i.poly([[n.x - .31, n.y - .48, .28], [n.x - .31, n.y + .48, .28], [n.x - .31, n.y + .48, .98], [n.x - .31, n.y - .48, .98]], '#fffdf2') + i.line([[n.x - .3, n.y + .34, .8], [n.x - .3, n.y - .1, .8]], '#136350', 2.4) + i.line([[n.x - .3, n.y + .34, .58], [n.x - .3, n.y - .3, .58]], '#e0a800', 2.4) + i.prism(n.x + .22, n.y, .16, .62, 1.1, .07, 'cream') },
  server: { r: .95, top: 2, d: (i, n) => { let s = i.shadow(n.x, n.y, 1.3, 1.3) + i.prism(n.x, n.y, 0, 1.2, 1.2, 1.75, n.c || 'violet'); for (const z of [.35, .75, 1.15]) s += i.poly([[n.x - .44, n.y + .6, z], [n.x + .44, n.y + .6, z], [n.x + .44, n.y + .6, z + .24], [n.x - .44, n.y + .6, z + .24]], '#fffdf2') + i.line([[n.x - .3, n.y + .6, z + .12], [n.x + .05, n.y + .6, z + .12]], INK, 1.8); return s; } },
  router: { r: .95, top: 1.05, d: (i, n) => { const z = .56, a = .42; let s = i.ellipse(n.x + .12, n.y + .12, 0, .8, 'fill="#000" opacity=".2"') + i.drum(n.x, n.y, 0, .76, .55, n.c || 'yellow'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ex = n.x + dx * a, ey = n.y + dy * a; s += i.line([[n.x + dx * .12, n.y + dy * .12, z], [ex, ey, z]], INK, 2) + i.line([[ex - dx * .14 + dy * .12, ey - dy * .14 + dx * .12, z], [ex, ey, z], [ex - dx * .14 - dy * .12, ey - dy * .14 - dx * .12, z]], INK, 2); } return s; } },
  ap: { r: .8, top: 1.75, d: (i, n) => i.shadow(n.x, n.y, 1.3, 1.3) + i.prism(n.x, n.y, 0, 1.2, 1.2, .4, n.c || 'mint') + i.line([[n.x - .4, n.y + .3, .4], [n.x - .4, n.y + .3, 1.45]], INK, 5) + i.line([[n.x + .4, n.y - .3, .4], [n.x + .4, n.y - .3, 1.45]], INK, 5) + i.ellipse(n.x, n.y, .41, .16, `fill="#fffdf2" stroke="${INK}" stroke-width="1.600"`) },
  box: { r: .95, top: 1.3, d: (i, n) => i.shadow(n.x, n.y, 1.5, 1.5) + i.prism(n.x, n.y, 0, 1.45, 1.45, .95, n.c || 'sky') + i.prism(n.x, n.y, .95, .7, .7, .1, 'white') },
  slab: { r: 1.6, top: .3, d: (i, n) => i.shadow(n.x, n.y, 2.7, 2.7) + i.prism(n.x, n.y, 0, 2.6, 2.6, .22, 'white') },
  plate: { r: .6, top: .4, d: (i, n) => i.prism(n.x, n.y, n.z, n.w || 1.8, n.d || 1.8, n.h || .4, n.c) },
  clock: { r: .9, top: 1.9, d: (i, n) => { let s = i.shadow(n.x, n.y, 1.7, 1.9) + i.prism(n.x, n.y, 0, 1.6, 1.8, 1.45, 'cream') + i.poly([[n.x + .8, n.y - .7, .25], [n.x + .8, n.y + .7, .25], [n.x + .8, n.y + .7, 1.2], [n.x + .8, n.y - .7, 1.2]], '#12332b'); return s; } },
  tray: { r: .6, top: .7, d: (i, n) => { const L = n.slots * .5 + .2; let s = i.shadow(n.x, n.y, L, 1.1) + i.prism(n.x, n.y, 0, L, 1.1, .16, 'slate'); for (let k = 0; k < n.slots; k++) { const x = n.x + L / 2 - .35 - k * .5; s += i.poly([[x - .2, n.y - .42, .165], [x + .2, n.y - .42, .165], [x + .2, n.y + .42, .165], [x - .2, n.y + .42, .165]], '#2c3f39'); } return s; } }
};
/* where the k-th waiting packet sits in a tray (k = 0 is next to leave) */
const traySlot = (n, k) => [n.x + (n.slots * .5 + .2) / 2 - .35 - k * .5, n.y, .17];

function drawNode(i, n) {
  return KIND[n.k].d(i, n);
}
function nodeLabel(i, n) {
  const k = KIND[n.k], z = (n.z || 0);
  let s = '';
  if (n.label) {
    const side = n.side || 't', c = side === 'b' ? i.p(n.x + .9, n.y + .9, 0) : side === 't' ? i.p(n.x, n.y, z + (n.top || k.top)) : i.p(n.x + (side === 'r' ? .95 : -.95), n.y + (side === 'r' ? -.95 : .95), z + (n.h || .4) / 2);
    if (side === 'b') c[1] += 12; else if (side === 't') c[1] -= 14;
    s += i.pill(c[0] + (side === 'r' ? 8 : side === 'l' ? -8 : 0), c[1], n.label, { a: side === 'r' ? 's' : side === 'l' ? 'e' : 'm' });
  }
  return s;
}
/* trim a link so it starts and ends at the edge of its devices */
function ends(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ra = Math.min(a.r ?? KIND[a.k].r, L * .4), rb = Math.min(b.r ?? KIND[b.k].r, L * .4);
  return [[a.x + dx / L * ra, a.y + dy / L * ra], [b.x - dx / L * rb, b.y - dy / L * rb]];
}
function drawLink(i, l, N) {
  const [a, b] = ends(N[l.a], N[l.b]);
  return i.line([[...a, .02], [...b, .02]], INK, 9) + i.line([[...a, .02], [...b, .02]], l.c || '#fff8e1', 5.5, l.dash ? 'stroke-dasharray="2 9"' : '');
}
function linkLabel(i, l, N) {
  const [a, b] = ends(N[l.a], N[l.b]), m = i.p((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  return (l.label ? i.pill(m[0] + (l.dx ?? 0), m[1] + (l.dy ?? 24), l.label, { fs: i.small ? 11 : 13 }) : '');
}
/* A packet. With tx it is drawn as bits occupying the wire from tail to head. */
const PCOL = { data: ['yellow', '#ffd23f'], ack: ['mint', '#88d7a8'], ctl: ['sky', '#6db4ee'], bad: ['coral', '#f06f52'] };
function drawPacket(i, p, t, N) {
  const tx = p.tx || 0, end = p.t + p.prop + tx;
  if (t < p.t || t > end + (p.lost ? p.prop * .25 : 0)) return '';
  const [pc, col] = PCOL[p.c || 'data'];
  let pts = p.path;
  if (!pts) { const e = ends(N[p.a], N[p.b]); pts = e.map(q => [...q, .05]); }
  const seg = pts.slice(1).map((q, j) => Math.hypot(q[0] - pts[j][0], q[1] - pts[j][1], q[2] - pts[j][2])), L = seg.reduce((a, b) => a + b, 0);
  const at = k => { let d = clamp(k, 0, 1) * L, j = 0; while (j < seg.length - 1 && d > seg[j]) d -= seg[j++]; const f = seg[j] ? d / seg[j] : 0; return [0, 1, 2].map(m => lerp(pts[j][m], pts[j + 1][m], f)); };
  const head = clamp((t - p.t) / p.prop, 0, 1), tail = clamp((t - p.t - tx) / p.prop, 0, 1), stopAt = p.lost ? .55 : 1;
  const h = Math.min(head, stopAt), q = at(h), s = i.p(...q), dead = p.lost && head >= stopAt;
  let out = '';
  if (tx && h > tail) { const a = at(tail); out += i.line([[...a], [...q]], INK, 15) + i.line([[...a], [...q]], col, 11) + i.line([[...a], [...q]], 'rgba(16,35,31,.35)', 11, 'stroke-dasharray="1 7" style="stroke-linecap:butt"'); }
  if (dead) { const r = 13; return out + `<path d="M${s[0] - r} ${s[1] - r}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${s[0] - r} ${s[1] - r}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}" stroke="#ff7a5c" stroke-width="5" stroke-linecap="round"/>` + i.pill(s[0], s[1] - 32, 'lost', { fill: '#ffd9cf' }); }
  if (head < 1 || !tx) out += i.prism(q[0], q[1], q[2] + .06, .42, .42, .34, pc);
  if (p.label) out += i.pill(s[0], s[1] - .62 * i.U - 12, p.label, { fs: i.small ? 11 : 13, fill: '#fffbe6' });
  return out;
}
/* A radio frame: rings spreading to the range of the sender */
function drawWave(i, w, t, N) {
  if (t < w.t || t > w.t + w.d) return '';
  const n = N[w.at], col = w.c === 'ctl' ? '#a9d8ff' : w.c === 'ack' ? '#c3f2d5' : w.c === 'bad' ? '#ff9c83' : '#ffd23f', k = (t - w.t) / w.d * Math.max(1, w.rings || 3);
  let s = i.ellipse(n.x, n.y, .02, w.r, `fill="${col}" opacity=".16"`) + i.ellipse(n.x, n.y, .02, w.r, `fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="6 7"`);
  for (let j = 0; j < 3; j++) { const f = (k + j / 3) % 1; s += i.ellipse(n.x, n.y, .02, Math.max(.2, f * w.r), `fill="none" stroke="${col}" stroke-width="3.500" opacity="${(1 - f * .75).toFixed(2)}"`); }
  return s + (w.label ? (() => { const c = i.p(n.x, n.y, KIND[n.k].top); return i.pill(c[0], c[1] - 42, w.label, { fill: col }); })() : '');
}
