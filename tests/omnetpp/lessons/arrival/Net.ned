simple Source { gates: output out; }
simple Sink { gates: input in; }
network Net
{
    submodules: source: Source; sink: Sink;
    connections: source.out --> { datarate = 5Mbps; delay = 2ms; } --> sink.in;
}
