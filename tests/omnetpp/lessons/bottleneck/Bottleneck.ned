simple Source { gates: output out; }
simple Queue { gates: input in; output out; }
network Bottleneck
{
    submodules: source: Source; queue: Queue; sink: Sink;
    connections: source.out --> queue.in; queue.out --> sink.in;
}
