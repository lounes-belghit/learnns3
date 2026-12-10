#include "ns3/applications-module.h"
#include "ns3/core-module.h"
#include "ns3/flow-monitor-module.h"
#include "ns3/internet-module.h"
#include "ns3/network-module.h"
#include "ns3/point-to-point-module.h"
using namespace ns3;
NS_LOG_COMPONENT_DEFINE("Phrases");

#define SHOW(what, value) std::cout << what << "=" << (value) << std::endl

int g_received = 0;

//@ ns3: Your own protocol
{
  public:
    Ipv4Address peer;

  private:
//@ ns3: Runs at the start
    void HandleRead(Ptr<Socket> s)
    {
        while (s->Recv())
            g_received++;
    }
    Ptr<Socket> socket;
};

void App::StartApplication()
{
    socket = Socket::CreateSocket(GetNode(), UdpSocketFactory::GetTypeId());
    socket->Bind(InetSocketAddress(Ipv4Address::GetAny(), 9));
    socket->Connect(InetSocketAddress(peer, 9));
//@ ns3: Runs on arrival
//@ ns3: Send
}

namespace later
{
int got = 0;
double when = 0;
void Fn(int arg)
{
    got += arg;
    when = (
//@ ns3: Current time
        ).GetSeconds();
}
EventId Go(int arg)
{
    return
//@ ns3: Do something later
}
} // namespace later

namespace listen
{
int sent = 0;
void Fn(Ptr<const Packet>) { sent++; }
void Go(Ptr<Application> app)
{
    app->
//@ ns3: Listen to it
}
} // namespace listen

void Log(int n)
{
//@ ns3: Print a message
}

int main(int argc, char* argv[])
{
    std::string rate = "1Mbps";
    CommandLine cmd(__FILE__);
//@ ns3: Change without recompiling | before ./ns3 run
    cmd.Parse(argc, argv);
    SHOW("rate", rate);
    LogComponentEnable("Phrases", LOG_LEVEL_INFO);
    Log(3);
    {
        Ptr<UniformRandomVariable> keep;
//@ ns3: Random number
        ;
        SHOW("random", rv->GetValue(0, 1));
    }
    UintegerValue value(3);
//@ ns3: Set for everything | swap ns3::Type::Attr => ns3::UdpClient::MaxPackets
//@ ns3: Create several
    Ptr<
//@ ns3: A computer
        > node = n.Get(0);
    InternetStackHelper stack;
    stack.Install(n);
    PointToPointHelper p2p;
    NetDeviceContainer devices =
//@ ns3: A wire
    Ptr<
//@ ns3: A network card
        > dev = devices.Get(0);
//@ ns3: Set on one object
    DataRateValue set;
    dev->GetAttribute("DataRate", set);
    SHOW("devrate", set.Get());
//@ ns3: IP addresses
        address;
    address.SetBase("10.1.1.0", "255.255.255.0");
    Ipv4InterfaceContainer ifs = address.Assign(devices);
//@ ns3: Routing tables
    for (int i = 0; i < 2; i++)
    {
        Ptr<App> app = CreateObject<App>();
        app->peer = ifs.GetAddress(1 - i);
        n.Get(i)->AddApplication(app);
    }
    UdpServerHelper server(10);
    server.Install(n.Get(1));
    UdpClientHelper client(ifs.GetAddress(1), 10);
    ApplicationContainer clients = client.Install(node);
    listen::Go(clients.Get(0));
//@ ns3: Delay and loss per flow
        flows;
    Ptr<FlowMonitor> monitor = flows.InstallAll();
//@ ns3: Announce a measurement
        <int> announce;
    announce(1);
    later::Go(5);
    EventId eventId = Simulator::Schedule(Seconds(2), &later::Fn, 100);
//@ ns3: Cancel it
//@ ns3: Capture for Wireshark
//@ ns3: Set the end of the run
    Simulator::Schedule(Seconds(11), [] { SHOW("toolate", 1); });
    uint32_t seen = 0;
    Simulator::Schedule(Seconds(9), [&] { seen = monitor->GetFlowStats().size(); });
//@ ns3: Run it
    SHOW("later", later::got);
    SHOW("when", later::when);
    SHOW("sent", listen::sent);
    SHOW("received", g_received);
    SHOW("flows", seen);
}
