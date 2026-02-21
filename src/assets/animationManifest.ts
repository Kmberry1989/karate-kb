export type AnimationClipMeta = {
  id: string;
  sourceFbx: string;
  outputGlb: string;
  loop: boolean;
  cooldownMs?: number;
};

export const animationManifest: AnimationClipMeta[] = [
  { id: 'idle', sourceFbx: 'Idle.fbx', outputGlb: 'idle.glb', loop: true },
  { id: 'walk', sourceFbx: 'Walking (1).fbx', outputGlb: 'walk.glb', loop: true },
  { id: 'run', sourceFbx: 'Fast Run (1).fbx', outputGlb: 'run.glb', loop: true },
  { id: 'hit_reaction', sourceFbx: 'Hit Reaction.fbx', outputGlb: 'hit_reaction.glb', loop: false },
  { id: 'stunned', sourceFbx: 'Stunned (1).fbx', outputGlb: 'stunned.glb', loop: true },
  { id: 'knocked_out', sourceFbx: 'Knocked Out (1).fbx', outputGlb: 'knocked_out.glb', loop: false },
  { id: 'victory', sourceFbx: 'Victory.fbx', outputGlb: 'victory.glb', loop: false },
  { id: 'light_jab', sourceFbx: 'Punching (1).fbx', outputGlb: 'light_jab.glb', loop: false },
  { id: 'heavy_cross', sourceFbx: 'Cross Punch (1).fbx', outputGlb: 'heavy_cross.glb', loop: false },
  { id: 'launcher', sourceFbx: 'Surprise Uppercut.fbx', outputGlb: 'launcher.glb', loop: false },
  { id: 'sweep_kick', sourceFbx: 'Roundhouse Kick.fbx', outputGlb: 'sweep_kick.glb', loop: false },
  { id: 'flying_kick', sourceFbx: 'Flying Kick.fbx', outputGlb: 'flying_kick.glb', loop: false },
  { id: 'drop_kick', sourceFbx: 'Drop Kick.fbx', outputGlb: 'drop_kick.glb', loop: false },
  { id: 'hurricane', sourceFbx: 'Hurricane Kick.fbx', outputGlb: 'hurricane.glb', loop: false, cooldownMs: 6000 },
  { id: 'spin_flip_ultimate', sourceFbx: 'Spin Flip Kick.fbx', outputGlb: 'spin_flip_ultimate.glb', loop: false, cooldownMs: 10000 },
  { id: 'enemy_punch', sourceFbx: 'Punching (2).fbx', outputGlb: 'enemy_punch.glb', loop: false },
  { id: 'enemy_kick', sourceFbx: 'Kicking (2).fbx', outputGlb: 'enemy_kick.glb', loop: false }
];
