// Usage: node tests/run-phrases.js ns3 <ns-3 folder>
//        node tests/run-phrases.js omnetpp <omnetpp folder> <inet folder>
// Builds programs out of the phrasebook's exact phrases and checks each does what it says.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { phrases, WORDS } = require('./phrases.js'), { render } = require('./render.js');
const [, , sim, ...dirs] = process.argv, where = dirs.map(d => path.resolve(d)), work = fs.mkdtempSync(path.join(os.tmpdir(), 'phrases-'));
const sh = (cmd, cwd) => { const r = spawnSync('bash', ['-c', 'exec 2>&1; ' + cmd], { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 900e3 }); return { code: r.status, out: r.stdout || '' }; };
const tail = (s, n = 15) => s.trim().split('\n').slice(-n).join('\n'), typed = id => phrases.find(p => p.id === id).variants.default.text;
const lines = [], bad = [], used = new Set();
const check = (what, ok, out = '') => { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad.push(what + '\n' + tail(out)); return ok; };
const fill = file => { const r = render(fs.readFileSync(file, 'utf8'), phrases); r.used.forEach(u => used.add(u)); return r.text; };

if (sim === 'ns3') {
  const [ns3] = where; fs.writeFileSync(path.join(ns3, 'scratch/sim.cc'), fill(path.join(__dirname, 'ns3/phrases/phrases.cc')));
  for (const f of fs.readdirSync(ns3)) if (/^name-.*\.pcap$/.test(f)) fs.unlinkSync(path.join(ns3, f));
  const a = sh('./ns3 run sim', ns3), get = (o, k) => (o.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1];
  if (check('the program made of phrases compiles and runs', a.code === 0, a.out.split('\n').filter(l => /error/.test(l)).slice(0, 10).join('\n') || a.out)) {
    const command = typed('ns3: Change without recompiling').split('\n')[1], b = sh(command, ns3), c = sh(`./ns3 run "sim ${typed('ns3: Next independent run')}"`, ns3); used.add('ns3: Next independent run');
    check('Do something later, Current time, Cancel it', get(a.out, 'later') === '5' && get(a.out, 'when') === '1', a.out);
    check('Set the end of the run', !/toolate/.test(a.out), a.out);
    check('Set on one object', get(a.out, 'devrate') === '5000000bps', a.out);
    check('Set for everything, Listen to it', get(a.out, 'sent') === '3', a.out);
    check('Your own protocol, Send, Runs on arrival', get(a.out, 'received') === '2', a.out);
    check('Delay and loss per flow', +get(a.out, 'flows') >= 2, a.out);
    check('Print a message', /got 3/.test(a.out), a.out);
    check('Random number', +get(a.out, 'random') > 0 && +get(a.out, 'random') < 1, a.out);
    check('Change without recompiling', b.code === 0 && get(a.out, 'rate') === '1Mbps' && get(b.out, 'rate') === '5Mbps', b.out);
    check('Next independent run', c.code === 0 && get(c.out, 'random') !== get(a.out, 'random'), c.out);
    check('Capture for Wireshark', [0, 1].every(node => fs.readdirSync(ns3).some(f => f.startsWith(`name-${node}-`) && f.endsWith('.pcap') && fs.statSync(path.join(ns3, f)).size > 24)), fs.readdirSync(ns3).filter(f => f.endsWith('.pcap')).join('\n')); // the device number depends on what else the node has
  }
} else {
  const [omnetpp, inet] = where, env = `source ${omnetpp}/setenv -q; source ${inet}/setenv -q; `;
  const put = name => { const from = path.join(__dirname, 'omnetpp/phrases', name), to = path.join(work, name); fs.mkdirSync(to); for (const f of fs.readdirSync(from)) fs.writeFileSync(path.join(to, f), fill(path.join(from, f))); return to; };
  const sca = dir => fs.readdirSync(path.join(dir, 'results')).filter(f => f.endsWith('.sca')).map(f => fs.readFileSync(path.join(dir, 'results', f), 'utf8'));
  const m = put('mymodel'), b = sh(env + 'opp_makemake -f --deep && make -j4 MODE=release', m);
  if (check('the model made of phrases compiles', b.code === 0, b.out)) {
    const run = sh(env + typed('omnetpp: Run it'), m), one = sh(env + './mymodel -u Cmdenv -r 0 --cmdenv-express-mode=false --result-dir=one', m); used.add('omnetpp: Run it');
    if (check('Run it', run.code === 0 && one.code === 0, run.out + one.out)) {
      const files = sca(m), values = files.map(f => (f.match(/^scalar Net\.b x:mean (\S+)/m) || [])[1]);
      check('Try several values and repeat = 10: 3 x 10 runs', files.length === 30, run.out);
      check('Listen to it, Announce a measurement, Random number', values.every(v => +v > 0 && +v < 1));
      check('every repeat uses different random numbers', new Set(values.slice(0, 10)).size > 1);
      check('Do something later, Current time, Send', /at 1\n/.test(one.out) && /at 1\.1\n/.test(one.out) && /at 1\.2\n/.test(one.out), one.out);
      check('Cancel it', !/on never/.test(one.out), one.out);
      check('Print a message', /got 2\n/.test(one.out), one.out);
      check('Set the end of the run', /time limit reached -- at t=10s/.test(one.out), one.out);
    }
  }
  const h = put('hosts'), r = sh(env + 'inet -n . -u Cmdenv omnetpp.ini', h);
  if (check('the INET network made of phrases runs', r.code === 0, r.out)) {
    const f = sca(h)[0], has = re => re.test(f);
    check('Create several: host[0] to host[3]', has(/Net\.host\[3\]/) && !has(/Net\.host\[4\]/));
    check('A wire', has(/Net\.a\.ppp\[0\]/) && has(/Net\.b\.ppp\[0\]/));
    check('Set on one object', has(/^par Net\.host\[0\]\.app\[0\] messageLength 100B/m), (f.match(/^par .*messageLength.*$/mg) || []).join('\n'));
    check('Set for everything', has(/^par Net\.host\[0\]\.ppp\[0\]\.queue packetCapacity 10$/m), (f.match(/^par .*packetCapacity.*$/mg) || []).slice(0, 5).join('\n'));
    const names = typed('omnetpp: Delay and loss per flow').match(/\b(endToEndDelay|packetReceived)\b/g); used.add('omnetpp: Delay and loss per flow');
    check('Delay and loss per flow', names.length === 2 && names.every(n => new RegExp(`^(statistic|scalar) Net\\.host\\[1\\]\\.app\\[0\\] ${n}[: ]`, 'm').test(f)));
  }
  const p = put('pcap'), q = sh(env + 'inet -n . -u Cmdenv omnetpp.ini', p), cap = path.join(p, 'results/host.pcap');
  check('Capture for Wireshark', q.code === 0 && fs.existsSync(cap) && fs.statSync(cap).size > 24 + 100, q.out);
}
for (const p of phrases) if (p.id.startsWith(sim + ':') && !used.has(p.id) && !(p.id in WORDS)) check(`${p.id}: never tried`, false);
for (const id of Object.keys(WORDS)) if (!phrases.some(p => p.id === id)) check(`${id}: listed in phrases.js but not on the site`, false);
console.log(lines.join('\n'));
const enc = t => t.replace(/%/g, '%25').replace(/\r?\n/g, '%0A');
console.log(`::${bad.length ? 'error' : 'notice'} title=${sim === 'ns3' ? 'ns-3' : 'OMNeT++'} phrasebook ${bad.length ? 'has problems' : 'all passes'}::${enc(`${lines.length - bad.length} checks held, ${bad.length} problems\n` + (bad.length ? bad.join('\n\n') : lines.join('\n')))}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(bad.length ? 1 : 0);
