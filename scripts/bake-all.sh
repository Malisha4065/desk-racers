#!/bin/sh
# Rebuilds tracks and bakes their light, one job at a time. Slow: 3 to 5
# minutes per zone. Usage: scripts/bake-all.sh "track <id>" "light <scene> <zone>" ...
for job in "$@"; do
  set -- $job
  kind=$1; shift
  echo "$(date +%H:%M) $kind $*"
  timeout 1500 blender/run.sh "$kind.py" "$@" </dev/null 2>&1 | grep -aE 'LIGHT|rror|DONE|EXPORT'
done
echo ALL FINISHED
