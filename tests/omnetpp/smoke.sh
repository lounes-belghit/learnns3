#!/usr/bin/env bash
# Usage: tests/omnetpp/smoke.sh <omnetpp folder> <inet folder>
# Runs OMNeT++'s own TicToc, INET's own hidden-node showcase (checked against the
# fingerprints INET records for it), then our one-packet network.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
omnetpp=$(cd "${1:?give the omnetpp folder}" && pwd)
inet=$(cd "${2:?give the inet folder}" && pwd)
set +u
source "$omnetpp/setenv" -q; source "$inet/setenv" -q
set -u
work=$(mktemp -d)
failed=0

# ::notice and ::error lines show up on the GitHub run page; newlines become %0A.
report() { echo "::$1 title=$2::$(tail -n "${4:-15}" <<<"$3" | sed 's/%/%25/g' | sed ':a;N;$!ba;s/\n/%0A/g')"; }

# 1. The message takes 100 ms each way, so by 10.05 s it must have arrived exactly
#    100 times, the last at t=10. (Event 101 is OMNeT++'s own end-of-simulation event.)
cp -r "$omnetpp/samples/tictoc" "$work/tictoc"
out=$(cd "$work/tictoc" && opp_makemake -f --deep && make -j4 MODE=release 2>&1 \
  && ./tictoc -u Cmdenv -c Tictoc1 --sim-time-limit=10.05s --cmdenv-express-mode=false 2>&1); code=$?
if [ $code -eq 0 ] && grep -qE '^\*\* Event #100 +t=10 +on tictocMsg ' <<<"$out" \
  && [ "$(grep -cE '^\*\* Event #.* on tictocMsg ' <<<"$out")" -eq 100 ]
then report notice "OMNeT++ TicToc passed" "$out" 10
else report error "OMNeT++ TicToc failed (exit $code)" "$out" 30; failed=1
fi

# 2. Fingerprints copied from INET's tests/fingerprint/showcases.csv.
for check in WallOnRtsOff=7912-bed4/tplx WallOnRtsOn=321b-f7f2/tplx; do
  config=${check%%=*}
  out=$(cd "$inet/showcases/wireless/hiddennode" && inet -u Cmdenv -f omnetpp.ini -c "$config" -r 0 \
    --fingerprint="${check#*=}" --result-dir="$work/hidden" \
    --vector-recording=false --scalar-recording=false 2>&1); code=$?
  if [ $code -eq 0 ] && grep -q 'Fingerprint successfully verified' <<<"$out"
  then report notice "INET hidden node $config passed" "$out" 6
  else report error "INET hidden node $config failed (exit $code)" "$out" 30; failed=1
  fi
done

# 3. Our network, then reading its results in Python.
cp -r "$here/smoke" "$work/smoke"
out=$(cd "$work/smoke" && opp_run -l "$inet/src/INET" -n ".:$inet/src" \
  -x "$(paste -sd ';' "$inet/.nedexclusions")" -u Cmdenv omnetpp.ini 2>&1 && python3 check.py 2>&1); code=$?
if [ $code -eq 0 ]
then report notice "INET one-packet network passed" "$out" 4
else report error "INET one-packet network failed (exit $code)" "$out" 30; failed=1
fi
rm -rf "$work"
exit $failed
