#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/flow-monitor-module.h"
#include "ns3/internet-module.h"
#include "ns3/mobility-module.h"
#include "ns3/network-module.h"
#include "ns3/point-to-point-module.h"
#include "ns3/traffic-control-module.h"
#include "ns3/wifi-module.h"
using namespace ns3;

namespace tic
{
//@ tictoc-1-ns3 | member EventId m_timeout;
//@ tictoc-2-ns3 | drop TicToc::HandleRead | drop TicToc::SendMsg
//@ tictoc-5-ns3
void TicToc::Setup(Ipv4Address peer, bool starts) { m_peer = peer; m_starts = starts; }
}
namespace toc
{
//@ tictoc-1-ns3 | member Ptr<UniformRandomVariable> m_rng = CreateObject<UniformRandomVariable>();
//@ tictoc-2-ns3 | drop TicToc::HandleRead
//@ tictoc-4-ns3
void TicToc::Setup(Ipv4Address peer, bool starts) { m_peer = peer; m_starts = starts; }
}

int g_tic = 0, g_toc = 0;
Time g_last;
void TicSent(Ptr<const Packet>) { g_tic++; g_last = Simulator::Now(); }
void TocSent(Ptr<const Packet>) { g_toc++; g_last = Simulator::Now(); }

template <typename Tic, typename Toc>
void Play(Time stop)
{
    NodeContainer nodes;
    nodes.Create(2);
    PointToPointHelper p2p;
    p2p.SetDeviceAttribute("DataRate", StringValue("1Gbps"));
    p2p.SetChannelAttribute("Delay", StringValue("400ms"));
    NetDeviceContainer devices = p2p.Install(nodes);
    InternetStackHelper stack;
    stack.SetIpv6StackInstall(false);
    stack.Install(nodes);
    Ipv4AddressHelper address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    Ipv4InterfaceContainer ifs = address.Assign(devices);
    Ptr<Tic> tic = CreateObject<Tic>();
    Ptr<Toc> toc = CreateObject<Toc>();
    tic->Setup(ifs.GetAddress(1), true);
    toc->Setup(ifs.GetAddress(0), false);
    nodes.Get(0)->AddApplication(tic);
    nodes.Get(1)->AddApplication(toc);
    devices.Get(0)->TraceConnectWithoutContext("MacTx", MakeCallback(&TicSent));
    devices.Get(1)->TraceConnectWithoutContext("MacTx", MakeCallback(&TocSent));
    Simulator::Stop(stop);
    Simulator::Run();
    std::cout << "tic sent " << g_tic << ", toc sent " << g_toc << ", last " << g_last.GetSeconds() << std::endl;
    Simulator::Destroy();
}

int main() { Play<tic::TicToc, toc::TicToc>(Seconds(60)); }
