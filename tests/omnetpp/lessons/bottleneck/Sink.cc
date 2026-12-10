#include <omnetpp.h>
using namespace omnetpp;
class Sink : public cSimpleModule
{
    simsignal_t delaySignal;
    void initialize() override { delaySignal = registerSignal("delay"); }
    void handleMessage(cMessage *msg) override;
};
Define_Module(Sink);
//@ results-2-omnetpp | after // delaySignal = registerSignal
