#include <omnetpp.h>
using namespace omnetpp;

//@ omnetpp: Your own protocol
{
    cMessage *never = nullptr;
    simsignal_t signal;
  protected:
//@ omnetpp: Runs at the start
//@ omnetpp: Runs on arrival
  public:
    ~Mod() { delete never; }
};
Define_Module(Mod);

void Mod::initialize()
{
    signal = registerSignal("x");
    if (strcmp(getName(), "a") != 0)
        return;
    {
        cMessage *msg = never = new cMessage("never");
//@ omnetpp: Do something later
//@ omnetpp: Cancel it
    }
    cMessage *msg = new cMessage("timer");
//@ omnetpp: Do something later
}

void Mod::handleMessage(cMessage *msg)
{
    int n = getParentModule()->par("n");
//@ omnetpp: Print a message
    double value =
//@ omnetpp: Random number
        ;
//@ omnetpp: Announce a measurement
    simtime_t now =
//@ omnetpp: Current time
        ;
    EV << "at " << now << "\n";
//@ omnetpp: Send
}
