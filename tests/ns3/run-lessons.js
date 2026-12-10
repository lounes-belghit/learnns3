// Usage: node tests/ns3/run-lessons.js <ns-3 folder>
// Puts every ns-3 lesson snippet into a program, compiles and runs it in real ns-3, and
// compares the result with what the lesson says. Ends by checking nothing was skipped.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { snippets } = require('../extract.js'), manifest = require('../manifest.js'), { render } = require('../render.js');
const { hiddenSim, interval } = require('../../js/models.js');

const all = snippets().filter(s => s.id.endsWith('-ns3')), byId = Object.fromEntries(all.map(s => [s.id, s]));
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const nums = (out, re) => { const m = out.match(re); return m ? m.slice(1).map(Number) : []; };
const arrival = out => nums(out, /arrival (\d+)/)[0];
const tt = out => { const [tic, toc, last] = nums(out, /tic sent (\d+), toc sent (\d+), last ([\d.]+)/); return { tic, toc, last }; };
const flow = out => { const [tx, rx, drops, delay, mbps] = nums(out, /stats tx (\d+) rx (\d+) drops (\d+) delay ([\d.]+) mbps ([\d.]+)/); return { tx, rx, drops, delay, mbps }; };
const wifi = out => { const [mbps, rts, a, c] = nums(out, /mbps ([\d.]+) rts (\d+) A ([\d.]+) C ([\d.]+)/); return { mbps, rts, a, c }; };

// Each check returns [what was checked, did it hold] pairs. p holds the control settings.
const PROGRAMS = {
  events: { check: o => [['events run in time order, whatever order they were added', o.trim() === '+1s server starts\n+2s client starts\n+10s server stops']] },
  'events-chain': {
    vary: 'event-loop-5-ns3',
    check: (o, p) => {
      const want = [[1, '+1s server starts'], [2, '+2s client starts'], [2.0037, '+2.0037s request arrives'], [2.0074, '+2.0074s reply arrives'], [10, '+10s server stops']];
      return [[`stopping at ${p.stop} s runs exactly the events before it`, o.trim() === want.filter(w => w[0] < p.stop).map(w => w[1]).join('\n')]];
    },
  },
  anatomy: { check: o => [['the message reaches the server and comes back', (o.match(/arrival/g) || []).length === 2]] },
  'two-nodes': { check: o => [['1024 bytes arrive at 2.0036864 s', arrival(o) === 2003686400]] },
  'two-nodes-link': {
    vary: 'two-nodes-4-ns3',
    check: (o, p) => [['arrival = transmission + propagation, as the page computes it', near(arrival(o), 2e9 + (p.size + 30) * 8 / p.rate * 1e3 + p.delay * 1e6, 1)]],
  },
  tictoc: { check: o => { const r = tt(o); return [['one bounce every 0.4 s: 13 sends each in 10.2 s', r.tic === 13 && r.toc === 13]]; } },
  'tictoc-timer': { check: o => { const r = tt(o); return [['1 s timer + 0.4 s link: 4 sends each in 10 s', r.tic === 4 && r.toc === 4]]; } },
  'tictoc-loss': { check: o => { const r = tt(o); return [['one lost message ends the game', r.tic === r.toc + 1 && r.last < 999]]; } },
  'tictoc-resend': {
    vary: 'tictoc-5-ns3',
    check: (o, p) => {
      const r = tt(o);
      return [['the exchange survives losses', r.last > 56 && r.toc < r.tic],
        p.to < .8 ? ['a timeout below 0.8 s floods the link with copies', r.tic > 2 * 75] : ['at most one message per 0.8 s round trip', r.tic <= 76]];
    },
  },
  bottleneck: {
    vary: 'queues-3-ns3',
    check: (o, p) => {
      const r = flow(o), worst = (p.cap + 1) * 1.648 + .0824;
      return [
        [`offered load is about ${p.load * 5} Mbps`, near(r.mbps / 1.028, p.load * 5, p.load * 5 * .1)],
        ['a full queue drops packets, an underused link drops none', p.load < .5 ? r.drops === 0 : r.drops > 0],
        ['every lost packet was dropped by the device queue', Math.abs(r.tx - r.rx - r.drops) <= p.cap + 2],
        ['OnDrop reports each drop', (o.match(/dropped 1030 bytes/g) || []).length === r.drops],
        ['mean delay fits a queue of this size', r.delay >= 1.648 && r.delay <= worst],
        ['flow monitor prints the same delay', near(nums(o, /flow 1 mean delay ([\d.e-]+) s/)[0] * 1e3, r.delay, .01)],
      ];
    },
  },
  'bottleneck-hidden-queue': { check: () => [] },
  wifi: { check: o => [['B and C both hear A', /heard A 0 B 1 C 1/.test(o)]] },
  hidden: {
    vary: 'wifi-5-ns3',
    check: (o, p) => { const r = wifi(o); return [['A and C both get data through', r.a > r.mbps * .1 && r.c > r.mbps * .1], [p.rts ? 'RTS frames are sent' : 'no RTS frames are sent', p.rts ? r.rts > 0 : r.rts === 0]]; },
  },
  'hidden-rts': { check: o => [['RTS frames are sent', wifi(o).rts > 0], ['A and C both get data through', wifi(o).a > wifi(o).mbps * .1 && wifi(o).c > wifi(o).mbps * .1]] },
  'set-run': { check: o => [['it prints a random value', /value 0\.\d+/.test(o)]] },
};

