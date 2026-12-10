#!/usr/bin/env bash
# Usage: tests/ns3/smoke.sh <ns-3 folder>
# Runs ns-3's own first.cc, unmodified, then our smoke.cc. Fails if either is wrong.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
ns3=$(cd "${1:?give the ns-3 folder}" && pwd)
failed=0

# ::notice and ::error lines show up on the GitHub run page; newlines become %0A.
report() { echo "::$1 title=$2::$(tail -n 25 <<<"$3" | sed 's/%/%25/g' | sed ':a;N;$!ba;s/\n/%0A/g')"; }

cp "$ns3/examples/tutorial/first.cc" "$ns3/scratch/official-first.cc"
cp "$here/smoke.cc" "$ns3/scratch/smoke.cc"
cd "$ns3" || exit 1

out=$(./ns3 run official-first 2>&1); code=$?
echo "$out"
if [ $code -eq 0 ] \
  && grep -qF 'At time +2s client sent 1024 bytes to 10.1.1.2 port 9' <<<"$out" \
  && grep -qF 'At time +2.00369s server received 1024 bytes from 10.1.1.1' <<<"$out" \
  && grep -qF 'At time +2.00737s client received 1024 bytes from 10.1.1.2 port 9' <<<"$out"
then report notice "ns-3 first.cc passed" "$out"
else report error "ns-3 first.cc failed (exit $code)" "$out"; failed=1
fi

out=$(./ns3 run smoke 2>&1); code=$?
echo "$out"
if [ $code -eq 0 ] && grep -qF 'received 1, arrival 2003686400 ns' <<<"$out"
then report notice "ns-3 smoke.cc passed" "$out"
else report error "ns-3 smoke.cc failed (exit $code)" "$out"; failed=1
fi
exit $failed
