/* Phrasebook: the same idea in both simulators, plus installation. */
const PHRASES = [
  ['Time and events', [
    ['Current time', 'Simulator::Now()', 'simTime()'],
    ['Do something later', 'Simulator::Schedule(Seconds(1), &Fn, arg);', 'scheduleAfter(1, msg);'],
    ['Cancel it', 'Simulator::Cancel(eventId);', 'cancelEvent(msg);'],
    ['Set the end of the run', 'Simulator::Stop(Seconds(10));', 'sim-time-limit = 10s'],
    ['Run it', 'Simulator::Run();\nSimulator::Destroy();', './mymodel -u Cmdenv']]],
  ['Structure', [
    ['A computer', 'Node', 'compound module, such as StandardHost (INET)'],
    ['Create several', 'NodeContainer n;\nn.Create(4);', 'host[4]: StandardHost;'],
    ['A network card', 'NetDevice', 'network interface, such as ppp[0] or wlan[0]'],
    ['A wire', 'p2p.Install(n.Get(0), n.Get(1));', 'a.pppg++ <--> { datarate = 5Mbps; delay = 2ms; } <--> b.pppg++;'],
    ['Where structure is written', 'in C++, inside main()', 'in .ned files'],
    ['IP addresses', 'Ipv4AddressHelper', 'Ipv4NetworkConfigurator (INET)'],
    ['Routing tables', 'Ipv4GlobalRoutingHelper::\n    PopulateRoutingTables();', 'filled in by Ipv4NetworkConfigurator']]],
  ['Behaviour', [
    ['Your own protocol', 'class App : public Application', 'class Mod : public cSimpleModule'],
    ['Runs at the start', 'void StartApplication() override;', 'void initialize() override;'],
    ['Runs on arrival', 'socket->SetRecvCallback(\n    MakeCallback(&App::HandleRead, this));', 'void handleMessage(cMessage *msg) override;'],
    ['Send', 'socket->Send(Create<Packet>(100));', 'send(msg, "out");'],
    ['Random number', 'auto rv = CreateObject<UniformRandomVariable>();\nrv->GetValue(0, 1)', 'uniform(0, 1)']]],
  ['Parameters', [
    ['Set on one object', 'dev->SetAttribute("DataRate",\n    StringValue("5Mbps"));', '*.host[0].app[0].messageLength = 100B'],
    ['Set for everything', 'Config::SetDefault("ns3::Type::Attr", value);', '**.packetCapacity = 10'],
    ['Change without recompiling', 'cmd.AddValue("rate", "Link rate", rate);\n./ns3 run "sim --rate=5Mbps"', 'edit omnetpp.ini'],
    ['Try several values', 'a shell loop over command-line values', '*.n = ${N=2,4,8}']]],
  ['Results', [
    ['Print a message', 'NS_LOG_INFO("got " << n);', 'EV << "got " << n << "\\n";'],
    ['Announce a measurement', 'TracedCallback', 'emit(signal, value);'],
    ['Listen to it', 'TraceConnectWithoutContext(\n    "Tx", MakeCallback(&Fn));', '@statistic[x](record=mean,vector);'],
    ['Delay and loss per flow', 'FlowMonitorHelper', 'UdpSink records endToEndDelay and\npacketReceived (INET)'],
    ['Capture for Wireshark', 'p2p.EnablePcapAll("name");', '*.host.numPcapRecorders = 1\n*.host.pcapRecorder[0].pcapFile =\n    "results/host.pcap"\n**.checksumMode = "computed"\n**.fcsMode = "computed"'],
    ['Next independent run', '--RngRun=2', 'repeat = 10']]]
];
const INSTALL = {
  n: ['ns-3.49 on Linux', `# Needs g++ 11, CMake 3.25, Python 3.10 (or newer),
# make or Ninja, and git
git clone https://gitlab.com/nsnam/ns-3-dev.git
cd ns-3-dev
git checkout -b my-ns-3.49 ns-3.49

./ns3 configure --enable-examples --enable-tests
./ns3 build
./ns3 run first`],
  o: ['OMNeT++ and INET on Linux', `# opp_env downloads matching versions of both
# and builds them. It needs Python 3 and the Nix
# package manager: https://nixos.org/download
python3 -m venv ~/opp && source ~/opp/bin/activate
pip install opp-env
mkdir workspace && cd workspace
opp_env init
opp_env install inet-latest

# open a shell where both are ready to use
# (in a new terminal, run the source command above first)
opp_env shell inet-latest`]
};
function phrasebookView(root) {
  page = 'phrasebook'; stage?.destroy(); stage = null; document.title = 'Phrasebook · Simbench';
  root.innerHTML = `<div class="book"><div class="head"><div><h1>Phrasebook</h1><p>Know how to say it in one simulator? Find it in the other.</p></div><label class="find">Search<input id="find" type="search" placeholder="timer, pcap, queue" autocomplete="off"></label></div><div id="rows"></div>
    <h2>Install</h2><div class="install">${codeBlock(...INSTALL.n)}${codeBlock(...INSTALL.o)}</div><p class="also">Official guides: <a href="https://www.nsnam.org/docs/tutorial/html/">ns-3 tutorial</a>, <a href="https://docs.omnetpp.org/tutorials/tictoc/">TicToc tutorial</a>, <a href="https://inet.omnetpp.org/docs/">INET documentation</a>.</p></div>`;
  const rows = q => { const f = PHRASES.map(([h, r]) => [h, r.filter(x => (h + ' ' + x.join(' ')).toLowerCase().includes(q))]).filter(x => x[1].length); $('#rows', root).innerHTML = f.map(([h, r]) => `<table><caption>${h}</caption><thead><tr><th scope="col">To say</th><th scope="col">ns-3</th><th scope="col">OMNeT++</th></tr></thead><tbody>${r.map(x => `<tr><th scope="row">${esc(x[0])}</th><td data-l="ns-3"><code>${esc(x[1])}</code></td><td data-l="OMNeT++"><code>${esc(x[2])}</code></td></tr>`).join('')}</tbody></table>`).join('') || `<p class="empty">Nothing matches “${esc(q)}”. Try a shorter word.</p>`; };
  $('#find', root).oninput = e => rows(e.target.value.trim().toLowerCase()); rows(''); learnView.relang = null;
}
