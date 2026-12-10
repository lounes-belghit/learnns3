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

int g_heard[3];
void Heard0(Ptr<Socket> s) { while (s->Recv()) g_heard[0]++; }
void Heard1(Ptr<Socket> s) { while (s->Recv()) g_heard[1]++; }
void Heard2(Ptr<Socket> s) { while (s->Recv()) g_heard[2]++; }

int main()
{
    NodeContainer nodes;
    nodes.Create(3);
//@ wifi-1-ns3
    MobilityHelper mobility;
    mobility.SetPositionAllocator("ns3::GridPositionAllocator", "DeltaX", DoubleValue(10), "GridWidth", UintegerValue(3));
    mobility.Install(nodes);
    InternetStackHelper stack;
    stack.SetIpv6StackInstall(false);
    stack.Install(nodes);
    Ipv4AddressHelper address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    address.Assign(devices);
    void (*heard[])(Ptr<Socket>) = {Heard0, Heard1, Heard2};
    std::vector<Ptr<Socket>> sockets;
    for (int i = 0; i < 3; i++)
    {
        sockets.push_back(Socket::CreateSocket(nodes.Get(i), UdpSocketFactory::GetTypeId()));
        sockets[i]->SetAllowBroadcast(true);
        sockets[i]->Bind(InetSocketAddress(Ipv4Address::GetAny(), 9));
        sockets[i]->SetRecvCallback(MakeCallback(heard[i]));
    }
    Simulator::Schedule(Seconds(1), [&] {
        sockets[0]->SendTo(Create<Packet>(100), 0, InetSocketAddress("10.1.1.255", 9));
    });
    Simulator::Stop(Seconds(2));
    Simulator::Run();
    std::cout << "heard A " << g_heard[0] << " B " << g_heard[1] << " C " << g_heard[2] << std::endl;
    Simulator::Destroy();
}
