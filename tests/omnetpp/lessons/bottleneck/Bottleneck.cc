#include <omnetpp.h>
using namespace omnetpp;
// Random arrivals at 85% load, 1.6 ms to serve each: the page's own router queue.
class Source : public cSimpleModule
{
    void initialize() override { scheduleAfter(exponential(0.0016 / 0.85), new cMessage("next")); }
    void handleMessage(cMessage *msg) override { send(new cMessage("pk"), "out"); scheduleAfter(exponential(0.0016 / 0.85), msg); }
};
Define_Module(Source);
class Queue : public cSimpleModule
{
    simtime_t free;
    void handleMessage(cMessage *msg) override
    {
        if (free < simTime())
            free = simTime();
        free += 0.0016;
        sendDelayed(msg, free - simTime(), "out");
    }
};
Define_Module(Queue);
