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

static int g_rts = 0;
void OnTx(Ptr<const Packet> p, Watt_u)
{
    WifiMacHeader h;
    p->PeekHeader(h);
    if (h.IsRts())
        g_rts++;
}

int main()
{
    NodeContainer nodes;
    nodes.Create(3);
    MobilityHelper mobility;
    mobility.Install(nodes);
    Ptr<Node> a = nodes.Get(0), b = nodes.Get(1), c = nodes.Get(2);
//@ wifi-3-ns3
    OnOffHelper onOff("ns3::UdpSocketFactory", InetSocketAddress(Ipv4Address("10.1.1.2"), 9));
    onOff.SetConstantRate(DataRate("12Mbps"));
    onOff.SetAttribute("PacketSize", UintegerValue(1500));
//@ wifi-4-ns3
    Ptr<YansWifiChannel> channel = CreateObject<YansWifiChannel>();
    channel->SetPropagationLossModel(loss);
    channel->SetPropagationDelayModel(CreateObject<ConstantSpeedPropagationDelayModel>());
    YansWifiPhyHelper phy;
    phy.SetChannel(channel);
    WifiHelper wifi;
    wifi.SetStandard(WIFI_STANDARD_80211a);
    wifi.SetRemoteStationManager("ns3::ConstantRateWifiManager", "DataMode", StringValue("OfdmRate6Mbps"), "ControlMode", StringValue("OfdmRate6Mbps"));
    WifiMacHelper mac;
    mac.SetType("ns3::AdhocWifiMac");
    NetDeviceContainer devices = wifi.Install(phy, mac, nodes);
    InternetStackHelper stack;
    stack.SetIpv6StackInstall(false);
    stack.Install(nodes);
    Ipv4AddressHelper address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    address.Assign(devices);
    for (uint32_t i = 0; i < 3; i++)
        DynamicCast<WifiNetDevice>(devices.Get(i))->GetPhy()->TraceConnectWithoutContext("PhyTxBegin", MakeCallback(&OnTx));
    PacketSinkHelper sinkHelper("ns3::UdpSocketFactory", InetSocketAddress(Ipv4Address::GetAny(), 9));
    ApplicationContainer sink = sinkHelper.Install(b);
    onOff.Install(a).Start(Seconds(1));
    onOff.Install(c).Start(Seconds(1.1));
    Simulator::Stop(Seconds(21));
    Simulator::Run();
    std::cout << "mbps " << DynamicCast<PacketSink>(sink.Get(0))->GetTotalRx() * 8 / 20e6 << " rts " << g_rts << std::endl;
    Simulator::Destroy();
}
