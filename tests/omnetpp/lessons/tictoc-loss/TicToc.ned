simple Tic { gates: input in; output out; }
simple Toc { gates: input in; output out; }
network TicToc
{
    submodules: tic: Tic; toc: Toc;
    connections:
        tic.out --> { delay = 400ms; } --> toc.in;
        tic.in <-- { delay = 400ms; } <-- toc.out;
}
