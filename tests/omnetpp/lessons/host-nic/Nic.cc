#include <omnetpp.h>
using namespace omnetpp;
class Nic : public cSimpleModule
{
    void initialize() override
    {
        if (strcmp(getParentModule()->getName(), "client") == 0) {
            cPacket *pk = new cPacket("data");
            pk->setByteLength(1054);
            send(pk, "line$o");
        }
    }
    void handleMessage(cMessage *msg) override { EV << "arrived at " << simTime() << "\n"; delete msg; }
};
Define_Module(Nic);
