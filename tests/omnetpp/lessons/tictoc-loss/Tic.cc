#include <omnetpp.h>
using namespace omnetpp;
class Tic : public cSimpleModule
{
    void initialize() override { send(new cMessage("msg"), "out"); }
    void handleMessage(cMessage *msg) override { delete msg; send(new cMessage("msg"), "out"); }
};
Define_Module(Tic);
