/* Sandbox: build a small wired network, run it, take the code. */
const BOX = [-.6, -.6, 8.6, 4.6, .6];
const DEMO = () => ({ nodes: [{ id: 'h1', k: 'pc', x: 0, y: 1 }, { id: 'h2', k: 'pc', x: .5, y: 4 }, { id: 'r1', k: 'router', x: 3, y: 2 }, { id: 'r2', k: 'router', x: 5.5, y: .5 }, { id: 'h3', k: 'server', x: 8, y: 0 }], links: [{ a: 'h1', b: 'r1', rate: 100, delay: 1 }, { a: 'h2', b: 'r1', rate: 100, delay: 1 }, { a: 'r1', b: 'r2', rate: 5, delay: 2 }, { a: 'r2', b: 'h3', rate: 10, delay: 1 }], from: 'h1', to: 'h3', size: 1000, count: 10, gap: 1 });
const RATES = [1, 2, 5, 10, 100, 1000], DELAYS = [.1, .5, 1, 2, 5, 10, 20];

function sandboxRun(net) {
  const hops = route(net.nodes, net.links, net.from, net.to); if (!hops || !hops.length) return null;
  const free = hops.map(() => 0), pk = [], ev = [], arr = [], bits = (net.size + 30) * 8;
  for (let k = 0; k < net.count; k++) {
    let t = k * net.gap; const t0 = t;
    hops.forEach((h, j) => { const tx = bits / (h.link.rate * 1000), s = Math.max(t, free[j]); free[j] = s + tx; pk.push({ a: h.from, b: h.to, t: s, tx, prop: h.link.delay, label: j ? '' : String(k + 1) }); t = s + tx + h.link.delay; });
    arr.push([t0, t]); ev.push([t, `packet ${k + 1} arrives after ${num(t - t0, 2)} ms`]);
  }
  const end = arr.at(-1)[1], slow = hops.reduce((a, h) => h.link.rate < a.link.rate ? h : a);
  return { hops, arr, slow, tl: { t0: 0, t1: end * 1.04, unit: 'ms', dur: clamp(net.count * 1.1 + 3, 5, 20), pk, ev, metrics: t => { const ok = arr.filter(a => a[1] <= t); return [['Sent', arr.filter(a => a[0] <= t).length + ' of ' + net.count], ['Received', ok.length], ['Mean delay', ok.length ? num(ok.reduce((s, a) => s + a[1] - a[0], 0) / ok.length) + ' ms' : '–']]; } } };
}
function sandboxNs3(n) {
  const ix = id => n.nodes.findIndex(v => v.id === id), to = n.links.findIndex(l => l.a === n.to || l.b === n.to), side = to >= 0 && n.links[to].b === n.to ? 1 : 0;
  /* ns-3 would happily route through a host that has two links. A high cost keeps traffic on the routers. */
  const ends = n.nodes.filter(v => v.k !== 'router').map(v => n.links.flatMap((l, k) => l.a === v.id ? [[k, 0]] : l.b === v.id ? [[k, 1]] : [])).filter(e => e.length > 1).flat();
  return `#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/internet-module.h"
#include "ns3/network-module.h"
#include "ns3/point-to-point-module.h"

using namespace ns3;

int main(int argc, char* argv[])
{
    CommandLine cmd(__FILE__);
    cmd.Parse(argc, argv);

    // ${n.nodes.map((v, k) => `${k}: ${v.id}`).join(', ')}
    NodeContainer nodes;
    nodes.Create(${n.nodes.length});
    InternetStackHelper stack;
    stack.Install(nodes);

    PointToPointHelper p2p;
    Ipv4AddressHelper address;
${n.links.map((l, k) => `
    // ${l.a} to ${l.b}
    p2p.SetDeviceAttribute("DataRate", StringValue("${l.rate}Mbps"));
    p2p.SetChannelAttribute("Delay", StringValue("${l.delay}ms"));
    auto dev${k} = p2p.Install(nodes.Get(${ix(l.a)}), nodes.Get(${ix(l.b)}));
    address.SetBase("10.1.${k + 1}.0", "255.255.255.0");
    auto if${k} = address.Assign(dev${k});`).join('\n')}

${ends.length ? `    // keep traffic from passing through hosts
${ends.map(([k, i]) => `    if${k}.SetMetric(${i}, 100);`).join('\n')}
` : ''}    Ipv4GlobalRoutingHelper::PopulateRoutingTables();

»    UdpServerHelper server(9);
»    server.Install(nodes.Get(${ix(n.to)})).Start(Seconds(0));

»    UdpClientHelper client(if${Math.max(0, to)}.GetAddress(${side}), 9);
»    client.SetAttribute("MaxPackets", UintegerValue(${n.count}));
»    client.SetAttribute("Interval", TimeValue(MicroSeconds(${Math.round(n.gap * 1000)})));
»    client.SetAttribute("PacketSize", UintegerValue(${n.size}));
»    client.Install(nodes.Get(${ix(n.from)})).Start(Seconds(1));

    p2p.EnablePcapAll("sandbox");
    Simulator::Stop(Seconds(10));
    Simulator::Run();
    Simulator::Destroy();
    return 0;
}`;
}
const sandboxOmnet = n => `// ---- Sandbox.ned ----
import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.Router;
import inet.node.inet.StandardHost;

network Sandbox
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
${n.nodes.map(v => `        ${v.id}: ${v.k === 'router' ? 'Router' : 'StandardHost'} { @display("p=${Math.round(150 + v.x * 70)},${Math.round(150 + v.y * 70)}"); }`).join('\n')}
    connections:
${n.links.map(l => `        ${l.a}.pppg++ <--> { datarate = ${l.rate}Mbps; delay = ${l.delay}ms; } <--> ${l.b}.pppg++;`).join('\n')}
}

// ---- omnetpp.ini ----
[General]
network = Sandbox
sim-time-limit = 10s

»*.${n.to}.numApps = 1
»*.${n.to}.app[0].typename = "UdpSink"
»*.${n.to}.app[0].localPort = 9

»*.${n.from}.numApps = 1
»*.${n.from}.app[0].typename = "UdpBasicApp"
»*.${n.from}.app[0].destAddresses = "${n.to}"
»*.${n.from}.app[0].destPort = 9
»*.${n.from}.app[0].messageLength = ${n.size}B
»*.${n.from}.app[0].sendInterval = ${n.gap}ms
»*.${n.from}.app[0].startTime = 1s
»*.${n.from}.app[0].stopTime = 1s + ${num((n.count - .5) * n.gap, 2)}ms`;

