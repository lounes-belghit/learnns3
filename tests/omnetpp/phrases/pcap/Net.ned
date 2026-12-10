import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.StandardHost;
network Net
{
    submodules: configurator: Ipv4NetworkConfigurator; host: StandardHost; peer: StandardHost;
    connections: host.pppg++ <--> { datarate = 5Mbps; delay = 2ms; } <--> peer.pppg++;
}
