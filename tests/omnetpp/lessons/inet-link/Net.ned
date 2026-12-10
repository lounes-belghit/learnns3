import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.StandardHost;
network Net
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
        client: StandardHost;
        server: StandardHost;
    connections:
//@ two-nodes-4-omnetpp | before // in omnetpp.ini
}
