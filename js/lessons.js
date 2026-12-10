/* Course content. A step may have: h, html, n/o (a note for one simulator), build(params) -> timeline,
   knobs, code {n:[file, source], o:[file, source]}, quiz. Lines of code starting with "»" are highlighted. */
const J = s => s.replace(/^\n/, '');
const num = (v, d = 2) => Number(v).toFixed(d);
const tSec = (v, d = 4) => num(v, d) + ' s';

/* ---------- lesson 1 helpers: event cards on a belt ---------- */
const CLK = { clk: { k: 'clock', x: 0, y: 0, info: ['The simulator object. Simulator::Run() holds the event list and the clock.', 'The simulation kernel. It owns the future event set and delivers messages.'] } };
function card(i, e, x, z, hot, op = 1) {
  const c = i.p(x + .3, -.65, z + .22);
  return `<g opacity="${op}">` + i.prism(x, 0, z, .72, 1.3, .2, hot ? 'coral' : e.by != null ? 'mint' : 'yellow') + i.pill(c[0] + 6, c[1] - 4, `${+e.t.toFixed(4)} s  ${e.name}`, { a: 's', fs: i.small ? 11 : 14 }) + '</g>';
}
const clockFace = (i, txt) => { const c = i.p(0, 0, 1.45); return i.pill(c[0], c[1] - .85 * i.U - 18, txt, { mono: true, fs: i.small ? 13 : 17, fill: '#12332b', ink: '#ffd23f' }); };
function belt(states, k, f, i) {
  const a = states[Math.max(0, k - 1)], b = states[k], m = ease(f / .45), slot = j => 2.1 + j * 1.12;
  let s = '';
  b.q.map((e, j) => [e, j]).reverse().forEach(([e, j]) => { const was = a.q.findIndex(q => q.id === e.id); s += was < 0 && k ? card(i, e, slot(j), (1 - m) * 1.6, false, m) : card(i, e, lerp(slot(was < 0 ? j : was), slot(j), m), 0, false); });
  if (b.fire && k) s += card(i, b.fire, lerp(slot(0), 1.25, m), m * .5, true, f > .8 ? (1 - f) / .2 : 1);
  return s + clockFace(i, tSec(lerp(a.clock, b.clock, ease(f / .25))));
}
const beltTl = (run, extra = {}) => ({ jump: run.states.map(s => s.clock), t0: 0, t1: 12, unit: 's', dur: Math.max(5, run.states.length * 1.5), ev: run.states.filter(s => s.fire).map(s => [s.clock, s.fire.name]), draw: (i, t, N, c) => belt(run.states, c.k, c.f, i), ...extra });
const ECHO = { 'client starts': [[.0037, 'request arrives']], 'request arrives': [[.0037, 'reply arrives']] };
const START = [[1, 'server starts'], [2, 'client starts'], [10, 'server stops']];

/* ---------- lesson 3 helper: one echo over one link, times in ms after t = 2 s ---------- */
function echo(rate, delay, size, both = true) {
  const tx = (size + 30) * 8 / (rate * 1000), one = tx + delay;
  const pk = [{ a: 'cli', b: 'srv', t: 0, tx, prop: delay, label: size + ' B' }], ev = [[0, 'client sends'], [tx, 'last bit leaves the client'], [one, 'server receives']];
  if (both) { pk.push({ a: 'srv', b: 'cli', t: one, tx, prop: delay, label: 'echo', c: 'ack' }); ev.push([one * 2, 'client receives the echo']); }
  return { tx, one, pk, ev, t0: 0, t1: one * (both ? 2 : 1) * 1.08, unit: 'ms', hot: [['cli', 0, tx], ['srv', one, one + (both ? tx : one * .08)]] };
}

/* ---------- lesson 5 helper: queue at the router ---------- */
const trayOf = cap => ({ k: 'tray', x: 4.3, y: 2.4, slots: cap, label: 'Waiting packets', side: 'b', info: ['A DropTailQueue on the PointToPointNetDevice. MaxSize sets how many packets may wait.', 'The queue submodule of PppInterface. packetCapacity sets how many packets may wait.'] });
function queueTl(sim, cap, t1, dur) {
  const at = t => sim.pk.filter(p => !p.drop && p.t <= t && p.s > t);
  return {
    t0: 0, t1, unit: 'ms', dur, ev: sim.pk.filter(p => p.drop && p.t < t1).map(p => [p.t, `packet ${p.id + 1} dropped: queue full`]),
    pk: sim.pk.flatMap(p => [{ a: 'src', b: 'r', t: p.t - .7, prop: .7 }, ...(p.drop ? [] : [{ a: 'r', b: 'dst', t: p.s, tx: 1.6, prop: 1.2 }])]),
    metrics: t => { const seen = sim.pk.filter(p => p.t <= t), out = seen.filter(p => !p.drop && p.e <= t); return [['Waiting', `${at(t).length} of ${cap}`], ['Delivered', out.length], ['Dropped', seen.filter(p => p.drop).length], ['Mean delay', out.length ? num(out.reduce((a, p) => a + p.e - p.t, 0) / out.length, 1) + ' ms' : '–']]; },
    draw: (i, t, N) => {
      const q = N.q; let s = '';
      at(t).map((p, k) => [p, k]).reverse().forEach(([p, k]) => { const [x, y, z] = traySlot(q, k), d = (1 - ease((t - p.t) / .5)) * .9; s += i.prism(x, y, z + d, .36, .8, .34, 'yellow'); });
      for (const p of sim.pk) if (p.drop && t >= p.t && t < p.t + 3) { const f = (t - p.t) / 3, e = traySlot(q, cap), c = i.p(e[0] - f * 1.2, e[1], 0); s += `<g opacity="${(1 - f * f).toFixed(2)}">` + i.prism(e[0] - f * 1.2, e[1], .5 * Math.max(0, 1 - f * 3), .36, .8, .34, 'coral') + i.pill(c[0] - 14, c[1] - .7 * i.U, 'dropped', { a: 'e', fill: '#ffd9cf' }) + '</g>'; }
      return s;
    }
  };
}

/* ---------- lesson 6 scenes ---------- */
const radio = (id, x, y, side = 'b') => ({ k: id === 'B' ? 'ap' : 'pc', x, y, label: id, side, info: ['A Node with a WifiNetDevice, which holds a MAC and a PHY. The channel decides who hears it.', 'A host with a wlan[0] interface. The radioMedium module decides who hears it.'] });
const NEAR = { A: radio('A', 1, 3), B: radio('B', 3.2, .6), C: radio('C', 5.4, 2.9) };
const FAR = { A: radio('A', 0, 2), B: radio('B', 3.1, 1.1), C: radio('C', 6.2, .2) };
const R = 4;

/* ---------- lesson 7: repeated runs as columns ---------- */
function runsTl(count, packets, showCi) {
  const v = Array.from({ length: count }, (_, k) => queueSim({ n: packets, load: .85, service: 1.6, cap: 1e9, seed: k + 1 }).delay), truth = md1(.85, 1.6), sc = .34;
  const X = k => (k - (count - 1) / 2) * .78, w = Math.max(3, count * .78 / 2 + .5);
  return {
    v, jump: v.map((_, k) => k + 1), t0: 0, t1: count + .5, unit: 'run', dur: Math.max(4, count * .55), ev: v.map((m, k) => [k + 1, `run ${k + 1}: mean delay ${num(m)} ms`]),
    metrics: (t, c) => { const s = interval(v.slice(0, c.k + 1)); return [['Runs', c.k + 1], ['Average', num(s.m) + ' ms'], ['95% interval', Number.isFinite(s.h) ? '± ' + num(s.h) + ' ms' : 'needs 2 runs'], ['Exact answer', num(truth) + ' ms']]; },
    draw: (i, t, N, c) => {
      let s = i.shadow(0, 0, w * 2, 1.4) + i.prism(0, 0, 0, w * 2, 1.4, .14, 'slate');
      for (let k = 0; k <= c.k; k++) s += i.prism(X(k), 0, .14, .56, .8, Math.max(.05, v[k] * sc * (k === c.k ? ease(c.f / .5) : 1)), k === c.k ? 'yellow' : 'cream');
      const ci = interval(v.slice(0, c.k + 1)), y = .72, z = m => .14 + m * sc;
      if (showCi && Number.isFinite(ci.h)) { const lo = Math.max(0, ci.m - ci.h), hi = Math.min(16, ci.m + ci.h); s += `<path d="M${[[-w, y, z(lo)], [w, y, z(lo)], [w, y, z(hi)], [-w, y, z(hi)]].map(q => i.s(...q)).join('L')}Z" fill="#ff7a5c" opacity=".42"/>` + i.line([[-w, y, z(ci.m)], [w, y, z(ci.m)]], '#b5341b', 3.5); }
      if (showCi) { const e = i.p(w, y, z(truth)); s += i.line([[-w, y, z(truth)], [w, y, z(truth)]], '#fff', 3, 'stroke-dasharray="3 8"') + i.pill(e[0] + 4, e[1], 'exact', { a: i.small ? 'e' : 's', fs: 12 }); }
      return s;
    }
  };
}

