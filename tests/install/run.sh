#!/usr/bin/env bash
# Usage: tests/install/run.sh ns3|omnetpp
# Follows the site's install commands, as an ordinary user on a bare Ubuntu 24.04.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd); what=$1; dir=$(mktemp -d); chmod 755 "$dir"
if [ "$what" = ns3 ]; then
  packages="g++ cmake make python3 git ca-certificates"; title="ns-3 install"
  { echo 'set -e'; node "$here/commands.js" n; } > "$dir/steps.sh"
else
  packages="python3 python3-venv curl xz-utils ca-certificates sudo git"; title="OMNeT++ and INET install"
  # Nix, as its download page says; then the site's commands; then a network of our own in the shell they open.
  {
    echo 'set -e; export USER=me; mkdir -p ~/.config/nix'
    echo 'sh <(curl -L https://nixos.org/nix/install) --no-daemon --yes; . ~/.nix-profile/etc/profile.d/nix.sh'
    node "$here/commands.js" o | grep -v '^opp_env shell'
    echo "echo 'cd /work/net && mkdir /tmp/r && inet -n . -u Cmdenv --result-dir=/tmp/r omnetpp.ini && echo NETWORK-RAN' | $(node "$here/commands.js" o | grep '^opp_env shell')"
  } > "$dir/steps.sh"
  cp -r "$here/../omnetpp/smoke" "$dir/net"
fi
chmod -R a+rX "$dir"; cat "$dir/steps.sh"; start=$SECONDS
docker run --rm -v "$dir:/work:ro" ubuntu:24.04 bash -c "
  export DEBIAN_FRONTEND=noninteractive; apt-get update -q && apt-get install -yq --no-install-recommends $packages >/dev/null &&
  useradd -m me && { [ ! -d /etc/sudoers.d ] || echo 'me ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/me; } &&
  su - me -c 'bash /work/steps.sh'" 2>&1 | tee "$dir/log"; code=${PIPESTATUS[0]}
if [ "$what" = ns3 ]; then grep -q 'At time +2.00369s server received 1024 bytes' "$dir/log"; else grep -q '^NETWORK-RAN' "$dir/log"; fi; ok=$?
kind=error; [ $code -eq 0 ] && [ $ok -eq 0 ] && kind=notice
echo "::$kind title=$title $([ $kind = notice ] && echo passed || echo failed)::exit $code after $(((SECONDS - start) / 60)) minutes%0A$(tail -n 20 "$dir/log" | cut -c1-300 | tr -d '\r' | sed 's/%/%25/g' | sed ':a;N;$!ba;s/\n/%0A/g')"
[ $kind = notice ]
