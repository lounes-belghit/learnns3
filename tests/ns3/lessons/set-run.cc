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

int main(int argc, char* argv[])
{
    uint64_t run = 0;
    CommandLine cmd(__FILE__);
    cmd.AddValue("run", "run number, set in the program", run);
    cmd.Parse(argc, argv);
    if (run)
    {
//@ results-3-ns3 | from RngSeedManager
    }
    std::cout << "value " << CreateObject<UniformRandomVariable>()->GetValue() << std::endl;
}
