#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/internet-module.h"
#include "ns3/mobility-module.h"
#include "ns3/network-module.h"
#include "ns3/propagation-module.h"
#include "ns3/wifi-module.h"
using namespace ns3;

static int g_rts = 0;
static double g_bytes[2] = {0, 0}; // received by B from A, from C
void OnRx(Ptr<const Packet> p, const Address& from)
{
    if (Simulator::Now() > Seconds(1))
        g_bytes[InetSocketAddress::ConvertFrom(from).GetIpv4() == Ipv4Address("10.1.1.1") ? 0 : 1] += p->GetSize();
}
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
    sink.Get(0)->TraceConnectWithoutContext("Rx", MakeCallback(&OnRx));
    // One packet each while the channel is quiet, so both learn B's address. Otherwise
    // C's ARP requests drown in A's traffic and C never sends. ns-3's own example does this too.
    UdpClientHelper hello(Ipv4Address("10.1.1.2"), 9);
    hello.SetAttribute("MaxPackets", UintegerValue(1));
    hello.Install(a).Start(Seconds(0.1));
    hello.Install(c).Start(Seconds(0.5));
    onOff.Install(a).Start(Seconds(1));
    onOff.Install(c).Start(Seconds(1));
    Simulator::Stop(Seconds(21));
    Simulator::Run();
    std::cout << "mbps " << (g_bytes[0] + g_bytes[1]) * 8 / 20e6 << " rts " << g_rts << " A " << g_bytes[0] * 8 / 20e6 << " C "
              << g_bytes[1] * 8 / 20e6 << std::endl;
    Simulator::Destroy();
}
