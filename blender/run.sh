#!/bin/sh
# Runs one Blender script in background mode, for example: blender/run.sh car.py
# Uses "blender" if it is on the PATH, otherwise the Flatpak version.
here=$(cd "$(dirname "$0")" && pwd)
script=$1
shift
# Leaves some cores free, so long bakes do not overheat or slow the computer.
threads=${BLENDER_THREADS:-5}
if command -v blender >/dev/null 2>&1; then
  exec nice blender -t "$threads" -b --factory-startup --python-exit-code 1 -P "$here/$script" -- "$@"
fi
exec nice flatpak run --command=blender org.blender.Blender -t "$threads" -b --factory-startup --python-exit-code 1 -P "$here/$script" -- "$@"
