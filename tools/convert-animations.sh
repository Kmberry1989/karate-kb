#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANIM_SRC_DIR="$ROOT_DIR/assets/animation"
ANIM_OUT_DIR="$ROOT_DIR/assets/animation_glb"
BLENDER_BIN="${BLENDER_BIN:-blender}"

if ! command -v "$BLENDER_BIN" >/dev/null 2>&1; then
  echo "Blender executable not found: $BLENDER_BIN" >&2
  echo "Install Blender and optionally set BLENDER_BIN=/path/to/blender" >&2
  exit 1
fi

mkdir -p "$ANIM_OUT_DIR"

declare -a MAP=(
  "Idle.fbx:idle.glb"
  "Walking (1).fbx:walk.glb"
  "Fast Run (1).fbx:run.glb"
  "Hit Reaction.fbx:hit_reaction.glb"
  "Stunned (1).fbx:stunned.glb"
  "Knocked Out (1).fbx:knocked_out.glb"
  "Victory.fbx:victory.glb"
  "Punching (1).fbx:light_jab.glb"
  "Cross Punch (1).fbx:heavy_cross.glb"
  "Surprise Uppercut.fbx:launcher.glb"
  "Roundhouse Kick.fbx:sweep_kick.glb"
  "Flying Kick.fbx:flying_kick.glb"
  "Drop Kick.fbx:drop_kick.glb"
  "Hurricane Kick.fbx:hurricane.glb"
  "Spin Flip Kick.fbx:spin_flip_ultimate.glb"
  "Punching (2).fbx:enemy_punch.glb"
  "Kicking (2).fbx:enemy_kick.glb"
)

for item in "${MAP[@]}"; do
  src_name="${item%%:*}"
  out_name="${item##*:}"
  src_path="$ANIM_SRC_DIR/$src_name"
  out_path="$ANIM_OUT_DIR/$out_name"

  if [[ ! -f "$src_path" ]]; then
    echo "Missing source animation: $src_path" >&2
    exit 1
  fi

  echo "Converting $src_name -> $out_name"
  "$BLENDER_BIN" --background --python "$ROOT_DIR/tools/convert_fbx_to_glb.py" -- \
    --input "$src_path" \
    --output "$out_path"

done

echo "Done. Converted clips are in $ANIM_OUT_DIR"
