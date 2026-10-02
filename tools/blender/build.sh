#!/usr/bin/env bash
# Rebuild the decal atlas and every static GLB: bash tools/blender/build.sh [scenery props pickups ...]
# BLENDER env overrides the Blender binary (default ~/Applications/blender-5.0.1-linux-x64/blender).
set -euo pipefail
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-$HOME/Applications/blender-5.0.1-linux-x64/blender}"
python3 tools/blender/atlas.py
targets=("$@")
[ ${#targets[@]} -eq 0 ] && targets=(scenery props pickups)
for t in "${targets[@]}"; do
  "$BLENDER" --background --python "tools/blender/$t.py" 2>&1 | grep -E "exported|Error|Traceback|line [0-9]+" || true
done
