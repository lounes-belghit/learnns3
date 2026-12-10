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

void OnRx(Ptr<const Packet> p)
{
    std::cout << "arrival " << Simulator::Now().GetNanoSeconds() << " size " << p->GetSize() << std::endl;
}

int main()
{
//@ two-nodes-1-ns3
//@ anatomy-4-ns3
    UdpEchoServerHelper echoServer(9);
    ApplicationContainer srv = echoServer.Install(nodes.Get(1));
//@ two-nodes-2-ns3
    echoClient.Install(nodes.Get(0)).Start(Seconds(2));
    srv.Get(0)->TraceConnectWithoutContext("RxWithoutAddress", MakeCallback(&OnRx));
    Simulator::Stop(Seconds(10));
    Simulator::Run();
    Simulator::Destroy();
}