function sandboxView(root) {
  page = 'sandbox'; stage?.destroy(); document.title = 'Sandbox · Simbench';
  let net = store.get('net', null) || DEMO(), sel = null, linking = false, first = null, pair = [];
  root.innerHTML = `<div class="learn box"><section class="lesson"><div class="head"><div><h1>Sandbox</h1><p>Drag devices on the mat, connect them, and send traffic. The matching code is written as you go.</p></div></div>
    <div class="tools"><button type="button" class="btn" data-add="pc">Add host</button><button type="button" class="btn" data-add="router">Add router</button><button type="button" class="btn" id="link" aria-pressed="false">Add link</button><button type="button" class="btn" id="del">Delete</button><button type="button" class="btn" id="reset">Reset</button></div><p class="hint" aria-live="polite"></p><div class="stage"></div></section>
    <section class="panel" aria-label="Traffic and code"><div class="say"><h2>Traffic</h2><div class="form" id="flow"></div><p class="result" aria-live="polite"></p><h2>Links</h2><div id="links"></div><div class="newlink" id="newlink"></div><div class="dialect"></div></div></section></div>`;
  stage = new Stage($('.stage', root)); const st = stage;
  const node = id => net.nodes.find(v => v.id === id), hint = t => $('.hint', root).textContent = t;
  const opts = (list, v, f = x => x) => list.map(o => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(f(o))}</option>`).join('');
  const scene = () => ({ box: BOX, links: net.links.map(l => ({ ...l, label: l.rate >= 1000 ? '1 Gbps' : l.rate + ' Mbps', dy: 22 })), nodes: Object.fromEntries(net.nodes.map(v => [v.id, { ...v, label: v.id, side: 'b', info: ['', ''], c: v.id === sel ? 'coral' : undefined }])) });
  function draw({ play = false, panel = true } = {}) {
    store.set('net', net);
    const hosts = net.nodes.filter(v => v.k !== 'router').map(v => v.id); if (!hosts.includes(net.from)) net.from = hosts[0]; if (!hosts.includes(net.to) || net.to === net.from) net.to = hosts.find(h => h !== net.from);
    const r = net.from && net.to ? sandboxRun(net) : null;
    st.set(scene(), r ? r.tl : { t0: 0, t1: 10, unit: 'ms', ev: [] }, { play: !!r && play, keep: !play });
    if (!panel) return;
    $('#flow', root).innerHTML = `<label>From<select data-f="from">${opts(hosts, net.from)}</select></label><label>To<select data-f="to">${opts(hosts.filter(h => h !== net.from), net.to)}</select></label><label>Payload<select data-f="size">${opts([100, 500, 1000, 1400], net.size, v => v + ' B')}</select></label><label>Packets<select data-f="count">${opts([1, 5, 10, 20, 40], net.count)}</select></label><label>One every<select data-f="gap">${opts([.1, .5, 1, 2, 5, 10], net.gap, v => v + ' ms')}</select></label>`;
    $('#links', root).innerHTML = net.links.map((l, k) => `<div class="lk"><b>${l.a} – ${l.b}</b><select aria-label="Rate of ${l.a} to ${l.b}" data-k="${k}" data-p="rate">${opts(RATES, l.rate, v => v >= 1000 ? '1 Gbps' : v + ' Mbps')}</select><select aria-label="Delay of ${l.a} to ${l.b}" data-k="${k}" data-p="delay">${opts(DELAYS, l.delay, v => v + ' ms')}</select><button type="button" data-cut="${k}" aria-label="Remove link ${l.a} to ${l.b}">Remove</button></div>`).join('') || '<p class="empty">No links yet. Press Add link, or choose two devices below.</p>';
    const ids = net.nodes.map(v => v.id), a = ids.includes(pair[0]) ? pair[0] : ids[0], free = ids.filter(v => v !== a && !joined(a, v)), b = free.includes(pair[1]) ? pair[1] : free[0]; pair = [a, b];
    $('#newlink', root).innerHTML = ids.length < 2 ? '' : `<label>Link from<select data-new="0">${opts(ids, a)}</select></label><label>to<select data-new="1" ${free.length ? '' : 'disabled'}>${free.length ? opts(free, b) : '<option>none left</option>'}</select></label><button type="button" class="btn" id="join" ${free.length ? '' : 'disabled'}>Add</button>`;
    const last = r && r.arr.at(-1), first = r && r.arr[0];
    $('.result', root).textContent = !r ? (hosts.length < 2 ? 'Add at least two hosts.' : `There is no path from ${net.from} to ${net.to}. Traffic is forwarded by routers, not by hosts.`) : last[1] - last[0] > (first[1] - first[0]) * 1.2 ? `A queue is building: packet 1 took ${num(first[1] - first[0])} ms, packet ${net.count} took ${num(last[1] - last[0])} ms. The slowest link is ${r.slow.from} to ${r.slow.to}.` : `Every packet takes about ${num(first[1] - first[0])} ms over ${r.hops.length} ${r.hops.length === 1 ? 'hop' : 'hops'}. No queue builds up.`;
    code(); buttons();
  }
  const code = () => { const ok = net.from && net.to && route(net.nodes, net.links, net.from, net.to); $('.dialect', root).innerHTML = ok ? codeBlock(lang() === 'o' ? 'Sandbox.ned and omnetpp.ini' : 'scratch/sandbox.cc', lang() === 'o' ? sandboxOmnet(net) : sandboxNs3(net)) : ''; };
  const buttons = () => { const b = $('#link', root); b.textContent = linking ? 'Cancel link' : 'Add link'; b.setAttribute('aria-pressed', linking); b.disabled = net.nodes.length < 2; $('#del', root).disabled = !sel || linking; $('.stage', root).classList.toggle('linking', linking); hint(linking ? first ? `Now choose the device to link ${first} to.` : 'Choose the first device.' : sel ? `${sel} is selected. Drag it to move it, or press Add link or Delete.` : 'Press Add link to join two devices, or drag a device to move it.'); };
  const joined = (a, b) => net.links.some(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'g'); ghost.setAttribute('class', 'ghost'); st.svg.append(ghost);
  const stopLink = () => { linking = false; first = null; ghost.innerHTML = ''; };
  const startLink = () => { linking = true; first = sel; st.pause(); buttons(); };
  const addLink = (a, b) => { if (joined(a, b)) { hint(`${a} and ${b} are already linked. Choose another device.`); return; } net.links.push({ a, b, rate: 10, delay: 2 }); stopLink(); sel = null; draw({ play: true }); hint(`${a} and ${b} are linked at 10 Mbps, 2 ms. Change that under Links.`); };
  const linkPick = id => { if (!id) return; if (!first) { first = sel = id; draw(); } else if (id !== first) addLink(first, id); };
  const pick = id => {
    if (linking) { linkPick(id); return; }
    sel = id || null; st.pause(); draw();
  };
  st.inspect = () => { };
  let drag = null;
  const pos = e => { const r = st.svg.getBoundingClientRect(); return st.iso.inv(e.clientX - r.left, e.clientY - r.top); };
  st.svg.onpointerdown = e => { const g = e.target.closest('[data-node]'); if (!g) { pick(null); return; } e.preventDefault(); if (linking) { linkPick(g.dataset.node); return; } const v = node(g.dataset.node), p = pos(e); drag = { v, dx: v.x - p[0], dy: v.y - p[1], moved: false }; st.svg.setPointerCapture(e.pointerId); };
  const over = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]')?.dataset.node;
  st.svg.onpointermove = e => { if (linking && first) { const v = node(first), p = pos(e); ghost.innerHTML = st.iso.line([[v.x, v.y, .05], [...p, .05]], '#ffd23f', 5, 'stroke-dasharray="3 10"'); return; } if (!drag) return; const p = pos(e), x = clamp(Math.round((p[0] + drag.dx) * 2) / 2, 0, 8), y = clamp(Math.round((p[1] + drag.dy) * 2) / 2, 0, 4), v = drag.v; if (x === v.x && y === v.y) return; if (net.nodes.some(o => o !== v && Math.hypot(o.x - x, o.y - y) < 1.5)) return; drag.moved = true; v.x = x; v.y = y; draw({ panel: false }); };
  st.svg.onpointerup = st.svg.onpointercancel = e => { if (linking && first && e.type === 'pointerup') { const id = over(e); if (id && id !== first) addLink(first, id); return; } if (!drag) return; const d = drag; drag = null; d.moved ? draw() : pick(d.v.id); };
  st.svg.addEventListener('keydown', e => { const g = e.target.closest('[data-node]'); if (!g) return; const id = g.dataset.node, d = { ArrowLeft: [-.5, .5], ArrowRight: [.5, -.5], ArrowUp: [-.5, -.5], ArrowDown: [.5, .5] }[e.key]; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } else if (d) { e.preventDefault(); e.stopPropagation(); const v = node(id); v.x = clamp(v.x + d[0], 0, 8); v.y = clamp(v.y + d[1], 0, 4); draw(); } else return; $(`[data-node="${id}"]`, st.svg)?.focus(); });
  root.onclick = e => {
    if (page !== 'sandbox') return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) { if (net.nodes.length >= 9) { hint('Nine devices is the limit here.'); return; } const k = b.dataset.add, pre = k === 'router' ? 'r' : 'h'; let j = 1; while (node(pre + j)) j++; let at = null; for (let y = 0; y <= 4 && !at; y += .5) for (let x = 0; x <= 8 && !at; x += .5) if (net.nodes.every(o => Math.hypot(o.x - x, o.y - y) >= 1.9)) at = [x, y]; if (!at) { hint('No free space on the mat.'); return; } net.nodes.push({ id: pre + j, k, x: at[0], y: at[1] }); sel = pre + j; stopLink(); draw(); hint(`${sel} added. Press Add link, then choose the device to link it to.`); }
    if (b.id === 'link') { if (linking) { stopLink(); buttons(); } else startLink(); }
    if (b.id === 'join') addLink(...pair);
    if (b.id === 'del' && sel) { net.nodes = net.nodes.filter(v => v.id !== sel); net.links = net.links.filter(l => l.a !== sel && l.b !== sel); sel = null; draw(); }
    if (b.id === 'reset') { net = DEMO(); sel = null; stopLink(); draw({ play: true }); }
    if (b.dataset.cut) { net.links.splice(+b.dataset.cut, 1); draw(); }
  };
  root.onchange = e => { if (page !== 'sandbox') return; const d = e.target.dataset, v = e.target.value; if (d.f) net[d.f] = d.f === 'from' || d.f === 'to' ? v : +v; else if (d.p) net.links[+d.k][d.p] = +v; else if (d.new) { pair[+d.new] = v; draw(); return; } else return; draw({ play: true }); };
  root.onkeydown = e => { if (page === 'sandbox' && linking && e.key === 'Escape') { stopLink(); buttons(); } };
  learnView.relang = code; draw({ play: true });
}
