// Usage: node tests/run-sandbox.js ns3 <ns-3 folder>
//        node tests/run-sandbox.js omnetpp <omnetpp folder> <inet folder>
// Runs the code the sandbox writes, unchanged, and compares the delay of every packet
// with the delay the sandbox shows.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { NETWORKS, shortestPaths, delays, code } = require('./sandbox-networks.js');
const [, , sim, ...dirs] = process.argv, where = dirs.map(d => path.resolve(d));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'sandbox-'));
const sh = (cmd, cwd) => { const r = spawnSync('bash', ['-c', 'exec 2>&1; ' + cmd], { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 900e3 }); return { code: r.status, out: r.stdout || '' }; };
const tail = (s, n = 12) => s.trim().split('\n').slice(-n).join('\n');

// Arrival times, in ms after each packet was sent, from the capture files the program writes.
function fromPcap(dir, n) {
  const node = n.nodes.findIndex(v => v.id === n.to), seen = [];
  for (const f of fs.readdirSync(dir).filter(f => f.startsWith(`sandbox-${node}-`))) {
    const b = fs.readFileSync(path.join(dir, f));
    if (b.length < 24 || b.readUInt32LE(0) !== 0xa1b2c3d4) throw new Error('unexpected capture format in ' + f);
    for (let i = 24; i < b.length;) {
      const t = b.readUInt32LE(i) * 1e3 + b.readUInt32LE(i + 4) / 1e3, len = b.readUInt32LE(i + 8), p = b.subarray(i + 16, i + 16 + len); i += 16 + len;
      if (p.readUInt16BE(0) === 0x0021 && p[2 + 9] === 17 && p.readUInt16BE(2 + 20 + 2) === 9) seen.push(t); // PPP, IPv4, UDP to port 9
    }
  }
  return seen.sort((a, b) => a - b).map((t, k) => t - 1000 - k * n.gap);
}

const run = {
  ns3() {
    const [ns3] = where, list = Object.entries(NETWORKS);
    for (const f of fs.readdirSync(path.join(ns3, 'scratch'))) if (f.startsWith('sandbox-')) fs.unlinkSync(path.join(ns3, 'scratch', f));
    list.forEach(([, n], i) => fs.writeFileSync(path.join(ns3, 'scratch', `sandbox-${i}.cc`), code(n, 'ns3') + '\n'));
    const build = sh('./ns3 build || cmake --build cmake-cache -j 4 -- -k 0', ns3);
    return (n, i) => {
      const exe = path.join(ns3, `build/scratch/ns3.49-sandbox-${i}-default`), dir = path.join(work, String(i)); fs.mkdirSync(dir);
      if (!fs.existsSync(exe)) return { error: 'does not compile', out: build.out.split('\n').filter(l => l.includes(`sandbox-${i}.cc`) && /error/.test(l)).join('\n') || build.out };
      const r = sh(exe, dir); return r.code ? { error: 'exit ' + r.code, out: r.out } : { got: fromPcap(dir, n), want: delays(n), tol: .0015 };
    };
  },
  omnetpp() {
    const [omnetpp, inet] = where;
    return (n, i) => {
      const dir = path.join(work, String(i)), [ned, ini] = code(n, 'omnetpp').split('// ---- omnetpp.ini ----\n'); fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, 'Sandbox.ned'), ned); fs.writeFileSync(path.join(dir, 'omnetpp.ini'), ini + '\n');
      const r = sh(`source ${omnetpp}/setenv -q; source ${inet}/setenv -q; inet -n . -u Cmdenv omnetpp.ini && python3 ${__dirname}/omnetpp/delays.py results ${n.to}`, dir);
      if (r.code) return { error: 'exit ' + r.code, out: r.out };
      return { got: JSON.parse(r.out.trim().split('\n').pop()).map(s => s * 1e3), want: delays(n, 5), tol: 1e-5 }; // INET's PPP frame is 5 bytes longer
    };
  },
}[sim]();

const lines = [], bad = [];
Object.entries(NETWORKS).forEach(([name, n], i) => {
  const r = run(n, i), ties = shortestPaths(n), fail = (why, out = '') => { lines.push(`FAIL ${name}: ${why}`); bad.push([`${name}: ${why}`, out]); };
  if (r.error) return fail(r.error, tail(r.out));
  const f = a => a.slice(0, 3).map(x => x.toFixed(4)).join(', ') + (a.length > 3 ? ` ... ${a.at(-1).toFixed(4)}` : '');
  if (r.got.length !== n.count) return fail(`${r.got.length} of ${n.count} packets arrived`, `links ${n.links.map(l => `${l.a}-${l.b}`).join(' ')}`);
  const off = Math.max(...r.got.map((g, k) => Math.abs(g - r.want[k])));
  if (off <= r.tol) lines.push(`ok   ${name}: ${n.count} packets, every delay as shown`);
  else fail(`delays differ by up to ${off.toFixed(4)} ms${ties > 1 ? ` (${ties} equally short paths)` : ''}`, `simulator ${f(r.got)}\nsandbox   ${f(r.want)}\nlinks ${n.links.map(l => `${l.a}-${l.b} ${l.rate}M ${l.delay}ms`).join(', ')}`);
});
console.log(lines.join('\n'));
const label = sim === 'ns3' ? 'ns-3' : 'OMNeT++', enc = t => t.replace(/%/g, '%25').replace(/\r?\n/g, '%0A');
console.log(`::${bad.length ? 'error' : 'notice'} title=${label} sandbox ${bad.length ? 'has problems' : 'all passes'}::${enc(`${lines.length} networks, ${bad.length} problems\n` + (bad.length ? bad.map(b => b.join('\n')).join('\n\n') : lines.join('\n')))}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(bad.length ? 1 : 0);