const LESSONS = [
/* ================= 1 ================= */
{ id: 'event-loop', ch: 'Foundations', title: 'How a simulator keeps time', sub: 'Ten seconds of network time can take a millisecond to simulate. Here is why.', min: 8,
  learn: ['What an event is', 'Why the clock jumps', 'How events create events', 'What ends a run'],
  nodes: CLK, box: [-1, -.9, 6.6, 1, 1.8],
  steps: [
  { n: 'Ticking', h: 'The slow way: check every tick', html: 'A video game advances time in small fixed ticks and asks each time, “is anything due?” Run a network that way and nearly every answer is no. Here one tick is a millisecond, and only three of twelve thousand find work.',
    build: () => { const L = START.map(([t, name], id) => ({ t, name, id })); return { t0: 0, t1: 12, unit: 's', dur: 9, ev: START, metrics: t => [['Ticks checked', Math.floor(t * 1000).toLocaleString('en')], ['Ticks with work', START.filter(e => e[0] <= t).length]], draw: (i, t) => { const q = L.filter(e => e.t > t); return q.map((e, j) => card(i, e, 2.1 + j * 1.12, 0)).reverse().join('') + clockFace(i, tSec(t, 3)); } }; },
    code: { n: ['not-ns3.cc', J(`
// What neither simulator does
double t = 0;
while (t < 12.0)
{
»    if (SomethingDueAt(t))  // almost never
        DoIt();
»    t += 0.001;
}`)], o: ['not-omnetpp.cc', J(`
// What neither simulator does
double t = 0;
while (t < 12.0) {
»    if (somethingDueAt(t))  // almost never
        doIt();
»    t += 0.001;
}`)] } },
  { n: 'The list', h: 'Write down what will happen', html: 'Instead, keep a list. Each card is an <b>event</b>: a time, and something to do at that time. You can add events in any order; the list stays sorted, with the earliest at the front.',
    n_: 'Simulator::Schedule takes a delay from now, then the function to call and its arguments.', o_: 'In OMNeT++ every event is a message. A module that wants to act later schedules a message to itself.',
    build: () => { const ord = [[10, 'server stops', 0], [1, 'server starts', 1], [2, 'client starts', 2]].map(([t, name, id]) => ({ t, name, id })), st = [{ clock: 0, q: [], fire: null }]; ord.forEach((_, k) => st.push({ clock: 0, q: ord.slice(0, k + 1).sort((a, b) => a.t - b.t), fire: null })); return beltTl({ states: st }, { dur: 6, ev: START }); },
    code: { n: ['events.cc', J(`
#include "ns3/core-module.h"
using namespace ns3;

void Say(std::string what)
{
    std::cout << Simulator::Now().As(Time::S)
              << " " << what << std::endl;
}

int main()
{
»    Simulator::Schedule(Seconds(10), &Say, "server stops");
»    Simulator::Schedule(Seconds(1), &Say, "server starts");
»    Simulator::Schedule(Seconds(2), &Say, "client starts");
    Simulator::Run();
    Simulator::Destroy();
}`)], o: ['Events.cc', J(`
#include <omnetpp.h>
using namespace omnetpp;

class Events : public cSimpleModule
{
  protected:
    void initialize() override;
    void handleMessage(cMessage *msg) override;
};
Define_Module(Events);

void Events::initialize()
{
»    scheduleAt(10, new cMessage("server stops"));
»    scheduleAt(1, new cMessage("server starts"));
»    scheduleAt(2, new cMessage("client starts"));
}`)] } },
  { n: 'Jumping', h: 'Take the first card, jump to its time', html: 'The loop is short: remove the first event, set the clock to its time, run it, repeat. Nothing happens between events, so nothing is computed. Watch the marker on the ruler <b>jump from 2 s to 10 s</b>.',
    build: () => beltTl(runEvents(START, {})),
    code: { n: ['the idea inside Simulator::Run()', J(`
»while (!events.empty())
{
»    Event next = events.RemoveFirst();
»    now = next.time;      // the jump
    next.Invoke();        // your function runs
}`)], o: ['the idea inside the kernel', J(`
»while (!futureEvents.empty()) {
»    cMessage *msg = futureEvents.removeFirst();
»    now = msg->getArrivalTime();   // the jump
    // runs the target's handleMessage()
    deliver(msg);
}`)] } },
  { n: 'Chain', h: 'Events schedule more events', html: 'You start a run with only a few cards. When the client starts, it sends a packet, and sending means scheduling <b>“request arrives”</b> 3.7 ms later. That event schedules the reply. Green cards were created by other events.',
    build: () => beltTl(runEvents(START, ECHO)),
    code: { n: ['events.cc', J(`
void ReplyArrives() { Say("reply arrives"); }

void RequestArrives()
{
    Say("request arrives");
»    Simulator::Schedule(MicroSeconds(3700), &ReplyArrives);
}

void ClientStarts()
{
    Say("client starts");
»    Simulator::Schedule(MicroSeconds(3700), &RequestArrives);
}`)], o: ['Events.cc', J(`
void Events::handleMessage(cMessage *msg)
{
    EV << simTime() << " " << msg->getName() << "\\n";

    if (msg->isName("client starts"))
»        scheduleAfter(0.0037, new cMessage("request arrives"));
    else if (msg->isName("request arrives"))
»        scheduleAfter(0.0037, new cMessage("reply arrives"));

    delete msg;
}`)] } },
  { n: 'Stopping', h: 'When does it end?', html: 'A run ends when the list is empty or when it reaches the stop time. Many models never run out: a periodic timer always schedules its next beat. Set a stop time and see which events never happen.',
    n_: 'Call Simulator::Stop before Simulator::Run. Called afterwards, it does nothing useful.', o_: 'The limit lives in the configuration file, so you can change it without recompiling.',
    knobs: [{ id: 'stop', label: 'Stop time', min: 1.5, max: 12, step: .5, val: 8, fmt: v => v + ' s' }],
    build: p => { const r = runEvents(START, ECHO, p.stop); return beltTl(r, { t1: 12, result: r.left.length ? `Never ran: ${r.left.map(e => e.name).join(', ')}` : 'Every event ran. The list emptied first.' }); },
    code: { n: ['events.cc', p => J(`
»Simulator::Stop(Seconds(${p.stop}));
Simulator::Run();
Simulator::Destroy();`)], o: ['omnetpp.ini', p => J(`
[General]
network = EventsDemo
»sim-time-limit = ${p.stop}s`)] } },
  { n: 'Check', h: 'Check yourself', html: '', build: () => beltTl(runEvents(START, ECHO)),
    quiz: { q: 'You simulate one hour of a network that sends a single packet. A colleague simulates one second of a network that sends a million. Whose run finishes first?', opts: ['Theirs: one second is shorter than an hour', 'Yours: it has far fewer events', 'Both take the same time'], a: 1, why: 'The cost of a run follows the number of events, not the length of simulated time. The quiet hour is a few jumps of the clock.' } }
  ] },

/* ================= 2 ================= */
{ id: 'anatomy', ch: 'Foundations', title: 'What a network is made of', sub: 'Build a host from its parts, then watch a packet pass through every one.', min: 8,
  learn: ['Node, application, device, channel', 'Modules, gates, connections', 'What a helper saves you', 'The path of a packet'],
  box: [-1.4, -1.4, 8.4, 1.4, 3],
  nodes: {}, /* filled per step by layers() */
  steps: [
  { n: 'Node', h: 'Start with an empty computer', html: 'A node is a computer with nothing installed: no network card, no protocols, no programs. It is only a place to attach things.',
    n_: 'NodeContainer creates several at once and lets you refer to them by index.', o_: 'OMNeT++ describes structure in its own language, NED. A compound module is a box that holds other modules.',
    scene: 1, code: { n: ['anatomy.cc', J(`
»NodeContainer nodes;
»nodes.Create(2);`)], o: ['Host.ned', J(`
»module Host
{
    gates:
        inout port;
    submodules:
        // empty for now
    connections allowunconnected:
        // the port leads nowhere yet
}`)] } },
  { n: 'Device', h: 'Add a network card', html: 'The <b>device</b> turns packets into bits on a wire. It knows its data rate and holds a queue for packets waiting their turn.',
    n_: 'A NetDevice is the card and its driver in one object.', o_: 'A gate is the socket on the edge of a module. Messages enter and leave only through gates.',
    scene: 2, code: { n: ['anatomy.cc', J(`
NodeContainer nodes;
nodes.Create(2);

PointToPointHelper p2p;
»p2p.SetDeviceAttribute("DataRate", StringValue("5Mbps"));`)], o: ['Host.ned', J(`
module Host
{
    gates:
»        inout port;
    submodules:
»        nic: Nic;
    connections:
»        nic.line <--> port;
}`)] } },
  { n: 'Channel', h: 'Connect two of them', html: 'The <b>channel</b> is the wire. It belongs to neither computer, and it sets how long a bit takes to cross.',
    n_: 'Install creates one device per node, one channel, and joins them.', o_: 'The connection itself carries the channel. Its data rate sits here too, not on the card as in ns-3.',
    scene: 3, code: { n: ['anatomy.cc', J(`
PointToPointHelper p2p;
p2p.SetDeviceAttribute("DataRate", StringValue("5Mbps"));
»p2p.SetChannelAttribute("Delay", StringValue("2ms"));

»NetDeviceContainer devices = p2p.Install(nodes);`)], o: ['Net.ned', J(`
network Net
{
    submodules:
        client: Host;
        server: Host;
    connections:
»        client.port <--> {
»            datarate = 5Mbps; delay = 2ms;
»        } <--> server.port;
}`)] } },
  { n: 'Protocols', h: 'Install the Internet stack', html: 'IP, UDP and TCP sit above the card. They add addresses and ports, so a packet can find the right computer and the right program.',
    n_: 'InternetStackHelper adds IP, UDP, TCP and ARP to a node. Addresses are assigned to devices, not to nodes.', o_: 'OMNeT++ itself has no IP. You get protocols from the INET framework, whose StandardHost already contains the full stack.',
    scene: 4, code: { n: ['anatomy.cc', J(`
»InternetStackHelper stack;
»stack.Install(nodes);

Ipv4AddressHelper address;
address.SetBase("10.1.1.0", "255.255.255.0");
»Ipv4InterfaceContainer ifs = address.Assign(devices);`)], o: ['Net.ned (with INET)', J(`
import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.StandardHost;

network Net
{
    submodules:
»        configurator: Ipv4NetworkConfigurator;
»        client: StandardHost;
»        server: StandardHost;
    connections:
        client.pppg++ <--> {
            datarate = 5Mbps; delay = 2ms;
        } <--> server.pppg++;
}`)] } },
  { n: 'Programs', h: 'Put a program on top', html: 'The <b>application</b> is the reason any packet exists. Press replay and follow one message down the client, across the wire and up the server.',
    n_: 'Helpers install applications on nodes, then you give them a start and stop time.', o_: 'In INET an application is chosen by name in the ini file, so one network can run many experiments.',
    scene: 5, packet: true, code: { n: ['anatomy.cc', J(`
»UdpEchoServerHelper echoServer(9);
»ApplicationContainer srv = echoServer.Install(nodes.Get(1));
srv.Start(Seconds(1));

»UdpEchoClientHelper echoClient(ifs.GetAddress(1), 9);
echoClient.SetAttribute("MaxPackets", UintegerValue(1));
»ApplicationContainer cli = echoClient.Install(nodes.Get(0));
cli.Start(Seconds(2));`)], o: ['omnetpp.ini', J(`
»*.server.numApps = 1
»*.server.app[0].typename = "UdpEchoApp"
*.server.app[0].localPort = 9

»*.client.numApps = 1
»*.client.app[0].typename = "UdpBasicApp"
*.client.app[0].destAddresses = "server"
*.client.app[0].destPort = 9
*.client.app[0].messageLength = 1024B
*.client.app[0].sendInterval = 1s
*.client.app[0].startTime = 2s`)] } },
  { n: 'Check', h: 'Check yourself', html: '', scene: 5, packet: true, quiz: { q: 'Signals should take 20 ms to cross the link instead of 2 ms. Which part do you change?', opts: ['The application', 'The node', 'The device', 'The channel'], a: 3, why: 'Delay is a property of the wire, so it belongs to the channel. The device decides how fast bits are pushed in; the channel decides how long each one travels.' } }
  ] },

/* ================= 3 ================= */
{ id: 'two-nodes', ch: 'First simulations', title: 'Two nodes, one link', sub: 'The classic first script. The packet is drawn at its true length on the wire.', min: 10,
  learn: ['Transmission and propagation delay', 'Reading simulator output', 'Header overhead', 'Predicting a result before you run it'],
  box: [-1, -1, 7.4, 1, 1.4],
  nodes: { cli: { k: 'pc', x: 0, y: 0, label: 'client 10.1.1.1', info: ['Node 0 running UdpEchoClient.', 'client: StandardHost running UdpBasicApp.'] }, srv: { k: 'server', x: 6.4, y: 0, label: 'server 10.1.1.2', info: ['Node 1 running UdpEchoServer on port 9.', 'server: StandardHost running UdpEchoApp on port 9.'] } },
  links: [{ a: 'cli', b: 'srv', label: '5 Mbps, 2 ms' }],
  steps: [
  { n: 'The setup', h: 'One question, one answer', html: 'A client sends 1024 bytes to a server at t = 2 s and the server sends them back. This is <code>first.cc</code>, the script most people run first. Press replay to see the whole exchange, slowed down about a thousand times.',
    build: () => { const e = echo(5, 2, 1024); return { ...e, dur: 8 }; },
    code: { n: ['first.cc', J(`
NodeContainer nodes;
nodes.Create(2);

PointToPointHelper p2p;
»p2p.SetDeviceAttribute("DataRate", StringValue("5Mbps"));
»p2p.SetChannelAttribute("Delay", StringValue("2ms"));
NetDeviceContainer devices = p2p.Install(nodes);`)], o: ['Net.ned (with INET)', J(`
network Net
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
        client: StandardHost;
        server: StandardHost;
    connections:
        client.pppg++ <--> {
»            datarate = 5Mbps; delay = 2ms;
        } <--> server.pppg++;
}`)] } },
  { n: 'Sending', h: 'First, push the bits out', html: 'The yellow ribbon is the packet itself. The client needs time to push it onto the wire: <b>transmission delay = size ÷ rate</b>. Headers count too. The 1024 bytes leave as 1054, after UDP adds 8, IPv4 20 and PPP 2.',
    n_: 'The 2-byte PPP header is what ns-3 models on this link.', o_: 'INET models a longer PPP frame, so its times come out a few microseconds later than these.',
    build: () => { const e = echo(5, 2, 1024, false); return { ...e, dur: 6, metrics: t => [['On the wire', '1054 B'], ['Bytes pushed out', Math.round(clamp(t / e.tx, 0, 1) * 1054)], ['Transmission delay', num(e.tx, 3) + ' ms']] }; },
    code: { n: ['first.cc', J(`
UdpEchoClientHelper echoClient(ifs.GetAddress(1), 9);
echoClient.SetAttribute("MaxPackets", UintegerValue(1));
»echoClient.SetAttribute("PacketSize", UintegerValue(1024));

// (1024 + 8 + 20 + 2) * 8 / 5 Mbps = 1.686 ms`)], o: ['omnetpp.ini', J(`
*.client.numApps = 1
*.client.app[0].typename = "UdpBasicApp"
*.client.app[0].destAddresses = "server"
*.client.app[0].destPort = 9
»*.client.app[0].messageLength = 1024B
*.client.app[0].sendInterval = 1s
*.client.app[0].startTime = 2s`)] } },
  { n: 'Travelling', h: 'Then wait for them to arrive', html: 'Every bit also needs 2 ms to cross: <b>propagation delay</b>. A packet has arrived when its <i>last</i> bit has, so the two delays add up: 1.686 + 2 = 3.686 ms.',
    build: () => { const e = echo(5, 2, 1024, false); return { ...e, dur: 6, metrics: t => [['Transmission', num(Math.min(t, e.tx), 3) + ' ms'], ['Propagation', num(clamp(t - e.tx, 0, 2), 3) + ' ms'], ['Arrives at', '2.003686 s']] }; },
    code: { n: ['output of ./ns3 run first', J(`
At time +2s client sent 1024 bytes to 10.1.1.2 port 9
»At time +2.00369s server received 1024 bytes from
»    10.1.1.1 port 49153`)], o: ['reading arrival time in C++', J(`
void Sink::handleMessage(cMessage *msg)
{
    // Arrival means the end of reception,
    // unless the gate is set to deliver immediately.
»    EV << "arrived at " << simTime() << "\\n";
    delete msg;
}`)] } },
  { n: 'Try it', h: 'Change the link', html: 'Find the two extremes. With a slow link the packet stretches across the whole wire. With a fast, long one it becomes a short pulse, and adding bandwidth no longer helps.',
    knobs: [{ id: 'rate', label: 'Data rate', opts: [1, 2, 5, 10, 100, 1000], val: 5, fmt: v => v >= 1000 ? '1 Gbps' : v + ' Mbps' }, { id: 'delay', label: 'Delay', opts: [.5, 1, 2, 5, 10, 20], val: 2, fmt: v => v + ' ms' }, { id: 'size', label: 'Payload', min: 64, max: 1440, step: 16, val: 1024, fmt: v => v + ' B' }],
    links: p => [{ a: 'cli', b: 'srv', label: `${p.rate >= 1000 ? '1 Gbps' : p.rate + ' Mbps'}, ${p.delay} ms` }],
    build: p => { const e = echo(p.rate, p.delay, p.size), share = Math.round(e.tx / e.one * 100); return { ...e, dur: 8, metrics: () => [['Transmission', num(e.tx, 3) + ' ms'], ['Propagation', num(p.delay, 1) + ' ms'], ['Round trip', num(e.one * 2, 3) + ' ms']], result: share > 65 ? `${share}% of the one-way delay is transmission. A faster link would help.` : share < 35 ? `Only ${share}% of the one-way delay is transmission. Distance dominates.` : `${share}% transmission, ${100 - share}% travel. Both matter here.` }; },
    code: { n: ['first.cc', p => J(`
»p2p.SetDeviceAttribute("DataRate", StringValue("${p.rate}Mbps"));
»p2p.SetChannelAttribute("Delay", StringValue("${p.delay}ms"));
»echoClient.SetAttribute("PacketSize", UintegerValue(${p.size}));`)], o: ['Net.ned and omnetpp.ini', p => J(`
client.pppg++ <--> {
»    datarate = ${p.rate}Mbps; delay = ${p.delay}ms;
} <--> server.pppg++;

// in omnetpp.ini
»*.client.app[0].messageLength = ${p.size}B`)] } },
  { n: 'Run it', h: 'Read what the simulator prints', html: 'Before you trust a simulator, predict a number and compare. Two crossings of 3.686 ms put the echo back at the client at 2.00737 s, and that is what the log says.',
    n_: 'LogComponentEnable switches on messages for one part of ns-3.', o_: 'Cmdenv runs without a window and prints to the terminal. Leave it out to open the graphical Qtenv.',
    build: () => { const e = echo(5, 2, 1024); return { ...e, dur: 8, metrics: t => [['Simulated time', num(2 + t / 1000, 6) + ' s']] }; },
    code: { n: ['terminal', J(`
$ cp examples/tutorial/first.cc scratch/
$ ./ns3 run scratch/first

At time +2s client sent 1024 bytes to 10.1.1.2 port 9
At time +2.00369s server received 1024 bytes from
    10.1.1.1 port 49153
At time +2.00369s server sent 1024 bytes to
    10.1.1.1 port 49153
»At time +2.00737s client received 1024 bytes from
»    10.1.1.2 port 9`)], o: ['terminal', J(`
# The network uses only INET's own modules,
# so there is no C++ of yours to compile.
$ cd inet && source setenv
$ cd ../mynet
# -n . adds your own folder to the ones inet searches
»$ inet -n . -u Cmdenv omnetpp.ini`)] } },
  { n: 'Check', h: 'Check yourself', html: '', build: () => ({ ...echo(5, 2, 1024), dur: 8 }),
    quiz: { q: 'The link is 1 Gbps with 50 ms of delay. You upgrade it to 10 Gbps. What happens to the round trip of a 1 kB packet?', opts: ['It becomes ten times shorter', 'It halves', 'It barely changes'], a: 2, why: 'At 1 Gbps the packet takes about 8 µs to send, against 50 ms to travel. Making 8 µs shorter cannot be noticed next to a 100 ms round trip.' } }
  ] },

/* ================= 4 ================= */
{ id: 'tictoc', ch: 'First simulations', title: 'Write your own protocol', sub: 'OMNeT++’s TicToc, grown from a single bounce to a protocol that survives loss.', min: 12,
  learn: ['Code that reacts to messages', 'Timers', 'Retransmission', 'Why the timeout value matters'],
  box: [-1, -1, 7, 1, 2.4],
  nodes: { tic: { k: 'box', x: 0, y: 0, c: 'violet', label: 'tic', side: 'b', info: ['A node running your own Application subclass.', 'A simple module: one C++ class with handleMessage().'] }, toc: { k: 'box', x: 6, y: 0, c: 'sky', label: 'toc', side: 'b', info: ['A node running the same Application subclass.', 'A second instance of the same simple module.'] } },
  links: [{ a: 'tic', b: 'toc', label: 'delay 400 ms' }],
  steps: [
  { n: 'Two players', h: 'Declare who takes part', html: 'Two modules, joined by a link, will bounce one message forever. First say what they are and how they connect; the behaviour comes next.',
    n_: 'ns-3 has no separate language for structure. You subclass Application and install it on nodes.', o_: 'Structure goes in a .ned file, behaviour in a .cc file. The class name links them.',
    build: () => ({ t0: 0, t1: 1, unit: 's', dur: 3, ev: [] }),
    code: { n: ['tictoc.h', J(`
»class TicToc : public Application
{
  public:
    void Setup(Ipv4Address peer, bool starts);

  private:
»    void StartApplication() override;
»    void HandleRead(Ptr<Socket> socket);
    void SendMsg();

    Ptr<Socket> m_socket;
    Ipv4Address m_peer;
    bool m_starts{false};
};`)], o: ['tictoc.ned', J(`
»simple Txc
{
    gates:
        input in;
        output out;
}

network TicToc
{
    submodules:
»        tic: Txc;
»        toc: Txc;
    connections:
        tic.out --> { delay = 400ms; } --> toc.in;
        tic.in <-- { delay = 400ms; } <-- toc.out;
}`)] } },
  { n: 'Reacting', h: 'When a message arrives, send it back', html: 'Protocol code never sits and waits. You write a function, and the simulator calls it when something arrives. Between calls the module does nothing.',
    n_: 'You hand the socket a callback. It runs each time data is ready to read.', o_: 'handleMessage() is called for every arrival. initialize() runs once, at time zero.',
    build: () => ({ t0: 0, t1: 3.4, unit: 's', dur: 8, ev: [0, .4, .8, 1.2, 1.6, 2, 2.4, 2.8, 3.2].map((t, k) => [t, (k % 2 ? 'toc' : 'tic') + ' sends']), pk: Array.from({ length: 9 }, (_, k) => ({ a: k % 2 ? 'toc' : 'tic', b: k % 2 ? 'tic' : 'toc', t: k * .4, prop: .4, label: 'tictocMsg' })), hot: Array.from({ length: 9 }, (_, k) => [k % 2 ? 'toc' : 'tic', k * .4, k * .4 + .12]), metrics: t => [['Bounces', Math.floor(t / .4 + 1e-9)]] }),
    code: { n: ['tictoc.cc', J(`
void TicToc::StartApplication()
{
    m_socket = Socket::CreateSocket(
        GetNode(), UdpSocketFactory::GetTypeId());
    m_socket->Bind(
        InetSocketAddress(Ipv4Address::GetAny(), 9));
    m_socket->Connect(InetSocketAddress(m_peer, 9));
»    m_socket->SetRecvCallback(
»        MakeCallback(&TicToc::HandleRead, this));
    if (m_starts)
        SendMsg();
}

void TicToc::HandleRead(Ptr<Socket> socket)
{
    Ptr<Packet> packet = socket->Recv();
»    SendMsg();
}

void TicToc::SendMsg()
{
    m_socket->Send(Create<Packet>(100));
}`)], o: ['txc.cc', J(`
class Txc : public cSimpleModule
{
  protected:
    void initialize() override;
    void handleMessage(cMessage *msg) override;
};
Define_Module(Txc);

void Txc::initialize()
{
    if (strcmp("tic", getName()) == 0)
        send(new cMessage("tictocMsg"), "out");
}

»void Txc::handleMessage(cMessage *msg)
{
»    send(msg, "out");
}`)] } },
  { n: 'Timers', h: 'Doing something later', html: 'Real devices take time to think. To act later, a module schedules an event for <b>itself</b>. The blue loop is that timer: it never touches the wire.',
    n_: 'Keep the EventId. You need it to cancel the timer.', o_: 'A self-message comes back through the same handleMessage(), so check which message you got.',
    build: () => { const pk = [], ev = [], hot = []; let t = 0; for (let k = 0; k < 5; k++) { const a = k % 2 ? 'toc' : 'tic', b = k % 2 ? 'tic' : 'toc', x = b === 'toc' ? 6 : 0; pk.push({ a, b, t, prop: .4, label: 'tictocMsg' }); ev.push([t, a + ' sends'], [t + .4, b + ' starts a 1 s timer']); pk.push({ path: [[x, 0, 1.1], [x - .9, 0, 1.9], [x, 0, 2.5], [x + .9, 0, 1.9], [x, 0, 1.1]], t: t + .4, prop: 1, c: 'ctl', label: 'timer' }); hot.push([b, t + .4, t + 1.4]); t += 1.4; } return { t0: 0, t1: t, unit: 's', dur: 11, pk, ev, hot }; },
    code: { n: ['tictoc.cc', J(`
// add to the class: EventId m_timer;
void TicToc::HandleRead(Ptr<Socket> socket)
{
    Ptr<Packet> packet = socket->Recv();
»    m_timer = Simulator::Schedule(
»        Seconds(1), &TicToc::SendMsg, this);
}`)], o: ['txc.cc', J(`
void Txc::handleMessage(cMessage *msg)
{
»    if (msg->isSelfMessage()) {
        // the timer went off
        send(new cMessage("tictocMsg"), "out");
        delete msg;
    }
    else {
        delete msg;
»        scheduleAfter(1, new cMessage("timer"));
    }
}`)] } },
  { n: 'Loss', h: 'One lost message ends the game', html: 'Now let toc lose some messages. The third one disappears, and since nothing else is scheduled, nothing will ever happen again. The run ends with an empty event list.',
    build: () => ({ t0: 0, t1: 4, unit: 's', dur: 8, pk: [0, 1, 2, 3, 4].map(k => ({ a: k % 2 ? 'toc' : 'tic', b: k % 2 ? 'tic' : 'toc', t: k * .4, prop: .4, label: k % 2 ? 'ack' : 'msg ' + (k / 2 + 1), c: k % 2 ? 'ack' : 'data', lost: k === 4 })), ev: [[0, 'tic sends msg 1'], [.8, 'tic sends msg 2'], [1.6, 'tic sends msg 3'], [1.82, 'msg 3 is lost'], [2.1, 'no events left']] }),
    code: { n: ['tictoc.cc', J(`
// add to the class:
//   Ptr<UniformRandomVariable> m_rng =
//       CreateObject<UniformRandomVariable>();
void TicToc::HandleRead(Ptr<Socket> socket)
{
    Ptr<Packet> packet = socket->Recv();
»    if (m_rng->GetValue(0, 1) < 0.1)
»        return;      // pretend it never arrived
    SendMsg();
}`)], o: ['toc.cc', J(`
void Toc::handleMessage(cMessage *msg)
{
»    if (uniform(0, 1) < 0.1) {
        EV << "\\"Losing\\" message\\n";
»        bubble("message lost");
        delete msg;
    }
    else {
        delete msg;
        send(new cMessage("ack"), "out");
    }
}`)] } },
  { n: 'Recovery', h: 'Resend when no answer comes', html: 'Tic now sets a timer with each message. An ack cancels it; silence lets it fire, and tic sends again. A round trip takes 0.8 s. Try a timeout <b>shorter</b> than that.',
    knobs: [{ id: 'loss', label: 'Loss', min: 0, max: .6, step: .1, val: .2, fmt: v => Math.round(v * 100) + '%' }, { id: 'to', label: 'Timeout', min: .5, max: 3, step: .1, val: 1, fmt: v => num(v, 1) + ' s' }],
    build: p => { const s = stopAndWait({ loss: p.loss, timeout: p.to }); return { t0: 0, t1: 12, unit: 's', dur: 22, pk: s.pk, ev: s.ev, metrics: t => [['Messages sent', s.pk.filter(k => k.a === 'tic' && k.t <= t).length], ['Lost', s.pk.filter(k => k.lost && k.t + .22 <= t).length], ['Arrived twice', s.late ? 'yes' : 'no']], result: p.to < .8 ? `Too eager: the timer beats the ack. Tic sent ${s.sent} messages in 12 s and the link is flooded with copies.` : `${s.good} messages delivered in 12 s using ${s.sent} transmissions.` }; },
    code: { n: ['tictoc.cc', p => J(`
// add to the class: EventId m_timeout;
void TicToc::SendMsg()
{
    m_socket->Send(Create<Packet>(100));
»    m_timeout = Simulator::Schedule(
»        Seconds(${num(p.to, 1)}), &TicToc::SendMsg, this);
}

void TicToc::HandleRead(Ptr<Socket> socket)
{
    Ptr<Packet> ack = socket->Recv();
»    Simulator::Cancel(m_timeout);
    SendMsg();       // next message
}`)], o: ['tic.cc', p => J(`
// the class holds cMessage *message, *timeoutEvent;
// write sendCopyOf() and generateNewMessage() yourself,
// or copy them from OMNeT++'s samples/tictoc/txc9.cc
void Tic::handleMessage(cMessage *msg)
{
    if (msg == timeoutEvent) {
»        sendCopyOf(message);
»        scheduleAt(simTime() + ${num(p.to, 1)}, timeoutEvent);
    }
    else {               // the ack arrived
        delete msg;
»        cancelEvent(timeoutEvent);
        delete message;
        message = generateNewMessage();
        sendCopyOf(message);
        scheduleAt(simTime() + ${num(p.to, 1)}, timeoutEvent);
    }
}`)] } },
  { n: 'Check', h: 'Check yourself', html: '', build: () => { const s = stopAndWait({ loss: .2, timeout: 1 }); return { t0: 0, t1: 12, unit: 's', dur: 22, pk: s.pk, ev: s.ev }; },
    quiz: { q: 'An ack arrives, but you forget to cancel the timer. What happens?', opts: ['Nothing, the ack already arrived', 'The timer fires anyway and sends a needless copy', 'The simulator cancels it for you'], a: 1, why: 'The event is still in the list, and the simulator runs everything in the list. Cancelling is your job: Simulator::Cancel in ns-3, cancelEvent in OMNeT++.' } }
  ] },

/* ================= 5 ================= */
{ id: 'queues', ch: 'Networks under load', title: 'When a queue fills', sub: 'Most delay and most loss in a wired network happen in one place. Open it up.', min: 10,
  learn: ['Why queues form', 'Delay below full load', 'Drops and drop-tail', 'ns-3’s second, hidden queue'],
  box: [-1, -1, 9.2, 3, 1.2],
  nodes: { src: { k: 'pc', x: 0, y: 0, label: 'source', info: ['A node running OnOffApplication over UDP.', 'A StandardHost running UdpBasicApp.'] }, r: { k: 'router', x: 4.2, y: 0, label: 'router', info: ['A node with two devices. The queue that matters belongs to the outgoing one.', 'A Router with two ppp interfaces. The queue that matters belongs to the outgoing one.'] }, dst: { k: 'server', x: 8.6, y: 0, label: 'sink', info: ['A node running PacketSink.', 'A StandardHost running UdpSink.'] }, q: trayOf(8) },
  links: [{ a: 'src', b: 'r', label: '100 Mbps', dy: 22 }, { a: 'r', b: 'dst', label: '5 Mbps', c: '#ffd23f', dy: 22 }],
  steps: [
  { n: 'A burst', h: 'Arriving faster than leaving', html: 'Six packets of 1000 bytes arrive close together. The outgoing link needs 1.6 ms for each, so the rest must wait. The tray is the router’s <b>queue</b>, and the packet at the right end leaves next.',
    build: () => queueTl(queueSim({ n: 6, burst: [1, 1.5, 2, 2.5, 3, 3.5], cap: 8 }), 8, 14, 9),
    code: { n: ['bottleneck.cc', J(`
PointToPointHelper access;
access.SetDeviceAttribute("DataRate", StringValue("100Mbps"));

PointToPointHelper bottleneck;
»bottleneck.SetDeviceAttribute("DataRate", StringValue("5Mbps"));
»bottleneck.SetQueue("ns3::DropTailQueue",
»                    "MaxSize", StringValue("8p"));`)], o: ['Net.ned and omnetpp.ini', J(`
source.pppg++ <--> { datarate = 100Mbps; } <--> router.pppg++;
»router.pppg++ <--> { datarate = 5Mbps; } <--> sink.pppg++;

// in omnetpp.ini
»*.router.ppp[1].queue.typename = "DropTailQueue"
»*.router.ppp[1].queue.packetCapacity = 8`)] } },
  { n: 'Full', h: 'No room left', html: 'The tray has eight places. A packet that finds them all taken is dropped, whatever it carries. This rule is called <b>drop-tail</b>.',
    n_: 'If this callback stays silent while packets go missing, a second queue is dropping them. Step 4 shows how to remove it.', o_: 'The queue module counts its own drops, so there is nothing to write in C++.',
    build: () => queueTl(queueSim({ n: 16, burst: Array.from({ length: 16 }, (_, k) => 1 + k * .55), cap: 8 }), 8, 28, 12),
    code: { n: ['bottleneck.cc', J(`
»void OnDrop(Ptr<const Packet> packet)
{
    std::cout << Simulator::Now().As(Time::MS)
              << " dropped " << packet->GetSize()
              << " bytes" << std::endl;
}

// after installing the bottleneck devices
»devices.Get(0)->TraceConnectWithoutContext(
»    "MacTxDrop", MakeCallback(&OnDrop));`)], o: ['omnetpp.ini', J(`
# Already measured by the queue module:
»**.queue.droppedPacketsQueueOverflow:count.scalar-recording = true
»**.queue.queueLength:vector.vector-recording = true`)] } },
  { n: 'Try it', h: 'How much load is too much?', html: 'Real traffic is uneven, so queues form even when the link is fast enough <i>on average</i>. Go from 50% to 90% and watch the delay. Then pass 100%.',
    knobs: [{ id: 'load', label: 'Load on the 5 Mbps link', min: .3, max: 1.5, step: .05, val: .9, fmt: v => Math.round(v * 100) + '%' }, { id: 'cap', label: 'Queue size', min: 2, max: 12, step: 1, val: 8, fmt: v => v + ' packets' }],
    nodes: p => ({ q: trayOf(p.cap) }),
    build: p => { const long = queueSim({ n: 40000, load: p.load, cap: p.cap, seed: 9 }); return { ...queueTl(queueSim({ n: 120, load: p.load, cap: p.cap, seed: 4, until: 58 }), p.cap, 60, 22), result: `Over 40,000 packets: ${num(long.delay, 1)} ms mean delay, ${num(long.loss * 100, 1)}% lost. An empty router takes 1.6 ms.` }; },
    code: { n: ['bottleneck.cc', p => J(`
OnOffHelper source("ns3::UdpSocketFactory",
                   InetSocketAddress(sinkAddress, 9));
source.SetAttribute("PacketSize", UintegerValue(1000));
»// on half the time, so the average is ${num(p.load * 5, 2)} Mbps
»source.SetAttribute("DataRate", StringValue("${num(p.load * 10, 2)}Mbps"));
source.SetAttribute("OnTime", StringValue(
    "ns3::ExponentialRandomVariable[Mean=0.01]"));
source.SetAttribute("OffTime", StringValue(
    "ns3::ExponentialRandomVariable[Mean=0.01]"));

bottleneck.SetQueue("ns3::DropTailQueue",
»                    "MaxSize", StringValue("${p.cap}p"));`)], o: ['omnetpp.ini', p => J(`
*.source.app[0].typename = "UdpBasicApp"
*.source.app[0].messageLength = 1000B
»# 1.6 ms per packet at 5 Mbps, divided by the load
»*.source.app[0].sendInterval = exponential(${num(1.6 / p.load, 3)}ms)
»*.router.ppp[1].queue.packetCapacity = ${p.cap}`)] },
    n_: 'This source switches on and off at random, so packets come in bursts. The animation spaces each packet at random, so its figures will differ from this script’s.', o_: 'sendInterval is volatile: a new random value is drawn for every packet.' },
  { n: 'The trap', h: 'The queue you did not ask for', html: 'You set the queue to 8 packets, yet ns-3 reports no drops and large delays. The reason: assigning an IP address also installs a <b>second queue</b> above the device, and it is much bigger.',
    n_: 'Ipv4AddressHelper::Assign adds this queue to any device that can tell the layer above to pause. Turn that signal off before installing the device and only the device queue remains.', o_: 'INET’s PppInterface has a single queue, holding 10,000 packets unless you say otherwise. It rarely drops, so set packetCapacity yourself.',
    nodes: () => ({ q: { ...trayOf(5), x: 5.3, label: 'device queue' }, q2: { ...trayOf(8), x: 1.5, label: 'traffic control', info: ['A queue disc from the traffic control layer (FqCoDel by default).', 'Not present in INET’s PppInterface by default.'] } }),
    build: () => { const s = queueSim({ n: 14, burst: Array.from({ length: 14 }, (_, k) => 1 + k * .6), cap: 99 }), tl = queueTl(s, 5, 26, 12), w = t => s.pk.filter(p => p.t <= t && p.s > t); return { ...tl, metrics: t => [['Device queue', Math.min(5, w(t).length) + ' of 5'], ['Traffic control', Math.max(0, w(t).length - 5)], ['Dropped', 0]], draw: (i, t, N) => w(t).slice(0, 13).map((p, k) => [p, k]).reverse().map(([p, k]) => { const q = traySlot(k < 5 ? N.q : N.q2, k < 5 ? k : k - 5); return i.prism(q[0], q[1], q[2], .36, .8, .34, k < 5 ? 'yellow' : 'sky'); }).join('') }; },
    code: { n: ['bottleneck.cc', J(`
// Must come before Install(). Assign() then adds no
// second queue, and the full device drops packets itself.
»bottleneck.DisableFlowControl();

NetDeviceContainer devices =
    bottleneck.Install(router, sink);`)], o: ['omnetpp.ini', J(`
# The default is 10000 packets
»**.ppp[*].queue.packetCapacity = 8`)] } },
  { n: 'Check', h: 'Check yourself', html: '', build: () => queueTl(queueSim({ n: 120, load: 1.1, cap: 8, seed: 4, until: 58 }), 8, 60, 22),
    quiz: { q: 'A link is overloaded at 120% for a long time. You make its queue ten times larger. What changes?', opts: ['Loss disappears', 'Loss stays about the same and delay grows', 'Both loss and delay go down'], a: 1, why: 'The link still carries only five sixths of what arrives, so about one packet in six must go. The larger queue only makes the survivors wait longer.' } }
  ] },

/* ================= 6 ================= */
{ id: 'wifi', ch: 'Networks under load', title: 'Wi-Fi: taking turns', sub: 'On a shared radio channel, the hard part is knowing when to speak.', min: 11,
  learn: ['A shared medium', 'Listen, wait, back off', 'The hidden terminal', 'When RTS/CTS pays off'],
  box: [-1.8, -2, 7.8, 4.4, .8], nodes: NEAR, links: [],
  steps: [
  { n: 'Broadcast', h: 'Everyone in range hears everything', html: 'There is no wire to choose. When A transmits, its signal spreads, and every station inside the dashed circle receives it, addressed or not.',
    n_: 'The channel object computes the loss to every other PHY and schedules a reception for each.', o_: 'A radioMedium module does the same job for the whole network. Every wireless INET network needs exactly one.',
    build: () => ({ t0: 0, t1: 3000, unit: 'µs', dur: 7, waves: [{ at: 'A', t: 200, d: 1200, r: R + 1.2, label: 'A sends' }, { at: 'B', t: 1416, d: 160, r: R + 1.2, c: 'ack', label: 'ACK' }], ev: [[200, 'A sends a frame to B'], [1400, 'frame ends'], [1416, 'B sends an ACK']], hot: [['B', 200, 1400], ['C', 200, 1400]] }),
    code: { n: ['wifi.cc', J(`
»YansWifiChannelHelper channel = YansWifiChannelHelper::Default();
YansWifiPhyHelper phy;
»phy.SetChannel(channel.Create());

WifiHelper wifi;
wifi.SetStandard(WIFI_STANDARD_80211a);

WifiMacHelper mac;
mac.SetType("ns3::AdhocWifiMac");
NetDeviceContainer devices = wifi.Install(phy, mac, nodes);`)], o: ['Wifi.ned', J(`
network Wifi
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
»        radioMedium: UnitDiskRadioMedium;
        hostA: AdhocHost;
        hostB: AdhocHost;
        hostC: AdhocHost;
}`)] } },
  { n: 'Backoff', h: 'Listen, then wait a random time', html: 'A and C both want to send while B is talking. If both started the moment B stopped, they would collide. So each picks a random number and counts down while the channel is quiet. A reaches zero first; C hears it and <b>pauses</b>.',
    build: () => { const S = 60, f = 700, end = f + 3 * S, A = t => t < f ? 3 : Math.max(0, 3 - Math.floor((t - f) / S)), fin = end + 900, C = t => t < f ? 7 : t < end ? 7 - Math.floor((t - f) / S) : t < fin ? 4 : Math.max(0, 4 - Math.floor((t - fin) / S)); return { t0: 0, t1: 2900, unit: 'µs', dur: 12, waves: [{ at: 'B', t: 0, d: 600, r: R + 1.2, label: 'B sends', c: 'ctl' }, { at: 'A', t: end, d: 800, r: R + 1.2, label: 'A sends' }, { at: 'C', t: fin + 4 * S, d: 800, r: R + 1.2, label: 'C sends' }], ev: [[0, 'B is sending, A and C wait'], [600, 'channel goes quiet'], [f, 'countdown starts'], [end, 'A reaches zero, C pauses at 4'], [fin, 'C resumes'], [fin + 4 * S, 'C reaches zero']], draw: (i, t) => [['A', A(t), end], ['C', C(t), fin + 4 * S]].map(([id, v, go]) => { if (t >= go) return ''; const n = NEAR[id], c = i.p(n.x, n.y, 1.5); return i.pill(c[0], c[1] - 16, 'wait ' + v, { mono: true, fs: i.small ? 13 : 16, fill: '#12332b', ink: '#ffd23f' }); }).join('') }; },
    n_: 'This is the MAC’s channel access function. The slots here are stretched about seven times so you can see them.', o_: 'INET keeps it in the mac.dcf submodule. The slots here are stretched about seven times so you can see them.',
    code: { n: ['what the MAC does', J(`
// Built into the Wi-Fi MAC. In outline:
»backoff = RandomInteger(0, cw);     // cw starts at 15
while (backoff > 0)
{
    if (ChannelIdleForOneSlot())
»        backoff--;
}
Transmit();
»// no ACK?  cw = min(2 * cw + 1, 1023), then again`)], o: ['what the MAC does', J(`
// Built into Ieee80211Mac, submodule dcf. In outline:
»backoff = intuniform(0, cw);        // cw starts at 15
while (backoff > 0) {
    if (channelIdleForOneSlot())
»        backoff--;
}
transmit();
»// no ACK?  cw = min(2 * cw + 1, 1023), then again`)] } },
  { n: 'Hidden', h: 'When listening does not help', html: 'Move A and C apart. B hears both, but they cannot hear each other: each circle stops short of the other station. C listens, hears silence, and transmits over A. At B both frames are ruined.', nodes: () => FAR,
    build: () => ({ t0: 0, t1: 2600, unit: 'µs', dur: 8, waves: [{ at: 'A', t: 100, d: 1500, r: R, label: 'A sends' }, { at: 'C', t: 800, d: 1500, r: R, label: 'C sends', c: 'bad' }], ev: [[100, 'A starts sending'], [800, 'C hears silence and starts too'], [1600, 'B could not read either frame']], draw: (i, t) => { if (t < 800 || t > 2300) return ''; const c = i.p(FAR.B.x, FAR.B.y, 1.75); return i.pill(c[0], c[1] - 18, 'collision', { fill: '#ff7a5c', fs: i.small ? 13 : 16 }); }, metrics: t => [['Channel at C', t < 800 ? 'sounds quiet' : 'sending'], ['Channel at B', t < 100 || t > 2300 ? 'quiet' : t < 800 || t > 1600 ? 'one signal' : 'two signals']] }),
    code: { n: ['hidden.cc', J(`
// needs #include "ns3/propagation-module.h"
// 200 dB of loss means "cannot hear"
Ptr<MatrixPropagationLossModel> loss =
    CreateObject<MatrixPropagationLossModel>();
»loss->SetDefaultLoss(200);
»loss->SetLoss(a->GetObject<MobilityModel>(),
»              b->GetObject<MobilityModel>(), 50);
»loss->SetLoss(c->GetObject<MobilityModel>(),
»              b->GetObject<MobilityModel>(), 50);
// nothing between a and c: they are hidden`)], o: ['omnetpp.ini', J(`
*.host*.wlan[*].radio.signalAnalogRepresentation = "unitDisk"
»*.host*.wlan[*].radio.transmitter.analogModel.communicationRange = 300m

# Hidden stations can start at the same instant.
# INET stops with an error unless you allow it.
»*.radioMedium.sameTransmissionStartTimeCheck = "ignore"

# A and C are 500 m apart, with B in the middle
»*.hostA.mobility.initialX = 0m
»*.hostB.mobility.initialX = 250m
»*.hostC.mobility.initialX = 500m
*.host*.mobility.initialY = 100m
*.host*.mobility.initialZ = 0m
*.host*.mobility.initFromDisplayString = false`)] } },
  { n: 'RTS/CTS', h: 'Ask first, and let B answer for you', html: 'A sends a short request. B replies “clear to send”, and C <b>does</b> hear B. The reply says how long the exchange will last, so C stays silent until it is over.', nodes: () => FAR,
    build: () => ({ t0: 0, t1: 2600, unit: 'µs', dur: 10, waves: [{ at: 'A', t: 100, d: 180, r: R, c: 'ctl', label: 'RTS' }, { at: 'B', t: 340, d: 180, r: R, c: 'ctl', label: 'CTS' }, { at: 'A', t: 580, d: 1400, r: R, label: 'data' }, { at: 'B', t: 2040, d: 180, r: R, c: 'ack', label: 'ACK' }], ev: [[100, 'A asks: request to send'], [340, 'B answers, and C hears it'], [580, 'A sends its data'], [2040, 'B acknowledges']], draw: (i, t) => { if (t < 520 || t > 2220) return ''; const c = i.p(FAR.C.x, FAR.C.y, 1.5); return i.pill(c[0], c[1] - 16, 'staying silent', { fill: '#a9d8ff' }); } }),
    code: { n: ['hidden.cc', J(`
// Frames larger than this are preceded by RTS/CTS
»Config::SetDefault(
»    "ns3::WifiRemoteStationManager::RtsCtsThreshold",
»    UintegerValue(100));`)], o: ['omnetpp.ini', J(`
# Frames larger than this are preceded by RTS/CTS
»*.host*.wlan[*].mac.dcf.rtsPolicy.rtsThreshold = 100B`)] } },
  { n: 'Try it', h: 'Is asking worth it?', html: 'RTS and CTS take time on the air as well. A and C both send as fast as they can, hidden from each other. Compare small frames with large ones, with the request on and off.', nodes: () => FAR,
    knobs: [{ id: 'bytes', label: 'Frame payload', min: 100, max: 2000, step: 100, val: 1500, fmt: v => v + ' B' }, { id: 'rts', label: 'RTS/CTS', opts: [0, 1], val: 0, fmt: v => v ? 'on' : 'off' }],
    build: p => { const h = hiddenSim({ ...p, until: 14000 }), on = hiddenSim({ bytes: p.bytes, rts: 1, until: 3e6 }).mbps, off = hiddenSim({ bytes: p.bytes, rts: 0, until: 3e6 }).mbps; return { t0: 0, t1: 14000, unit: 'µs', dur: 20, waves: h.log.map(e => ({ at: e.at, t: e.t, d: e.d, r: R, label: e.what, c: e.bad ? 'bad' : e.what === 'ACK' ? 'ack' : e.what === 'data' ? 'data' : 'ctl' })), ev: h.log.filter(e => e.bad).map(e => [e.t, `${e.at}: ${e.what} collides`]), metrics: () => [['RTS/CTS off', num(off, 1) + ' Mbps'], ['RTS/CTS on', num(on, 1) + ' Mbps']], result: Math.abs(on - off) < .15 ? 'About even at this size.' : on > off ? `Asking first wins by ${Math.round((on / off - 1) * 100)}%: a collision would waste a long frame.` : `Asking first costs ${Math.round((1 - on / off) * 100)}%: these frames are short, so collisions are cheap.` }; },
    n_: 'A simplified model at 6 Mbps, and kinder than the real thing: with 1500 B frames ns-3.49 carries 1.7 Mbps without the request and 5.0 Mbps with it. ns-3 ships a full version as examples/wireless/wifi-hidden-terminal.cc.', o_: 'A simplified model at 6 Mbps, and kinder than the real thing: with 1500 B frames INET 4.7 carries 2.0 Mbps without the request and 4.4 Mbps with it. INET ships a full version as the showcase wireless/hiddennode.',
    code: { n: ['hidden.cc', p => J(`
»UintegerValue threshold(${p.rts ? 100 : 65535});   // RTS/CTS ${p.rts ? 'on' : 'off'}
Config::SetDefault(
    "ns3::WifiRemoteStationManager::RtsCtsThreshold",
    threshold);

»onOff.SetAttribute("PacketSize", UintegerValue(${p.bytes}));`)], o: ['omnetpp.ini', p => J(`
»*.host*.wlan[*].mac.dcf.rtsPolicy.rtsThreshold = ${p.rts ? '100B' : '65535B'}
»*.host*.app[0].messageLength = ${p.bytes}B`)] } },
  { n: 'Check', h: 'Check yourself', html: '', nodes: () => FAR, build: () => ({ t0: 0, t1: 2600, unit: 'µs', dur: 10, waves: [{ at: 'A', t: 100, d: 180, r: R, c: 'ctl', label: 'RTS' }, { at: 'B', t: 340, d: 180, r: R, c: 'ctl', label: 'CTS' }, { at: 'A', t: 580, d: 1400, r: R, label: 'data' }, { at: 'B', t: 2040, d: 180, r: R, c: 'ack', label: 'ACK' }], ev: [] }),
    quiz: { q: 'Which message makes the hidden station C stay quiet?', opts: ['The RTS from A', 'The CTS from B', 'The data from A'], a: 1, why: 'C is out of A’s range, so it hears neither the RTS nor the data. It does hear B, and B’s CTS announces how long the channel will be busy.' } }
  ] },

/* ================= 7 ================= */
{ id: 'results', ch: 'Trustworthy results', title: 'Results you can defend', sub: 'One run is one roll of the dice. See how many rolls you need.', min: 9,
  learn: ['Recording measurements', 'Seeds and independent runs', 'Confidence intervals', 'Checking against theory'],
  box: [-4.4, -1, 4.4, 1, 3.6], nodes: {}, links: [],
  steps: [
  { n: 'One run', h: 'You ran it once', html: 'The router queue from before, at 85% load, with room for every packet. One run of 300 packets gives one average delay. It looks like an answer, but the packets arrived at random times. With other random times, what would it say?',
    build: () => runsTl(1, 300, false),
    code: { n: ['terminal', J(`
»$ ./ns3 run scratch/bottleneck
mean delay: ${num(queueSim({ n: 300, load: .85, cap: 1e9, seed: 1 }).delay)} ms

# (the number comes from this page's own model)`)], o: ['terminal', J(`
»$ ./bottleneck -u Cmdenv
mean delay: ${num(queueSim({ n: 300, load: .85, cap: 1e9, seed: 1 }).delay)} ms

# (the number comes from this page's own model)`)] } },
  { n: 'Measuring', h: 'Record without touching the model', html: 'Do not print from inside the protocol. Both simulators let a model <b>announce</b> that something happened, and let you decide outside the model who listens and what is saved.',
    n_: 'Trace sources are the announcements; your callback is the listener. FlowMonitor connects to the right ones and gives delay and loss per flow.', o_: 'A module emits a signal. @statistic in NED says what to compute from it, and results go to .sca and .vec files.',
    build: () => runsTl(1, 300, false),
    code: { n: ['bottleneck.cc', J(`
FlowMonitorHelper flowmon;
»Ptr<FlowMonitor> monitor = flowmon.InstallAll();

Simulator::Stop(Seconds(20));
Simulator::Run();

»for (const auto& [id, flow] : monitor->GetFlowStats())
{
    if (flow.rxPackets == 0)
        continue;
    std::cout << "flow " << id << " mean delay "
»              << flow.delaySum.GetSeconds() / flow.rxPackets
              << " s" << std::endl;
}`)], o: ['Sink.ned and Sink.cc', J(`
simple Sink
{
    parameters:
»        @signal[delay](type="simtime_t");
»        @statistic[delay](unit=s; record=mean,vector);
    gates:
        input in;
}

// Sink.cc, with simsignal_t delaySignal in the class and
// delaySignal = registerSignal("delay") in initialize()
void Sink::handleMessage(cMessage *msg)
{
»    emit(delaySignal, simTime() - msg->getCreationTime());
    delete msg;
}`)] } },
  { n: 'Repeat', h: 'Same network, other dice', html: 'Run it again with different random numbers and the answer moves, sometimes a lot. None of these runs is wrong. They are samples, and one of them alone says little.',
    n_: 'Keep the seed and change the run number. Run the same number twice and you get exactly the same result, which is how you reproduce a bug.', o_: 'repeat tells OMNeT++ to run the configuration that many times, with a different seed set each time.',
    build: () => runsTl(10, 300, false),
    code: { n: ['terminal', J(`
$ for run in $(seq 1 10); do
»    ./ns3 run "scratch/bottleneck --RngRun=$run"
  done

// or inside main(), before anything random:
»RngSeedManager::SetRun(run);`)], o: ['omnetpp.ini', J(`
[General]
network = Bottleneck
sim-time-limit = 20s
»repeat = 10

# then, from the terminal:
#   opp_runall ./bottleneck -u Cmdenv`)] } },
  { n: 'Try it', h: 'How sure are you?', html: 'The red band is the <b>95% confidence interval</b>: where the true mean probably lies, judging by the runs so far. The dashed line is the exact answer from queueing theory. Add runs, then lengthen them.',
    knobs: [{ id: 'runs', label: 'Number of runs', min: 2, max: 20, step: 1, val: 8, fmt: v => String(v) }, { id: 'pk', label: 'Packets per run', opts: [100, 300, 1000, 3000, 10000], val: 300, fmt: v => v.toLocaleString('en') }],
    build: p => { const t = runsTl(p.runs, p.pk, true), s = interval(t.v), tr = md1(.85, 1.6), inside = Math.abs(s.m - tr) <= s.h; return { ...t, result: `${num(s.m)} ± ${num(s.h)} ms. The exact answer, ${num(tr)} ms, is ${inside ? 'inside' : 'outside'} the band.${inside ? '' : ' That can happen: short runs start with an empty queue, and 95% is not 100%.'}` }; },
    box: p => { const w = Math.max(3, p.runs * .39 + .5); return [-w, -1, w, 1, 3.8]; },
    code: { n: ['analyse.py', p => J(`
import statistics as st
from scipy.stats import t

»# one mean delay per run, ${p.runs} runs
m = st.mean(delays)
»half = t.ppf(0.975, len(delays) - 1) \\
»       * st.stdev(delays) / len(delays) ** 0.5
print(f"{m:.2f} ± {half:.2f} ms")`)], o: ['analyse.py', p => J(`
from omnetpp.scave import results
from scipy.stats import t

results.set_inputs("results/*.sca")
df = results.get_scalars('name =~ "delay:mean"')
»x = df["value"]              # ${p.runs} runs
»half = t.ppf(0.975, len(x) - 1) * x.std() / len(x) ** 0.5
print(f"{x.mean():.5f} ± {half:.5f} s")`)] } },
  { n: 'Check', h: 'Check yourself', html: '', build: () => runsTl(10, 300, true),
    quiz: { q: 'Protocol X averages 6.1 ms and protocol Y 6.4 ms, one run each. Can you report that X is faster?', opts: ['Yes, 6.1 is less than 6.4', 'No. Repeat both with several runs and compare the intervals', 'Yes, if each run was long enough to look at'], a: 1, why: 'You saw runs of the same network differ by more than 0.3 ms. Without several runs you cannot tell a better protocol from luckier dice.' } }
  ] }
];

