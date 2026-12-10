#include "ns3/core-module.h"
using namespace ns3;

void Say(std::string what)
{
    std::cout << Simulator::Now().As(Time::S)
              << " " << what << std::endl;
}

//@ event-loop-4-ns3

int main()
{
    Simulator::Schedule(Seconds(10), &Say, "server stops");
    Simulator::Schedule(Seconds(1), &Say, "server starts");
    Simulator::Schedule(Seconds(2), &ClientStarts);
//@ event-loop-5-ns3
}
