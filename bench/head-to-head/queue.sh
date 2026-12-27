#!/bin/bash
# Sites one after another; the three tools of a site at the same time, so they meet the same conditions.
ROOT=${ROOT:-$HOME/rotoscoper-bench}
mkdir -p "$ROOT/logs"
n=1
for site in kaviyan afterscroll adrielmotion; do
  echo "$(date '+%F %T') start $site" >> "$ROOT/logs/queue.txt"
  "$ROOT/run.sh" $site link   ${n}101 &
  "$ROOT/run.sh" $site cloner ${n}102 &
  "$ROOT/run.sh" $site roto   ${n}103 &
  wait
  echo "$(date '+%F %T') done $site" >> "$ROOT/logs/queue.txt"
  n=$((n+1))
done
touch "$ROOT/logs/ALL_DONE"
