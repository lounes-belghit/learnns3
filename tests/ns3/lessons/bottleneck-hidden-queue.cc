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

//@ queues-2-ns3 | before // after installing

static int g_drops = 0;
void CountDrop(Ptr<const Packet>) { g_drops++; }

int main(int argc, char* argv[])
{
    CommandLine cmd(__FILE__);
    cmd.Parse(argc, argv);
    NodeContainer n;
    n.Create(3);
//@ queues-1-ns3
    Ipv4Address sinkAddress("10.1.2.2");
//@ queues-3-ns3
    NetDeviceContainer accessDevices = access.Install(n.Get(0), n.Get(1));
    NetDeviceContainer devices = bottleneck.Install(n.Get(1), n.Get(2));
//@ queues-2-ns3 | from // after installing
    devices.Get(0)->TraceConnectWithoutContext("MacTxDrop", MakeCallback(&CountDrop));
    InternetStackHelper stack;
    stack.Install(n);
    Ipv4AddressHelper address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    address.Assign(accessDevices);
    address.SetBase("10.1.2.0", "255.255.255.0");
//@ queues-4-ns3 | before // Assign() installed
    Ipv4GlobalRoutingHelper::PopulateRoutingTables();
    PacketSinkHelper sink("ns3::UdpSocketFactory", InetSocketAddress(Ipv4Address::GetAny(), 9));
    sink.Install(n.Get(2));
    source.Install(n.Get(0));
//@ results-2-ns3
    for (const auto& [id, flow] : monitor->GetFlowStats())
        std::cout << "stats tx " << flow.txPackets << " rx " << flow.rxPackets << " drops " << g_drops << " delay "
                  << flow.delaySum.GetSeconds() / flow.rxPackets * 1e3 << " mbps " << flow.txBytes * 8 / 20e6
                  << std::endl;
    Simulator::Destroy();
}
