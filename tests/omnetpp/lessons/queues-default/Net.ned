import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.StandardHost;
import inet.node.inet.Router;
network Net
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
        source: StandardHost;
        router: Router;
        sink: StandardHost;
    connections:
//@ queues-1-omnetpp | before // in omnetpp.ini
}
