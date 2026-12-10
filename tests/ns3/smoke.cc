// Checks that the ns-3 build works, using an answer we can work out by hand.
//
// One 1024-byte UDP packet crosses a 5 Mbps, 2 ms link. With the UDP (8), IPv4 (20)
// and PPP (2) headers it is 1054 bytes: 1054 * 8 / 5 Mbps = 1.6864 ms to send, plus
// 2 ms to travel. Sent at 2 s, it must arrive at exactly 2.0036864 s.
#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/internet-module.h"
#include "ns3/network-module.h"
#include "ns3/point-to-point-module.h"

#include <iostream>

using namespace ns3;

static int g_received = 0;
static Time g_arrival;

static void
OnRx(Ptr<const Packet>)
{
    g_received++;
    g_arrival = Simulator::Now();
}

int
main()
{
    NodeContainer nodes;
    nodes.Create(2);

    PointToPointHelper link;
    link.SetDeviceAttribute("DataRate", StringValue("5Mbps"));
    link.SetChannelAttribute("Delay", StringValue("2ms"));
    NetDeviceContainer devices = link.Install(nodes);

    InternetStackHelper stack;
    stack.Install(nodes);
    Ipv4AddressHelper address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    Ipv4InterfaceContainer interfaces = address.Assign(devices);

    UdpEchoServerHelper server(9);
    ApplicationContainer serverApps = server.Install(nodes.Get(1));
    serverApps.Start(Seconds(1));
    serverApps.Get(0)->TraceConnectWithoutContext("RxWithoutAddress", MakeCallback(&OnRx));

    UdpEchoClientHelper client(interfaces.GetAddress(1), 9);
    client.SetAttribute("MaxPackets", UintegerValue(1));
    client.SetAttribute("PacketSize", UintegerValue(1024));
    ApplicationContainer clientApps = client.Install(nodes.Get(0));
    clientApps.Start(Seconds(2));

    Simulator::Stop(Seconds(10));
    Simulator::Run();
    Simulator::Destroy();

    const Time expected = NanoSeconds(2003686400);
    std::cout << "received " << g_received << ", arrival " << g_arrival.GetNanoSeconds()
              << " ns, expected " << expected.GetNanoSeconds() << " ns" << std::endl;
    return (g_received == 1 && g_arrival == expected) ? 0 : 1;
}
