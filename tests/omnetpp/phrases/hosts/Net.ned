import inet.node.inet.StandardHost;
//@ omnetpp: IP addresses | swap Ipv4NetworkConfigurator (INET) => import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
network Net
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
        a: StandardHost;
        b: StandardHost;
//@ omnetpp: Create several
    connections:
//@ omnetpp: A wire
        host[0].pppg++ <--> { datarate = 1Mbps; } <--> host[1].pppg++;
}
