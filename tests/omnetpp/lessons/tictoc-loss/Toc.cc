#include <omnetpp.h>
using namespace omnetpp;
class Toc : public cSimpleModule { void handleMessage(cMessage *msg) override; };
Define_Module(Toc);
//@ tictoc-4-omnetpp
