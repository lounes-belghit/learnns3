/* The lesson page: scene, time ruler, step rail, explanation, code. */
const store = { get(k, d) { try { const v = localStorage.getItem('simbench.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('simbench.' + k, JSON.stringify(v)); } catch { } } };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICON = { play: '<path d="M6 4l10 6-10 6z" fill="currentColor"/>', pause: '<path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z" fill="currentColor"/>', replay: '<path d="M4 10a6 6 0 106-6H5m3-3L5 4l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>', check: '<path d="M4 10.500l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>' };
const icon = n => `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">${ICON[n]}</svg>`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const dots = s => esc(s).replace(/([.:])(?=\w)/g, '$1<wbr>');
function highlight(src) {
  return src.replace(/\n+$/, '').split('\n').map(l => {
    const on = l.startsWith('»'); if (on) l = l.slice(1);
    const re = /((?<!:)\/\/.*$|(?:^|\s)#(?!include).*$)|("(?:[^"\\]|\\.)*")|\b(class|public|protected|private|void|int|bool|double|auto|const|return|if|else|while|for|new|delete|override|true|false|using|namespace|simple|module|network|gates|submodules|connections|parameters|input|output|inout|import|from|print)\b|\b(\d+(?:\.\d+)?)(?=\b|[a-zA-Z])/g;
    let o = '', k = 0, m;
    while ((m = re.exec(l))) { o += dots(l.slice(k, m.index)) + `<i class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n'}">${esc(m[0])}</i>`; k = m.index + m[0].length; }
    return `<span class="ln${on ? ' on' : ''}">${o + dots(l.slice(k)) || ' '}</span>`;
  }).join('');
}
const codeBlock = (file, src) => `<div class="code"><div class="codebar"><span>${esc(file)}</span><button type="button" data-copy>Copy</button></div><pre tabindex="0" aria-label="${esc(file)}"><code>${highlight(src)}</code></pre></div>`;
document.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const t = $$('.ln', b.closest('.code')).map(l => l.textContent === ' ' ? '' : l.textContent).join('\n'); try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Press Ctrl+C'; getSelection().selectAllChildren($('code', b.closest('.code'))); } setTimeout(() => b.textContent = 'Copy', 1600); });

/* Playback shared by lessons and the sandbox. tl = timeline, getScene = () => ({nodes, links, box}) */
class Stage {
  constructor(root, { onInspect } = {}) {
    this.root = root; this.p = 0; this.playing = false; this.speed = store.get('speed', 1);
    root.innerHTML = `<div class="chips" aria-live="off"></div><svg class="scene" role="group" aria-label="Animated scene"><g class="mat"></g><g class="under"></g><g class="solid"></g><g class="over"></g></svg><div class="pop" hidden></div>
      <div class="deck"><button type="button" class="play" aria-label="Play"></button><div class="now"><b class="mono"></b><span></span></div><button type="button" class="speed" aria-label="Playback speed"></button>
      <div class="ruler" role="slider" tabindex="0" aria-label="Simulated time"><svg></svg></div></div>`;
    this.svg = $('.scene', root); this.pop = $('.pop', root); this.ruler = $('.ruler', root); this.rs = $('svg', this.ruler);
    $('.play', root).onclick = () => this.toggle();
    $('.speed', root).onclick = () => { const s = [.25, .5, 1, 2]; this.speed = s[(s.indexOf(this.speed) + 1) % s.length]; store.set('speed', this.speed); this.chrome(); };
    const seek = e => { const r = this.ruler.getBoundingClientRect(); this.pause(); this.p = this.toPlay(lerp(this.tl.t0, this.tl.t1, clamp((e.clientX - r.left - 14) / (r.width - 28), 0, 1))); this.frame(); };
    this.ruler.onpointerdown = e => { this.ruler.setPointerCapture(e.pointerId); seek(e); this.ruler.onpointermove = seek; };
    this.ruler.onpointerup = this.ruler.onpointercancel = () => this.ruler.onpointermove = null;
    this.ruler.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); this.pause(); this.p = clamp(this.p + d * (this.tl.jump ? 1 / this.tl.jump.length : .02), 0, 1); this.frame(); };
    this.svg.addEventListener('click', e => { const g = e.target.closest('[data-node]'); this.inspect(g && g.dataset.node); });
    this.svg.addEventListener('keydown', e => { const g = e.target.closest('[data-node]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); this.inspect(g.dataset.node); } });
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(this.svg);
    this.tick = this.tick.bind(this);
  }
  destroy() { this.playing = false; this.ro.disconnect(); }
  set(scene, tl, { play = true, keep = false } = {}) {
    this.scene = scene; this.tl = { dur: 6, pk: [], waves: [], ev: [], hot: [], ...tl }; this.inspect(null);
    if (!keep) this.p = 0;
    this.layout();
    if (calm.matches && !keep) { this.p = this.tl.jump ? 1 : .5; this.playing = false; this.frame(); this.chrome(); } else if (play) this.play(); else { this.frame(); this.chrome(); }
  }
  layout() {
    if (!this.scene) return; const W = this.svg.clientWidth, H = this.svg.clientHeight; if (!W || !H) return;
    const sm = W < 560; this.iso = new Iso(W, H, this.scene.box, sm ? { l: 18, r: 18, t: 78, b: 30 } : { l: 40, r: 40, t: 92, b: 42 });
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const N = this.scene.nodes, i = this.iso;
    $('.mat', this.svg).innerHTML = i.mat();
    $('.solid', this.svg).innerHTML = this.scene.links.map(l => drawLink(i, l, N)).join('') + Object.entries(N).sort((a, b) => (a[1].x + a[1].y + (a[1].z || 0)) - (b[1].x + b[1].y + (b[1].z || 0))).map(([id, n]) => `<g data-node="${esc(id)}" ${n.info ? `tabindex="0" role="button" aria-label="About ${esc(n.label || id)}"` : ''}>${drawNode(i, n)}</g>`).join('') + this.scene.links.map(l => linkLabel(i, l, N)).join('') + Object.entries(N).map(([id, n]) => `<g data-node="${esc(id)}">${nodeLabel(i, n)}</g>`).join('');
    this.drawRuler(); this.frame();
  }
  drawRuler() {
    const W = this.ruler.clientWidth, { t0, t1, ev, quiet } = this.tl, X = t => 14 + (t - t0) / (t1 - t0) * (W - 28), span = t1 - t0, raw = span / Math.max(3, W / 90), m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(k => k * m).find(k => k >= raw);
    let s = `<rect x="1" y="1" width="${W - 2}" height="42" rx="6" fill="#ffd23f" stroke="${INK}" stroke-width="1.600"/>`;
    if (!quiet) for (let k = 0, t = Math.ceil(t0 / (st / 5)) * st / 5; t <= t1 + 1e-9; k++, t += st / 5) { const big = Math.abs(t / st - Math.round(t / st)) < 1e-6; s += `<path d="M${X(t).toFixed(1)} 2v${big ? 14 : 7}" stroke="${INK}" stroke-width="${big ? 1.6 : 1}"/>`; if (big) s += `<text x="${clamp(X(t), 14, W - 22).toFixed(1)}" y="30" text-anchor="middle" font-size="13" class="mono" fill="${INK}">${+t.toFixed(6)}</text>`; }
    s += ev.slice(0, 160).map(e => `<circle cx="${X(e[0]).toFixed(1)}" cy="37" r="3.600" fill="#d9472b" stroke="${INK}" stroke-width="1"/>`).join('');
    this.rs.setAttribute('viewBox', `0 0 ${W} 44`); this.rs.innerHTML = s + `<g class="head"><path d="M0 0v44" stroke="${INK}" stroke-width="2.600"/><path d="M-7 0h14l-7 9z" fill="${INK}"/></g>`; this.X = X;
  }
  /* playback position 0..1 <-> simulated time */
  toSim(p) { const { jump, t0, t1 } = this.tl; if (!jump) return { t: lerp(t0, t1, p), k: 0, f: 1 }; const x = p * jump.length, k = Math.min(jump.length - 1, Math.floor(x)), f = p >= 1 ? 1 : x - k; return { t: lerp(k ? jump[k - 1] : jump[0], jump[k], ease(f / .25)), k, f: p >= 1 ? .79 : f }; }
  toPlay(t) { const { jump, t0, t1 } = this.tl; if (!jump) return (t - t0) / (t1 - t0); let b = 0; jump.forEach((v, k) => { if (Math.abs(v - t) <= Math.abs(jump[b] - t)) b = k; }); return (b + .7) / jump.length; }
  frame() {
    if (!this.iso) return; const tl = this.tl, c = this.toSim(this.p), t = c.t, i = this.iso, N = this.scene.nodes;
    $('.under', this.svg).innerHTML = tl.waves.map(w => drawWave(i, w, t, N)).join('') + tl.hot.filter(h => t >= h[1] && t <= h[2]).map(h => i.ellipse(N[h[0]].x, N[h[0]].y, 0, 1.25, 'fill="#ffd23f" opacity=".55"')).join('');
    $('.over', this.svg).innerHTML = tl.pk.map(p => drawPacket(i, p, t, N)).join('') + (tl.draw ? tl.draw(i, t, N, c) : '');
    $('.chips', this.root).innerHTML = (tl.metrics ? tl.metrics(t, c) : []).map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
    $('.head', this.rs)?.setAttribute('transform', `translate(${this.X(clamp(t, tl.t0, tl.t1)).toFixed(1)})`);
    let last = ''; for (const e of [...tl.ev].sort((a, b) => a[0] - b[0])) if (e[0] <= t + 1e-9) last = e[1];
    const d = tl.t1 - tl.t0 > 500 ? 0 : tl.unit === 'run' ? 0 : tl.t1 > 50 ? 1 : 3, clock = tl.quiet ? '' : tl.unit === 'run' ? 'run ' + Math.round(t) : num(t, d) + ' ' + tl.unit;
    $('.now b', this.root).textContent = clock; $('.now span', this.root).textContent = last;
    this.ruler.setAttribute('aria-valuemin', tl.t0); this.ruler.setAttribute('aria-valuemax', tl.t1); this.ruler.setAttribute('aria-valuenow', +t.toFixed(3)); this.ruler.setAttribute('aria-valuetext', clock + ' ' + last);
  }
  chrome() { const b = $('.play', this.root), end = this.p >= 1; b.innerHTML = icon(this.playing ? 'pause' : end ? 'replay' : 'play'); b.setAttribute('aria-label', this.playing ? 'Pause' : end ? 'Replay' : 'Play'); $('.speed', this.root).textContent = this.speed + '×'; }
  play() { if (this.p >= 1) this.p = 0; const was = this.playing; this.playing = true; this.last = performance.now(); this.chrome(); if (!was) requestAnimationFrame(this.tick); }
  pause() { this.playing = false; this.chrome(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  replay() { this.p = 0; this.play(); }
  tick(now) { if (!this.playing || !this.root.isConnected) return; this.p = Math.min(1, this.p + Math.max(0, now - this.last) / 1000 / this.tl.dur * this.speed); this.last = now; if (this.p >= 1) this.playing = false; this.frame(); if (this.playing) requestAnimationFrame(this.tick); else this.chrome(); }
  inspect(id) {
    const n = id && this.scene.nodes[id]; if (!n || !n.info) { this.pop.hidden = true; return; }
    const c = this.iso.p(n.x, n.y, (n.z || 0) + .6), W = this.svg.clientWidth, o = lang() === 'o';
    this.pop.innerHTML = `<b>${esc(n.label || id)} in ${o ? 'OMNeT++' : 'ns-3'}</b><p>${esc(n.info[o ? 1 : 0])}</p>`; this.pop.hidden = false;
    const w = this.pop.offsetWidth; this.pop.style.left = clamp(c[0] + 24, 8, W - w - 8) + 'px'; this.pop.style.top = clamp(c[1] - 30, 8, this.svg.clientHeight - this.pop.offsetHeight - 8) + 'px';
  }
}

const lang = () => store.get('lang', 'n');
const doneSet = () => new Set(store.get('done', []));
let stage = null, page = null;

function knobHtml(k, v) {
  if (k.opts && k.opts.length === 2) return `<div class="knob"><span>${k.label}</span><div class="seg small" role="group" aria-label="${k.label}">${k.opts.map(o => `<button type="button" data-knob="${k.id}" data-v="${o}" aria-pressed="${o === v}">${esc(k.fmt(o))}</button>`).join('')}</div></div>`;
  const range = k.opts ? `min="0" max="${k.opts.length - 1}" step="1" value="${k.opts.indexOf(v)}"` : `min="${k.min}" max="${k.max}" step="${k.step}" value="${v}"`;
  return `<label class="knob" for="k-${k.id}"><span>${k.label}</span><output>${esc(k.fmt(v))}</output><input id="k-${k.id}" type="range" data-knob="${k.id}" ${range} aria-valuetext="${esc(k.fmt(v))}"></label>`;
}

function learnView(root, lessonId, stepNo) {
  const L = LESSONS.find(l => l.id === lessonId) || LESSONS.find(l => !doneSet().has(l.id)) || LESSONS[0], n = clamp((+stepNo || 1) - 1, 0, L.steps.length - 1), S = L.steps[n], done = doneSet();
  if (page !== L.id) {
    page = L.id; stage?.destroy();
    const chapters = [...new Set(LESSONS.map(l => l.ch))];
    root.innerHTML = `<div class="learn"><aside class="rail"><details id="course"><summary><span>Course</span><b class="count"></b></summary><div class="toc">${chapters.map(c => `<h2>${c}</h2><ul>${LESSONS.filter(l => l.ch === c).map(l => `<li><a href="#/learn/${l.id}/1" data-l="${l.id}" ${l === L ? 'aria-current="page"' : ''}><i></i><span>${l.title}</span></a></li>`).join('')}</ul>`).join('')}<p class="also">Prefer plain reading? The earlier text guide is <a href="classic.html">still here</a>.</p></div></details></aside>
      <section class="lesson"><div class="head"><div><h1>${L.title}</h1><p>${L.sub}</p></div><span class="mins">${L.min} min, ${L.steps.length} steps</span></div><div class="stage"></div><ol class="steps"></ol></section>
      <section class="panel" aria-label="Explanation"><div class="say"></div><div class="move"><button type="button" class="btn" id="back">Back</button><button type="button" class="btn go" id="next"></button></div><div class="goals"><h2>In this lesson</h2><ul>${L.learn.map(x => `<li>${x}</li>`).join('')}</ul></div></section></div>`;
    const d = $('#course'), wide = matchMedia('(min-width: 1100px)'); d.open = wide.matches; wide.onchange = () => d.open = wide.matches;
    stage = new Stage($('.stage', root));
  }
  $$('.toc a', root).forEach(a => a.classList.toggle('done', done.has(a.dataset.l)));
  $('.count', root).textContent = `${done.size} of ${LESSONS.length} done`;
  $('.steps', root).innerHTML = L.steps.map((s, k) => `<li class="${k < n ? 'past' : ''}"><a href="#/learn/${L.id}/${k + 1}" ${k === n ? 'aria-current="step"' : ''}><i>${k < n ? icon('check') : k + 1}</i><span>${s.n}</span></a></li>`).join('');
  $('.steps [aria-current]', root).scrollIntoView({ block: 'nearest', inline: 'center' });

  const par = Object.fromEntries((S.knobs || []).map(k => [k.id, k.val])), scene = () => { const own = S.nodes ? S.nodes(par) : {}, replace = L.id === 'anatomy' || L.id === 'wifi' && S.nodes; return { nodes: replace ? own : { ...L.nodes, ...own }, links: typeof S.links === 'function' ? S.links(par) : S.links || L.links || [], box: S.box ? S.box(par) : L.box }; };
  const say = $('.say', root);
  const codeHtml = () => { if (!S.code) return ''; const [f, src] = S.code[lang()]; return codeBlock(f, typeof src === 'function' ? src(par) : src); };
  const noteHtml = () => { const t = S[lang() + '_']; return t ? `<p class="note"><b>${lang() === 'o' ? 'In OMNeT++' : 'In ns-3'}</b> ${t}</p>` : ''; };
  say.innerHTML = `<h2>${S.h}</h2>${S.html ? `<p>${S.html}</p>` : ''}${S.knobs ? `<div class="knobs">${S.knobs.map(k => knobHtml(k, k.val)).join('')}<p class="result" aria-live="polite"></p></div>` : ''}${S.quiz ? quizHtml(S.quiz) : ''}<div class="dialect">${noteHtml()}${codeHtml()}</div>`;
  say.scrollTop = 0;
  const run = keep => { const tl = S.build(par); stage.set(scene(), tl, { keep, play: !keep || stage.playing }); const r = $('.result', say); if (r) r.textContent = tl.result || ''; };
  say.oninput = e => { const k = (S.knobs || []).find(x => x.id === e.target.dataset.knob); if (!k) return; par[k.id] = k.opts ? k.opts[+e.target.value] : +e.target.value; e.target.setAttribute('aria-valuetext', k.fmt(par[k.id])); $('output', e.target.closest('.knob')).textContent = k.fmt(par[k.id]); $('.dialect', say).innerHTML = noteHtml() + codeHtml(); run(true); };
  say.onchange = e => { if (e.target.dataset.knob) stage.replay(); };
  say.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.knob) { const k = S.knobs.find(x => x.id === b.dataset.knob); par[k.id] = +b.dataset.v; $$(`[data-knob="${k.id}"]`, say).forEach(x => x.setAttribute('aria-pressed', x === b)); $('.dialect', say).innerHTML = noteHtml() + codeHtml(); run(false); }
    if (b.dataset.opt) { const ok = +b.dataset.opt === S.quiz.a; b.classList.add(ok ? 'right' : 'wrong'); const w = $('.why', say); w.hidden = false; w.innerHTML = ok ? `<b>Right.</b> ${esc(S.quiz.why)}` : '<b>Not quite.</b> Watch the scene again and try another answer.'; if (ok) { $$('[data-opt]', say).forEach(x => x.disabled = true); store.set('done', [...doneSet().add(L.id)]); $$('.toc a', root).forEach(a => a.classList.toggle('done', doneSet().has(a.dataset.l))); $('.count', root).textContent = `${doneSet().size} of ${LESSONS.length} done`; } else b.disabled = true; }
  };
  const li = LESSONS.indexOf(L), go = (l, s) => location.hash = `#/learn/${l.id}/${s}`, back = $('#back'), next = $('#next');
  back.disabled = !n && !li; back.onclick = () => n ? go(L, n) : li && go(LESSONS[li - 1], LESSONS[li - 1].steps.length);
  next.textContent = n < L.steps.length - 1 ? `Next: ${L.steps[n + 1].n}` : li < LESSONS.length - 1 ? `Next lesson` : 'Open the sandbox';
  next.onclick = () => n < L.steps.length - 1 ? go(L, n + 2) : li < LESSONS.length - 1 ? go(LESSONS[li + 1], 1) : location.hash = '#/sandbox';
  learnView.relang = () => { $('.dialect', say).innerHTML = noteHtml() + codeHtml(); stage.inspect(null); };
  run(false); document.title = `${L.title} · Simbench`;
}
const quizHtml = q => `<div class="quiz"><p class="q">${q.q}</p>${q.opts.map((o, k) => `<button type="button" data-opt="${k}">${o}</button>`).join('')}<p class="why" hidden aria-live="polite"></p></div>`;
