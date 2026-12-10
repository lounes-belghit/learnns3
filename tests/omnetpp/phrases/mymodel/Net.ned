simple Mod
{
    parameters:
        @signal[x];
//@ omnetpp: Listen to it
    gates: input in; output out;
}
network Net
{
    parameters: int n;
    submodules: a: Mod; b: Mod;
    connections: a.out --> { delay = 100ms; } --> b.in; b.out --> { delay = 100ms; } --> a.in;
}
