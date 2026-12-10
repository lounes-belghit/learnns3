#include <omnetpp.h>
using namespace omnetpp;
class Source : public cSimpleModule
{
    void initialize() override { cPacket *pk = new cPacket("data"); pk->setByteLength(1054); send(pk, "out"); }
};
Define_Module(Source);
class Sink : public cSimpleModule { void handleMessage(cMessage *msg) override; };
Define_Module(Sink);
//@ two-nodes-3-omnetpp
