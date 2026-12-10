// Checks that INET works, using an answer we can work out by hand.
//
// One 1000-byte UDP packet crosses a 5 Mbps, 2 ms link. With the UDP (8), IPv4 (20)
// and INET's PPP (5 + 2) headers it is 1035 bytes: 1035 * 8 / 5 Mbps = 1.656 ms to
// send, plus 2 ms to travel. The end-to-end delay must be exactly 3.656 ms.
import inet.networklayer.configurator.ipv4.Ipv4NetworkConfigurator;
import inet.node.inet.StandardHost;
import ned.DatarateChannel;

network Smoke
{
    submodules:
        configurator: Ipv4NetworkConfigurator;
        a: StandardHost;
        b: StandardHost;
    connections:
        a.pppg++ <--> DatarateChannel { datarate = 5Mbps; delay = 2ms; } <--> b.pppg++;
}
