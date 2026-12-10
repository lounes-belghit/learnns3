#include <omnetpp.h>
using namespace omnetpp;
class Tic : public cSimpleModule
{
    cMessage *message = nullptr, *timeoutEvent = nullptr;
    cMessage *generateNewMessage() { return new cMessage("msg"); }
    void sendCopyOf(cMessage *msg) { send(msg->dup(), "out"); }
    void initialize() override
    {
        timeoutEvent = new cMessage("timeout");
        message = generateNewMessage();
        sendCopyOf(message);
        scheduleAt(simTime() + 1, timeoutEvent);
    }
    void handleMessage(cMessage *msg) override;
  public:
    ~Tic() { cancelAndDelete(timeoutEvent); delete message; }
};
Define_Module(Tic);
//@ tictoc-5-omnetpp