// Claims that compare one run with another.
function compare(out) {
  const b = v => flow(out[`bottleneck ${v}`]), h = v => wifi(out[`hidden ${v}`]).mbps, hq = flow(out['bottleneck-hidden-queue default']);
  const page = (bytes, rts) => hiddenSim({ bytes, rts, until: 3e6 }).mbps;
  const rows = [
    ['a longer queue drops less and delays more', b('load=1.5,cap=12').drops < b('load=1.5,cap=2').drops && b('load=1.5,cap=12').delay > b('load=1.5,cap=2').delay],
    [`the hidden second queue: no device drops, larger delay (${hq.delay} ms against ${b('default').delay} ms)`, hq.drops === 0 && hq.delay > b('default').delay],
  ];
  for (const [bytes, on, off] of [[100, h('bytes=100,rts=1'), h('bytes=100,rts=0')], [1500, wifi(out['hidden-rts default']).mbps, h('default')], [2000, h('bytes=2000,rts=1'), h('bytes=2000,rts=0')]])
    rows.push([`RTS/CTS at ${bytes} B: same winner as the page (ns-3 on ${on} off ${off}, page on ${page(bytes, 1).toFixed(2)} off ${page(bytes, 0).toFixed(2)} Mbps)`, (on > off) === (page(bytes, 1) > page(bytes, 0))]);
  const quoted = nums(fs.readFileSync(path.join(__dirname, '../../js/lessons.js'), 'utf8'), /ns-3\.49 carries ([\d.]+) Mbps without the request and ([\d.]+) Mbps with it/);
  rows.push(['the ns-3 figures quoted in the Wi-Fi lesson are what ns-3 gives', near(quoted[0], h('default'), .051) && near(quoted[1], wifi(out['hidden-rts default']).mbps, .051)]);
  return rows;
}

