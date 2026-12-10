// Networks a learner could build in the sandbox, with what the sandbox says about each:
// the delay of every packet. Hand-picked awkward cases first, then random ones.
const { load, copied } = require('./extract.js');
const site = load(['scene', 'models', 'lessons', 'player', 'sandbox'], '({ DEMO, RATES, DELAYS, sandboxRun, sandboxNs3, sandboxOmnet, highlight, route, rng })');
const { RATES, DELAYS } = site;
const SIZES = [100, 500, 1000, 1400], COUNTS = [1, 5, 10, 20, 40], GAPS = [.1, .5, 1, 2, 5, 10]; // the sandbox's own menus

const net = (links, o = {}) => {
  const ids = [...new Set([...(o.alone || []), ...links.flatMap(l => l.slice(0, 2))])];
  return { nodes: ids.map((id, i) => ({ id, k: id[0] === 'r' ? 'router' : 'pc', x: i % 3 * 3, y: Math.floor(i / 3) * 2 })), links: links.map(([a, b, rate = 10, delay = 2]) => ({ a, b, rate, delay })), from: 'h1', to: 'h2', size: 1000, count: 10, gap: 1, ...o };
};
const chain = (n, f = () => []) => { const ids = ['h1', ...Array.from({ length: n - 2 }, (_, i) => 'r' + (i + 1)), 'h2']; return ids.slice(1).map((b, i) => [ids[i], b, ...f(i)]); };

const NETWORKS = {
  demo: site.DEMO(),
  'two hosts': net([['h1', 'h2']]),
  'nine devices in a row': net(chain(9, i => [RATES[i % 6], DELAYS[i % 7]])),
  'rows reversed': net(chain(5).map(([a, b]) => [b, a, 5, 1])),
  'long queue on a slow link': net([['h1', 'r1', 1000, .1], ['r1', 'h2', 1, 20]], { size: 1400, count: 40, gap: .1 }),
  'slow first link': net([['h1', 'r1', 1, 1], ['r1', 'h2', 100, 1]], { size: 1400, count: 40, gap: .1 }),
  'smallest and fastest': net([['h1', 'h2', 1000, .1]], { size: 100, count: 40, gap: .1 }),
  'one packet': net(chain(3), { count: 1 }),
  'loop, short way wins': net([['h1', 'r1'], ['r1', 'r2'], ['r2', 'r3'], ['r3', 'r4'], ['r4', 'r1'], ['r4', 'h2']]),
  'loop, fast way is longer': net([['h1', 'r1', 100], ['r1', 'r2', 1000, .1], ['r2', 'r3', 1000, .1], ['r3', 'h2', 100], ['r1', 'r3', 1, 20]]),
  'shortcut through a host': net([['h1', 'r1'], ['r1', 'h3'], ['h3', 'r4'], ['r1', 'r2'], ['r2', 'r3'], ['r3', 'r4'], ['r4', 'h2']]),
  'destination with two links': net([['r3', 'h2'], ['h1', 'r1'], ['r1', 'h2'], ['r1', 'r2'], ['r2', 'r3']]),
  'source with two links': net([['h1', 'r1'], ['r1', 'r2'], ['r2', 'h2'], ['h1', 'r3'], ['r3', 'h2']]),
  'two equal ways, slow one first': net([['h1', 'r1'], ['r1', 'r2', 1, 5], ['r1', 'r3', 100, 1], ['r2', 'r4', 1, 5], ['r3', 'r4', 100, 1], ['r4', 'h2']]),
  'two equal ways, fast one first': net([['h1', 'r1'], ['r1', 'r3', 100, 1], ['r1', 'r2', 1, 5], ['r3', 'r4', 100, 1], ['r2', 'r4', 1, 5], ['r4', 'h2']]),
  'a device nobody linked': net([['h1', 'r1'], ['r1', 'h2']], { alone: ['h5', 'r7'] }),
};
{ // Random networks, always the same ones. Keep those where traffic can get through.
  const r = site.rng(2026), pick = a => a[Math.floor(r() * a.length)];
  for (let k = 0, tries = 0; k < 14 && tries < 500; tries++) {
    const routers = 1 + Math.floor(r() * 5), hosts = 2 + Math.floor(r() * (8 - routers)), ids = [...Array.from({ length: hosts }, (_, i) => 'h' + (i + 1)), ...Array.from({ length: routers }, (_, i) => 'r' + (i + 1))], links = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (r() < .34) links.push(r() < .5 ? [ids[i], ids[j], pick(RATES), pick(DELAYS)] : [ids[j], ids[i], pick(RATES), pick(DELAYS)]);
    const n = net(links, { alone: ids, size: pick(SIZES), count: pick(COUNTS), gap: pick(GAPS) });
    if (site.route(n.nodes, n.links, 'h1', 'h2')?.length >= 2) NETWORKS['random ' + ++k] = n;
  }
}

// How many different shortest paths there are, going only through routers.
function shortestPaths(n) {
  let level = new Map([[n.from, 1]]); const seen = new Set([n.from]);
  while (level.size) {
    const next = new Map();
    for (const [u, ways] of level) for (const l of n.links) {
      const v = l.a === u ? l.b : l.b === u ? l.a : null;
      if (v && !seen.has(v) && (v === n.to || v[0] === 'r')) next.set(v, (next.get(v) || 0) + ways);
    }
    if (next.has(n.to)) return next.get(n.to);
    for (const v of next.keys()) seen.add(v);
    level = next;
  }
  return 0;
}
// Delays in ms as the sandbox works them out; `extra` adds header bytes the other simulator has.
const delays = (n, extra = 0) => site.sandboxRun({ ...n, size: n.size + extra }).arr.map(([a, b]) => b - a);
const code = (n, sim) => copied(site.highlight(sim === 'ns3' ? site.sandboxNs3(n) : site.sandboxOmnet(n)));
module.exports = { NETWORKS, shortestPaths, delays, code };