/* lesson 2: the layers of a host, revealed one step at a time */
(() => {
  const L = LESSONS.find(l => l.id === 'anatomy'), hosts = [['c', 0, 'l'], ['s', 7, 'r']], info = {
    node: ['Node: an empty computer that objects can be attached to.', 'A compound module. It has no code, only submodules inside it.'],
    dev: ['PointToPointNetDevice: the network card, with its data rate and queue.', 'The network interface, ppp[0] in an INET host.'],
    ip: ['Ipv4, UDP and TCP objects, aggregated onto the node by InternetStackHelper.', 'The ipv4, udp and tcp submodules of StandardHost.'],
    app: ['An Application: UdpEchoClient on the left, UdpEchoServer on the right.', 'app[0]: UdpBasicApp on the left, UdpEchoApp on the right.'] };
  const scene = k => { const N = {}; for (const [h, x, side] of hosts) { if (h === 's' && k < 1) continue; N[h + 'node'] = { k: 'slab', x, y: 0, r: 1.5, label: h === 'c' ? 'client' : 'server', side: 'b', info: info.node }; if (k >= 2) N[h + 'dev'] = { k: 'plate', x, y: 0, z: .42, w: 2, d: 2, h: .36, c: 'mint', label: 'device', side, info: info.dev }; if (k >= 4) N[h + 'ip'] = { k: 'plate', x, y: 0, z: 1.12, w: 1.8, d: 1.8, h: .42, c: 'sky', label: 'IP, UDP', side, info: info.ip }; if (k >= 5) N[h + 'app'] = { k: 'plate', x, y: 0, z: 1.9, w: 1.5, d: 1.5, h: .42, c: 'violet', label: 'application', side, info: info.app }; } return N; };
  const path = [[0, 0, 2.4], [0, 0, 1.6], [0, 0, .85], [1.4, 0, .5], [1.6, 0, .05], [5.4, 0, .05], [5.6, 0, .5], [7, 0, .85], [7, 0, 1.6], [7, 0, 2.4]];
  for (const s of L.steps) {
    s.nodes = () => scene(s.scene);
    s.links = () => s.scene >= 3 ? [{ a: 'cnode', b: 'snode', label: 'channel: 2 ms' }] : [];
    s.build = () => s.packet ? { t0: 0, t1: 6, unit: 'step', quiet: true, dur: 8, pk: [{ path, t: .2, prop: 5.4, label: 'message' }], ev: [[.2, 'application hands data to UDP'], [1, 'IP adds addresses, device gets the packet'], [1.9, 'bits cross the channel'], [4, 'server’s device receives'], [5.4, 'server application reads the data']] } : { t0: 0, t1: 1, unit: 'step', quiet: true, dur: 1.2, ev: [] };
  }
})();