const ns3 = path.resolve(process.argv[2] || '.'), lines = [], failures = [], covered = new Set();
const enc = s => s.replace(/%/g, '%25').replace(/\r?\n/g, '%0A');
const note = (kind, title, text) => console.log(`::${kind} title=${title}::${enc(text)}`);
const tail = (s, n = 25) => s.trim().split('\n').slice(-n).join('\n');
const sh = (cmd, opt = {}) => { const r = spawnSync('bash', ['-c', cmd], { cwd: ns3, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 900e3, ...opt }); return { code: r.status, out: r.stdout || '', err: r.stderr || '' }; };
const cover = (id, variant) => covered.add(id + ' ' + variant);
const judge = (name, rows, out) => { for (const [what, ok] of rows) { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`); if (!ok) failures.push([`${name}: ${what}`, tail(out)]); } return rows.every(r => r[1]); };

// 1. Write every program, in every version, then compile them together.
for (const f of fs.readdirSync(path.join(ns3, 'scratch'))) if (f.startsWith('lesson-') || f === 'bottleneck.cc') fs.unlinkSync(path.join(ns3, 'scratch', f));
const jobs = [];
for (const [name, prog] of Object.entries(PROGRAMS)) {
  const template = fs.readFileSync(path.join(__dirname, 'lessons', name + '.cc'), 'utf8');
  Object.entries(prog.vary ? byId[prog.vary].variants : { default: { params: {} } }).forEach(([variant, v], i) => {
    const { text, used } = render(template, all, prog.vary ? { [prog.vary]: variant } : {}), target = `lesson-${name}-${i}`;
    fs.writeFileSync(path.join(ns3, 'scratch', target + '.cc'), text);
    if (name === 'bottleneck' && variant === 'default') fs.writeFileSync(path.join(ns3, 'scratch', 'bottleneck.cc'), text);
    jobs.push({ name, prog, variant, params: v.params, used, target });
  });
}
const times = [], clock = what => times.push(`${what} at ${Math.round((Date.now() - started) / 1000)} s`);
const started = Date.now();
// Build through ./ns3: calling cmake to configure directly changes its settings and
// recompiles all of ns-3. If something fails, go on and build whatever else can be built.
const build = sh('./ns3 build 2>&1 || cmake --build cmake-cache -j 4 -- -k 0 2>&1');
const log = build.out + build.err;

clock(`compiled (${(log.match(/Building CXX/g) || []).length} files, ${(log.match(/Building CXX object src/g) || []).length} of them ns-3's own)`);

// 2. Run each one and compare.
const out = {};
for (const j of jobs) {
  const label = `${j.name} ${j.variant}`, exe = `build/scratch/ns3.49-${j.target}-default`;
  if (!fs.existsSync(path.join(ns3, exe))) {
    const at = log.split('\n').filter(l => l.includes(j.target + '.cc') && /error/.test(l));
    lines.push(`FAIL ${label}: does not compile`); failures.push([`${label}: does not compile`, at.slice(0, 8).join('\n') || tail(log)]); continue;
  }
  const r = sh('./' + exe); out[label] = r.out;
  if (r.code !== 0) { lines.push(`FAIL ${label}: exit ${r.code}`); failures.push([`${label}: exit ${r.code}`, tail(r.out + r.err)]); continue; }
  if (judge(label, j.prog.check(r.out, j.params), r.out)) for (const id of j.used) cover(id, j.prog.vary === id ? j.variant : 'default');
}
try { judge('comparison', compare(out), ''); } catch (e) { failures.push(['comparison: a run it needs is missing', String(e)]); }

clock('programs run');

// 3. The commands and the output the lessons show.
const typed = id => byId[id].variants.default.text;
const flat = s => s.replace(/\s+/g, ' ').trim();
{
  const text = typed('two-nodes-5-ns3'), cmds = text.split('\n').filter(l => l.startsWith('$ ')).map(l => l.slice(2));
  const shown = flat(text.split('\n').filter(l => !l.startsWith('$ ')).join('\n')), r = sh('exec 2>&1\nset -e\n' + cmds.join('\n')); // ns-3 logs to stderr
  if (judge('two-nodes-5-ns3', [['the commands work and print what the page shows', r.code === 0 && flat(r.out).endsWith(shown)]], r.out + r.err)) cover('two-nodes-5-ns3', 'default');
  if (judge('two-nodes-3-ns3', [['these lines are in the real output', flat(r.out).includes(flat(typed('two-nodes-3-ns3')))]], r.out)) cover('two-nodes-3-ns3', 'default');
}
{
  const cmd = typed('results-1-ns3').split('\n')[0].replace(/^\$ /, ''), r = sh(cmd);
  if (judge('results-1-ns3', [['the command works and prints a mean delay', r.code === 0 && /mean delay/.test(r.out)]], r.out + r.err)) cover('results-1-ns3', 'default');
}
{
  const cmd = typed('results-3-ns3').split('\n// or')[0].replace(/^\$ /, ''), delays = o => [...o.matchAll(/stats .* delay ([\d.]+)/g)].map(m => +m[1]);
  const a = sh(cmd), b = sh(cmd), x = delays(a.out), setRun = k => sh(`./build/scratch/ns3.49-lesson-set-run-0-default --run=${k}`).out, flag = k => sh(`./build/scratch/ns3.49-lesson-set-run-0-default --RngRun=${k}`).out;
  if (judge('results-3-ns3', [
    ['ten runs give ten different answers', x.length === 10 && new Set(x).size === 10],
    ['repeating them gives exactly the same ten', x.join() === delays(b.out).join()],
    ['SetRun(run) in main() does the same as --RngRun', setRun(3) === flag(3) && setRun(3) !== setRun(4)],
  ], a.out + a.err)) cover('results-3-ns3', 'default');
  for (const variant of Object.keys(byId['results-4-ns3'].variants)) {
    const n = byId['results-4-ns3'].variants[variant].params.runs, d = Array.from({ length: n }, (_, k) => x[k % x.length] + (k >= x.length ? .01 * k : 0));
    const r = sh('python3 -', { input: `delays = ${JSON.stringify(d)}\n${byId['results-4-ns3'].variants[variant].text}\n` }), want = interval(d), got = nums(r.out, /([\d.]+) ± ([\d.]+) ms/);
    if (judge(`results-4-ns3 ${variant}`, [['the same interval as the page computes', r.code === 0 && near(got[0], want.m, .011) && near(got[1], want.h, .02)]], r.out + r.err)) cover('results-4-ns3', variant);
  }
}

clock('commands run');

// 4. Nothing skipped: every version of every snippet that should work has worked.
for (const s of all) if (manifest[s.id].kind !== 'explain') for (const v of Object.keys(s.variants))
  if (!covered.has(s.id + ' ' + v)) failures.push([`${s.id} (${v}) was never shown to work`, '']);
console.log(lines.join('\n'));
const title = `ns-3 lessons ${failures.length ? 'have problems' : 'all pass'}`;
for (const [what, text] of failures.filter((f, i, a) => f[1] && a.findIndex(g => g[0].split(' ')[0] === f[0].split(' ')[0]) === i).slice(0, 8)) note('error', what.replace(/[:,]/g, ' ').slice(0, 120), text);
note(failures.length ? 'error' : 'notice', title, `${jobs.length} programs, ${lines.filter(l => l.startsWith('ok')).length} checks held, ${failures.length} problems\n${times.join(', ')}\n` + (failures.length ? failures.map(f => f[0]).join('\n') : lines.filter(l => /comparison|results-/.test(l)).join('\n')));
process.exit(failures.length ? 1 : 0);
