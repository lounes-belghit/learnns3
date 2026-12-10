/* Small event-driven models behind the animations. No DOM here, so they can be tested in Node. */
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const expo = (r, mean) => -Math.log(1 - r()) * mean;

/* Event list for lesson 1. handlers[name] = [[delay, name], ...]. Returns one state per step of the loop. */
function runEvents(initial, handlers, stop = Infinity) {
  let id = 0, q = initial.map(([t, name]) => ({ id: id++, t, name })), clock = 0;
  const sort = () => q.sort((a, b) => a.t - b.t || a.id - b.id), states = [];
  sort(); states.push({ clock, q: [...q], fire: null });
  while (q.length && q[0].t < stop) {
    const e = q.shift(); clock = e.t;
    for (const [d, name] of handlers[e.name] || []) q.push({ id: id++, t: clock + d, name, by: e.id });
    sort(); states.push({ clock, q: [...q], fire: e });
  }
  return { states, left: q, end: Number.isFinite(stop) ? stop : clock };
}

/* One FIFO queue with a fixed service time. cap counts waiting packets, not the one being sent. */
function queueSim({ n = 60, load = .9, service = 1.6, cap = 10, seed = 1, until = Infinity, burst = null }) {
  const r = rng(seed), pk = []; let t = 0, free = 0; const starts = [];
  for (let k = 0; k < n; k++) {
    t = burst ? burst[k] : t + expo(r, service / load);
    if (t === undefined || t > until) break;
    while (starts.length && starts[0] <= t) starts.shift();
    if (free > t && starts.length >= cap) { pk.push({ id: k, t, drop: true, q: starts.length }); continue; }
    const s = Math.max(t, free); free = s + service; if (s > t) starts.push(s);
    pk.push({ id: k, t, s, e: free, drop: false });
  }
  const ok = pk.filter(p => !p.drop);
  return { pk, loss: pk.length ? 1 - ok.length / pk.length : 0, delay: ok.reduce((a, p) => a + p.e - p.t, 0) / (ok.length || 1), busy: ok.length * service / (free || 1) };
}

/* Stop-and-wait with a retransmission timer, as in the tictoc tutorial. */
function stopAndWait({ loss, timeout, delay = .4, until = 12, seed = 3 }) {
  const r = rng(seed), q = [], pk = [], ev = []; let seq = 1, timer = null, n = 0, sent = 0, late = 0; const got = new Set();
  const add = (t, f) => { const e = { t, f, n: n++ }; q.push(e); return e; };
  const send = t => { const s = seq, bad = r() < loss; sent++; pk.push({ a: 'tic', b: 'toc', t, prop: delay, label: 'msg ' + s, lost: bad }); if (!bad) add(t + delay, u => { if (got.has(s)) late++; got.add(s); ev.push([u, `toc receives msg ${s}, sends ack`]); pk.push({ a: 'toc', b: 'tic', t: u, prop: delay, label: 'ack', c: 'ack' }); add(u + delay, ack); }); timer = add(t + timeout, u => { ev.push([u, `timeout: tic resends msg ${seq}`]); send(u); }); };
  const ack = t => { timer.off = true; ev.push([t, 'tic gets an ack, cancels the timer']); seq++; send(t); };
  ev.push([0, 'tic sends msg 1']); send(0);
  while (q.length) { q.sort((a, b) => a.t - b.t || a.n - b.n); const e = q.shift(); if (e.t > until) break; if (!e.off) e.f(e.t); }
  return { pk, ev, sent, good: got.size, late };
}

/* Two saturated senders that cannot hear each other, one receiver between them. Times in microseconds.
   Simplified 802.11a-like timing: 6 Mbps, 9 us slots, no capture, no EIFS. */
function hiddenSim({ bytes, rts, until, seed = 5 }) {
  const r = rng(seed), air = b => 20 + Math.ceil((b * 8 + 22) / 24) * 4, SIFS = 16, DIFS = 34, SLOT = 9, DATA = air(bytes + 64), RTS = air(20), CTS = air(14), ACK = air(14);
  const st = ['A', 'C'].map(id => ({ id, cw: 15, next: 0 })), log = []; let ok = 0, bad = 0;
  const draw = s => DIFS + Math.floor(r() * (s.cw + 1)) * SLOT;
  st.forEach(s => s.next = draw(s));
  const first = rts ? RTS : DATA;
  for (let guard = 0; guard < 2e5; guard++) {
    const [x, y] = st[0].next <= st[1].next ? st : [st[1], st[0]], t = x.next;
    if (t > until) break;
    if (y.next < t + first) {
      /* overlap at the receiver: both frames are lost */
      for (const s of [x, y]) { log.push({ at: s.id, t: s.next, d: first, what: rts ? 'RTS' : 'data', bad: true }); bad++; s.cw = Math.min(1023, s.cw * 2 + 1); s.next = s.next + first + SIFS + ACK + draw(s); }
    } else {
      let e = t;
      if (rts) { log.push({ at: x.id, t, d: RTS, what: 'RTS' }); e = t + RTS + SIFS; log.push({ at: 'B', t: e, d: CTS, what: 'CTS' }); e += CTS + SIFS; }
      log.push({ at: x.id, t: e, d: DATA, what: 'data' }); e += DATA + SIFS; log.push({ at: 'B', t: e, d: ACK, what: 'ACK' }); e += ACK; ok++;
      x.cw = 15; x.next = e + draw(x);
      /* the other station hears only B: it waits for a CTS or an ACK it overhears */
      if (y.next < e) y.next = e + draw(y);
    }
  }
  return { log, ok, bad, mbps: ok * bytes * 8 / until };
}

const T95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093];
function interval(v) { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n; if (n < 2) return { m, h: Infinity }; const s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); return { m, h: T95[n - 1] * s / Math.sqrt(n) }; }
/* mean time in an M/D/1 system, the exact answer the runs should surround */
const md1 = (load, service) => service + load * service / (2 * (1 - load));

/* shortest path by hops, then first-come */
function route(nodes, links, a, b) {
  const prev = { [a]: null }, q = [a];
  while (q.length) { const u = q.shift(); if (u === b) break; for (const l of links) { const v = l.a === u ? l.b : l.b === u ? l.a : null; if (v && !(v in prev)) { const n = nodes.find(m => m.id === v); if (n.k === 'router' || v === b) { prev[v] = [u, l]; q.push(v); } } } }
  if (!(b in prev)) return null;
  const out = []; for (let v = b; prev[v]; v = prev[v][0]) out.unshift({ from: prev[v][0], to: v, link: prev[v][1] });
  return out;
}
if (typeof module !== 'undefined') module.exports = { rng, runEvents, queueSim, stopAndWait, hiddenSim, interval, md1, route };
