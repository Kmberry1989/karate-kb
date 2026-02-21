"""Blender CLI helper to convert a single FBX clip to GLB.

Usage:
  blender --background --python tools/convert_fbx_to_glb.py -- \
    --input assets/animation/Idle.fbx --output assets/animation_glb/idle.glb
"""

import argparse
import os
import sys

import bpy


def parse_args(argv):
    if '--' not in argv:
        raise SystemExit('Expected Blender args after --')
    extra = argv[argv.index('--') + 1 :]
    parser = argparse.ArgumentParser(description='Convert FBX animation to GLB')
    parser.add_argument('--input', required=True, help='Source FBX path')
    parser.add_argument('--output', required=True, help='Output GLB path')
    return parser.parse_args(extra)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def convert(input_path: str, output_path: str):
    reset_scene()
    bpy.ops.import_scene.fbx(filepath=input_path, automatic_bone_orientation=True)

    armatures = [obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE']
    if not armatures:
        raise RuntimeError(f'No armature found in {input_path}')

    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format='GLB',
        export_animations=True,
        export_apply=True,
        export_force_sampling=True,
        export_lights=False,
        export_cameras=False,
        export_texcoords=False,
        export_normals=True,
        export_draco_mesh_compression_enable=False,
    )


def main(argv):
    args = parse_args(argv)
    convert(args.input, args.output)
    print(f'Converted {args.input} -> {args.output}')


if __name__ == '__main__':
    main(sys.argv)
