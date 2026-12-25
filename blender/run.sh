#!/bin/sh
# Runs one Blender script in background mode, for example: blender/run.sh car.py
# Uses "blender" if it is on the PATH, otherwise the Flatpak version.
here=$(cd "$(dirname "$0")" && pwd)
script=$1
shift
if command -v blender >/dev/null 2>&1; then
  exec blender -b --factory-startup --python-exit-code 1 -P "$here/$script" -- "$@"
fi
exec flatpak run --command=blender org.blender.Blender -b --factory-startup --python-exit-code 1 -P "$here/$script" -- "$@"
