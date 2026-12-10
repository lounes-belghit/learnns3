// Usage: node tests/omnetpp/run-lessons.js <omnetpp folder> <inet folder>
// Puts every OMNeT++ lesson snippet into a project, builds and runs it in real OMNeT++
// and INET, and compares the result with what the lesson says.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { snippets } = require('../extract.js'), manifest = require('../manifest.js'), { render } = require('../render.js');
const { hiddenSim, interval, queueSim } = require('../../js/models.js');

const omnetpp = path.resolve(process.argv[2]), inet = path.resolve(process.argv[3]);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lessons-')), dirs = path.join(__dirname, 'lessons');
const all = snippets().filter(s => s.id.endsWith('-omnetpp')), byId = Object.fromEntries(all.map(s => [s.id, s]));
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const tail = (s, n = 25) => s.trim().split('\n').slice(-n).join('\n');
const lines = [], failures = [], covered = new Set(), results = {}, started = Date.now();
const sh = (cmd, cwd) => { const r = spawnSync('bash', ['-c', `source ${omnetpp}/setenv -q; source ${inet}/setenv -q; exec 2>&1; ${cmd}`], { cwd, encoding: 'utf8', maxBuffer: 1 << 29, timeout: 900e3 }); return { code: r.status, out: r.stdout || '' }; };
const judge = (name, rows, out) => { for (const [what, ok] of rows) { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`); if (!ok) failures.push([`${name}: ${what}`, tail(out)]); } return rows.every(r => r[1]); };
const cover = (id, variant = 'default') => covered.add(id + ' ' + variant);

const said = o => o.split('\n').map(l => l.replace(/^\[INFO\]\t/, '')).filter(l => /^\S+ (server|client|request|reply) \w+$/.test(l));
// Deliveries of messages called `msg` to module `to`, from Cmdenv's event banners.
const events = (o, msg, to = '\\w+') => [...o.matchAll(new RegExp(`^\\*\\* Event #\\d+ +t=(\\S+) +on ${msg} .* in \\w+\\.${to} `, 'gm'))].map(m => +m[1]);
const sum = (d, re) => Object.entries(d.sca).filter(([k]) => re.test(k)).reduce((n, [, v]) => n + v[0], 0);
const one = (d, kind, re) => { const k = Object.keys(d[kind]).filter(x => re.test(x)); if (k.length !== 1) throw new Error(`${k.length} results match ${re}`); return d[kind][k[0]]; };
const queue = d => {
  const tx = one(d, 'sca', /source\.app\[0\] packetSent:count/)[0], rx = one(d, 'sca', /sink\.app\[0\] packetReceived:count/)[0];
  return { tx, rx, drops: one(d, 'sca', /router\.ppp\[1\]\.queue droppedPacketsQueueOverflow:count/)[0], delay: one(d, 'sca', /sink\.app\[0\] endToEndDelay\S* mean/)[0] * 1e3 };
};
const bytes = (d, host) => one(d, 'sca', new RegExp(`${host}\\.app\\[0\\] packetReceived:sum`))[0];

// inet: needs INET. args: extra command line. check(output, results, settings).
const PROGRAMS = {
  events: {
    vary: 'event-loop-5-omnetpp',
    check: (o, d, p) => [[`stopping at ${p.stop} s runs exactly the events before it`, said(o).join() === [[1, '1 server starts'], [2, '2 client starts'], [2.0037, '2.0037 request arrives'], [2.0074, '2.0074 reply arrives'], [10, '10 server stops']].filter(w => w[0] < p.stop).map(w => w[1]).join()]],
  },
  'empty-host': { check: () => [['the module loads', true]] },
  'host-nic': { check: o => [['1054 bytes cross the link in 3.6864 ms', /^\[INFO\]\tarrived at 0\.0036864$/m.test(o)]] },
  arrival: { check: o => [['arrival is the end of reception: 3.6864 ms', /^\[INFO\]\tarrived at 0\.0036864$/m.test(o)]] },
  'inet-anatomy': { inet: 1, check: (o, d) => [['the message reaches the server and comes back', one(d, 'sca', /server\.app\[0\] echoedPk:count/)[0] === 1 && one(d, 'sca', /client\.app\[0\] packetReceived:count/)[0] === 1]] },
  'inet-two-nodes': { inet: 1, check: (o, d) => [['a few microseconds later than ns-3: the echo leaves at 2.0036944 s, not 2.0036864', near(one(d, 'vec', /server\.app\[0\] echoedPk:vector/)[0], 2.0036944, 1e-9)]] },
  'inet-link': { inet: 1, vary: 'two-nodes-4-omnetpp', check: (o, d, p) => [['arrival = transmission + propagation, with INET\'s 7-byte PPP frame', near(one(d, 'vec', /server\.app\[0\] echoedPk:vector/)[0], 2 + (p.size + 35) * 8 / p.rate / 1e6 + p.delay / 1e3, 2e-9)]] },
  tictoc: { args: '--sim-time-limit=10.2s', check: o => [['one bounce every 0.4 s: 25 arrivals in 10.2 s', events(o, 'tictocMsg').length === 25]] },
  'tictoc-timer': { args: '--sim-time-limit=10s', check: o => [['1 s timer + 0.4 s link: 7 arrivals in 10 s', events(o, 'tictocMsg').length === 7 && events(o, 'timer').length === 7]] },
  'tictoc-loss': { args: '--sim-time-limit=1000s', check: o => [['one lost message ends the game', events(o, 'msg', 'toc').length === events(o, 'ack', 'tic').length + 1 && events(o, 'msg').pop() < 999]] },
  'tictoc-resend': {
    args: '--sim-time-limit=60s', vary: 'tictoc-5-omnetpp',
    check: (o, d, p) => { const sent = events(o, 'msg', 'toc'); return [['the exchange survives losses', sent[sent.length - 1] > 56 && events(o, 'ack', 'tic').length < sent.length], p.to < .8 ? ['a timeout below 0.8 s floods the link with copies', sent.length > 2 * 75] : ['at most one message per 0.8 s round trip', sent.length <= 76]]; },
  },
  queues: { inet: 1, check: (o, d) => { const r = queue(d); return [['the full queue drops packets', r.drops > 0], ['queueLength:vector is recorded', one(d, 'vec', /router\.ppp\[1\]\.queue queueLength:vector/) !== undefined]]; } },
  'queues-load': {
    inet: 1, vary: 'queues-3-omnetpp',
    check: (o, d, p) => {
      // The page's own model, with INET's 35 extra bytes per packet.
      const r = queue(d), m = queueSim({ n: 400000, load: p.load * 1.035, service: 1.656, cap: p.cap, seed: 9 }), want = m.delay + .0828;
      return [
        ['every lost packet was dropped by this queue', Math.abs(r.tx - r.rx - r.drops) <= p.cap + 3],
        [`loss as the page's model predicts (${(r.drops / r.tx * 100).toFixed(1)}%, model ${(m.loss * 100).toFixed(1)}%)`, near(r.drops / r.tx, m.loss, .012)],
        [`delay as the page's model predicts (${r.delay.toFixed(2)} ms, model ${want.toFixed(2)} ms)`, near(r.delay, want, want * .06)],
      ];
    },
  },
  'queues-default': { inet: 1, check: (o, d) => [['the limit of 8 applies and packets are dropped', queue(d).drops > 0]] },
  'queues-unset': { inet: 1, args: '--sim-time-limit=20s', check: (o, d) => [['left alone, the 10,000-packet queue drops nothing and delay grows huge', queue(d).drops === 0 && queue(d).delay > 1000]] },
  wifi: { inet: 1, check: (o, d) => [['B receives A\'s packets', one(d, 'sca', /hostB\.app\[0\] packetReceived:count/)[0] >= 19], ['C\'s card hears them too', sum(d, /hostC\.wlan\[0\]\.mac packetDropNotAddressedToUs:count/) >= 19]] },
  hidden: { inet: 1, vary: 'wifi-5-omnetpp', check: hiddenCheck },
  'hidden-rts': { inet: 1, check: (o, d, p, again) => hiddenCheck(o, d, { rts: 1 }, again) },
};
// Look at the frames on the air in a short second run, where Cmdenv names every event.
function hiddenCheck(o, d, p, again) {
  const overheard = host => sum(d, new RegExp(`${host}\\.wlan\\[0\\]\\.mac packetDropNotAddressedToUs:count`)), got = one(d, 'sca', /hostB\.app\[0\] packetReceived:count/)[0];
  const log = again('--cmdenv-express-mode=false --sim-time-limit=1.3s --result-dir=short'), seen = f => new RegExp(`^\\*\\* Event .* on ${f} `, 'm').test(log);
  // Each station overhears B's ACKs to the other, so both counts show who got through.
  return [['A and C both get data through', overheard('hostC') > got * .1 && overheard('hostA') > got * .1],
    ['data and ACK frames are on the air', seen('UdpBasicAppData\\S*') && seen('\\S*Ack\\S*')],
    [p.rts ? 'RTS and CTS frames are on the air' : 'no RTS or CTS frame is sent', p.rts ? seen('RTS') && seen('CTS') : !seen('RTS') && !seen('CTS')]];
}

function compare() {
  const q = v => queue(results[`queues-load ${v}`]), h = v => bytes(results[`hidden ${v}`], 'hostB') * 8 / 20e6;
  const page = (b, rts) => hiddenSim({ bytes: b, rts, until: 3e6 }).mbps, rows = [
    ['a longer queue drops less and delays more', q('load=1.5,cap=12').drops < q('load=1.5,cap=2').drops && q('load=1.5,cap=12').delay > q('load=1.5,cap=2').delay]];
  for (const [b, on, off] of [[100, h('bytes=100,rts=1'), h('bytes=100,rts=0')], [1500, bytes(results['hidden-rts default'], 'hostB') * 8 / 20e6, h('default')], [2000, h('bytes=2000,rts=1'), h('bytes=2000,rts=0')]])
    rows.push([`RTS/CTS at ${b} B: same winner as the page (INET on ${on.toFixed(2)} off ${off.toFixed(2)}, page on ${page(b, 1).toFixed(2)} off ${page(b, 0).toFixed(2)} Mbps)`, (on > off) === (page(b, 1) > page(b, 0))]);
  const quoted = fs.readFileSync(path.join(__dirname, '../../js/lessons.js'), 'utf8').match(/INET 4\.7 carries ([\d.]+) Mbps without the request and ([\d.]+) Mbps with it/) || [];
  rows.push(['the INET figures quoted in the Wi-Fi lesson are what INET gives', near(+quoted[1], h('default'), .051) && near(+quoted[2], bytes(results['hidden-rts default'], 'hostB') * 8 / 20e6, .051)]);
  return rows;
}

// 1. Write, build and run every project, in every version.
const write = (name, target, pick) => {
  const used = new Set(); fs.mkdirSync(target, { recursive: true });
  for (const f of fs.readdirSync(path.join(dirs, name))) { const r = render(fs.readFileSync(path.join(dirs, name, f), 'utf8'), all, pick); r.used.forEach(u => used.add(u)); fs.writeFileSync(path.join(target, f), r.text); }
  return [...used];
};
const BUILD = 'opp_makemake -f --deep -o sim && make -j4 MODE=release';
const INET_RUN = `opp_run -l ${inet}/src/INET -n .:${inet}/src -x "$(paste -sd ';' ${inet}/.nedexclusions)"`;
let count = 0;
for (const [name, prog] of Object.entries(PROGRAMS)) Object.entries(prog.vary ? byId[prog.vary].variants : { default: { params: {} } }).forEach(([variant, v], i) => {
  const label = `${name} ${variant}`, dir = path.join(work, `${name}-${i}`); count++;
  try {
    const used = write(name, dir, prog.vary ? { [prog.vary]: variant } : {}), cc = fs.readdirSync(dir).some(f => f.endsWith('.cc'));
    if (cc) { const b = sh(BUILD, dir); if (b.code !== 0) { judge(label, [['compiles', false]], b.out.split('\n').filter(l => /error/.test(l)).slice(0, 8).join('\n') || b.out); return; } }
    const run = args => sh(`${prog.inet ? INET_RUN : cc ? './sim' : 'opp_run -n .'} -u Cmdenv ${args.includes('express-mode') ? '' : `--cmdenv-express-mode=${prog.inet ? 'true' : 'false'}`} ${prog.args || ''} ${args} omnetpp.ini`, dir), r = run('');
    if (r.code !== 0) { judge(label, [['runs', false]], r.out); return; }
    let d = null;
    if (prog.inet) { const j = sh(`python3 ${__dirname}/read.py results`, dir); try { d = JSON.parse(j.out); } catch { judge(label, [['results can be read', false]], j.out); return; } }
    results[label] = d;
    if (judge(label, prog.check(r.out, d, v.params, args => run(args).out), r.out)) for (const id of used) cover(id, prog.vary === id ? variant : 'default');
  } catch (e) { judge(label, [['can be checked', false]], String(e)); }
});
try { judge('comparison', compare(), ''); } catch (e) { judge('comparison', [['every run it needs is there', false]], String(e)); }

// 2. The commands the lessons show, typed as shown.
const text = (id, v = 'default') => byId[id].variants[v].text;
{
  write('inet-two-nodes', path.join(work, 'mynet'), {}); fs.symlinkSync(inet, path.join(work, 'inet'));
  const r = sh('set -e\n' + text('two-nodes-5-omnetpp').replace(/^\$ /gm, ''), work);
  if (judge('two-nodes-5-omnetpp', [['the commands run the network', r.code === 0 && /Simulation time limit reached/.test(r.out)]], r.out)) cover('two-nodes-5-omnetpp');
}
{
  const dir = path.join(work, 'bottleneck'), used = write('bottleneck', dir, {}), py = v => { fs.writeFileSync(path.join(dir, 'analyse.py'), text('results-4-omnetpp', v) + '\n'); return sh('python3 analyse.py', dir); };
  const means = () => { const j = sh(`python3 ${__dirname}/read.py results`, dir); try { return JSON.parse(j.out).sca['Bottleneck.sink delay:mean'] || []; } catch { return []; } };
  const b = sh('opp_makemake -f --deep && make -j4 MODE=release', dir);
  if (judge('bottleneck', [['compiles', b.code === 0]], b.out)) {
    const typed = text('results-1-omnetpp').split('\n')[0].replace(/^\$ /, ''), r = sh(typed, dir);
    if (judge('results-1-omnetpp', [['the command runs the model', r.code === 0 && means().length > 0]], r.out)) cover('results-1-omnetpp');
    sh('rm -rf results', dir);
    const cmd = text('results-3-omnetpp').match(/^#\s+(opp_runall .*)$/m)[1], x1 = sh(cmd, dir), x = means(); sh('rm -rf results', dir); sh(cmd, dir); const y = means();
    if (judge('results-3-omnetpp', [['ten runs give ten different answers', x1.code === 0 && x.length === 10 && new Set(x).size === 10], ['repeating them gives exactly the same ten', [...x].sort().join() === [...y].sort().join()]], x1.out)) { used.forEach(id => cover(id)); }
    for (const [v, { params }] of Object.entries(byId['results-4-omnetpp'].variants)) {
      sh(`rm -rf results; ./bottleneck -u Cmdenv --repeat=${params.runs}`, dir);
      const a = means(), want = interval(a), o = py(v), m = o.out.match(/([\d.]+) ± ([\d.]+) s/) || [];
      if (judge(`results-4-omnetpp ${v}`, [['the same interval as the page computes', a.length === params.runs && o.code === 0 && near(+m[1], want.m, 2e-5) && near(+m[2], want.h, 2e-5)]], o.out)) cover('results-4-omnetpp', v);
    }
  }
}

// 3. Nothing skipped: every version of every snippet that should work has worked.
for (const s of all) if (manifest[s.id].kind !== 'explain') for (const v of Object.keys(s.variants))
  if (!covered.has(s.id + ' ' + v)) failures.push([`${s.id} (${v}) was never shown to work`, '']);
console.log(lines.join('\n'));
const note = (kind, title, t) => console.log(`::${kind} title=${title}::${t.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}`);
const first = failures.filter((f, i, a) => f[1] && a.findIndex(g => g[0].split(' ')[0] === f[0].split(' ')[0]) === i);
for (const [what, t] of first.slice(0, 8)) note('error', what.replace(/[:,]/g, ' ').slice(0, 120), t);
if (first.length > 8) note('error', 'More failures', first.slice(8).map(f => f[0] + '\n' + tail(f[1], 6)).join('\n\n'));
note(failures.length ? 'error' : 'notice', `OMNeT++ lessons ${failures.length ? 'have problems' : 'all pass'}`, `${count + 1} projects, ${lines.filter(l => l.startsWith('ok')).length} checks held, ${failures.length} problems, ${Math.round((Date.now() - started) / 1000)} s\n` + (failures.length ? failures.map(f => f[0]).join('\n') : lines.filter(l => /comparison|results-|queues-load/.test(l)).join('\n')));
fs.rmSync(work, { recursive: true, force: true });
process.exit(failures.length ? 1 : 0);
