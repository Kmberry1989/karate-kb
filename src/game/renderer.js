import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from '../vendor/three/examples/jsm/loaders/FBXLoader.js';
import { clone as skeletonClone } from '../vendor/three/examples/jsm/utils/SkeletonUtils.js';
import { animationManifest } from '../assets/animationManifest.js';
import { modelManifest } from '../assets/modelManifest.js';
import { ARENA_RADIUS } from './waves.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerpAngle(from, to, t) {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * t;
}

function buildAnimationUrl(sourceFbx) {
  return `assets/animation/${encodeURIComponent(sourceFbx)}`;
}

function normalizeTrackBindingName(trackName) {
  const propertyIdx = trackName.lastIndexOf('.');
  if (propertyIdx <= 0) return trackName;

  const targetName = trackName.slice(0, propertyIdx);
  const propertyPath = trackName.slice(propertyIdx);
  const strippedTarget = targetName
    .split('|')
    .pop()
    ?.split('/')
    .pop();

  if (!strippedTarget || strippedTarget === targetName) return trackName;
  return `${strippedTarget}${propertyPath}`;
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.enemyScreenTargets = [];
    this.actors = new Map();
    this.prototypes = new Map();
    this.animationLibrary = new Map();
    this.assetsReady = false;
    this.assetsError = null;
    this.lastRenderTimeSec = null;

    this.tempVector = new THREE.Vector3();
    this.cameraLookTarget = new THREE.Vector3(0, 1.2, 0);
    this.cameraGoal = new THREE.Vector3(0, 8.5, 10.8);

    this.setupScene();
    this.loadAssets();
    this.resize();
  }

  setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x15283f);
    this.scene.fog = new THREE.Fog(0x15283f, 22, 64);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 120);
    this.camera.position.set(0, 8.5, 10.8);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const hemisphere = new THREE.HemisphereLight(0x93b2ff, 0x223047, 0.9);
    this.scene.add(hemisphere);

    const key = new THREE.DirectionalLight(0xfff3d4, 1.35);
    key.position.set(7.5, 13, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 48;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x88b8ff, 0.35);
    rim.position.set(-9, 6, -7);
    this.scene.add(rim);

    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a324e,
      roughness: 0.92,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_RADIUS + 1, 72), floorMaterial);
    floor.receiveShadow = true;
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this.scene.add(floor);

    const border = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.1, ARENA_RADIUS + 0.14, 96),
      new THREE.MeshBasicMaterial({ color: 0xffcf79, transparent: true, opacity: 0.55 })
    );
    border.rotation.x = -Math.PI / 2;
    border.position.y = 0.01;
    this.scene.add(border);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS * 0.52 - 0.04, ARENA_RADIUS * 0.52 + 0.04, 80),
      new THREE.MeshBasicMaterial({ color: 0xa5c2e8, transparent: true, opacity: 0.14 })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.015;
    this.scene.add(innerRing);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS * 0.78 - 0.05, ARENA_RADIUS * 0.78 + 0.05, 90),
      new THREE.MeshBasicMaterial({ color: 0xa5c2e8, transparent: true, opacity: 0.12 })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.015;
    this.scene.add(outerRing);

    const grid = new THREE.GridHelper(ARENA_RADIUS * 2.2, 22, 0x456d9b, 0x33506f);
    grid.position.y = 0.02;
    grid.material.opacity = 0.14;
    grid.material.transparent = true;
    this.scene.add(grid);

    this.gltfLoader = new GLTFLoader();
    this.fbxLoader = new FBXLoader();
  }

  async loadAssets() {
    try {
      await this.loadPrototype(modelManifest.player.id, modelManifest.player.file, 2.18);
      for (const enemy of modelManifest.enemies) {
        await this.loadPrototype(enemy.id, enemy.file, 1.95);
      }
      await this.loadExternalAnimations();
      this.assetsReady = true;
    } catch (error) {
      this.assetsError = error;
      console.warn('3D model loading failed, using procedural placeholders.', error);
    }
  }

  async loadExternalAnimations() {
    await Promise.all(animationManifest.map(async (meta) => {
      try {
        const entry = await this.loadFbxAnimationClip(meta);
        if (entry) {
          this.animationLibrary.set(meta.id, entry);
        }
      } catch (error) {
        console.warn(`Failed to load animation clip ${meta.id} (${meta.sourceFbx})`, error);
      }
    }));
  }

  loadFbxAnimationClip(meta) {
    return new Promise((resolve, reject) => {
      this.fbxLoader.load(
        buildAnimationUrl(meta.sourceFbx),
        (fbxScene) => {
          const sourceClip = fbxScene?.animations?.[0];
          if (!sourceClip) {
            resolve(null);
            return;
          }

          const clip = sourceClip.clone();
          clip.name = meta.id;
          for (const track of clip.tracks) {
            track.name = normalizeTrackBindingName(track.name);
          }
          clip.resetDuration();

          resolve({
            id: meta.id,
            loop: meta.loop !== false,
            clip
          });
        },
        undefined,
        reject
      );
    });
  }

  loadPrototype(modelId, modelPath, targetHeight) {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        modelPath,
        (gltf) => {
          const root = gltf.scene || gltf.scenes?.[0];
          if (!root) {
            reject(new Error(`No scene in ${modelPath}`));
            return;
          }

          root.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = true;
            obj.receiveShadow = false;
            obj.frustumCulled = true;
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map((mat) => mat?.clone?.() || mat);
            } else if (obj.material?.clone) {
              obj.material = obj.material.clone();
            }
          });

          const clickHeight = this.normalizeModel(root, targetHeight);
          this.prototypes.set(modelId, {
            modelId,
            root,
            animations: gltf.animations || [],
            clickHeight
          });
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  normalizeModel(root, targetHeight) {
    root.rotation.x = -Math.PI / 2;
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Math.max(0.001, size.y);
    const scale = targetHeight / height;
    root.scale.setScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(root);
    root.position.y -= scaledBox.min.y;

    const finalBox = new THREE.Box3().setFromObject(root);
    const finalSize = new THREE.Vector3();
    finalBox.getSize(finalSize);
    return finalSize.y * 0.72;
  }

  collectMaterials(node) {
    const materials = [];
    node.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat.color && !mat.userData.baseColor) {
          mat.userData.baseColor = mat.color.clone();
        }
        materials.push(mat);
      }
    });
    return materials;
  }

  createFallbackRoot(colorHex) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 1.0, 5, 10),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.88, metalness: 0.04 })
    );
    body.position.y = 0.95;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff2d8, roughness: 0.85 })
    );
    head.position.y = 1.74;
    head.castShadow = true;
    group.add(head);

    return { root: group, clickHeight: 1.5, animations: [] };
  }

  createActor(entity, isPlayer) {
    const modelId = isPlayer ? modelManifest.player.id : entity.modelId;
    const prototype = this.prototypes.get(modelId);
    const tint = isPlayer ? '#dce8ff' : entity.tint;

    let template = prototype;
    let fallback = false;
    if (!template) {
      template = this.createFallbackRoot(tint);
      fallback = true;
    }

    const root = template.root?.isObject3D ? skeletonClone(template.root) : template.root;
    const group = new THREE.Group();
    group.add(root);

    const actor = {
      id: entity.id,
      modelId,
      group,
      root,
      fallback,
      clickHeight: template.clickHeight || 1.3,
      pulseOffset: Math.random() * Math.PI * 2,
      heading: 0,
      embeddedAnimations: template.animations || [],
      mixer: null,
      baseY: root.position.y,
      materials: this.collectMaterials(root),
      actionMap: new Map(),
      activeAction: null,
      activeClipId: null
    };

    if (!fallback) {
      actor.mixer = new THREE.AnimationMixer(root);
      this.setActorAnimation(actor, entity.animationClipId || 'idle');
    }

    this.scene.add(group);
    this.actors.set(entity.id, actor);
    return actor;
  }

  destroyActor(id) {
    const actor = this.actors.get(id);
    if (!actor) return;
    if (actor.mixer) {
      actor.mixer.stopAllAction();
      actor.mixer.uncacheRoot(actor.root);
    }
    this.scene.remove(actor.group);
    actor.group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry?.dispose?.();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => mat?.dispose?.());
      } else {
        obj.material?.dispose?.();
      }
    });
    this.actors.delete(id);
  }

  replaceFallbackActor(entity, isPlayer) {
    const existing = this.actors.get(entity.id);
    if (!existing || !existing.fallback) return existing;
    this.destroyActor(entity.id);
    return this.createActor(entity, isPlayer);
  }

  resolveClipEntry(actor, requestedClipId) {
    if (requestedClipId && this.animationLibrary.has(requestedClipId)) {
      return this.animationLibrary.get(requestedClipId);
    }

    if (requestedClipId && actor.embeddedAnimations?.length > 0) {
      const embedded = actor.embeddedAnimations.find((clip) => clip.name === requestedClipId);
      if (embedded) {
        return { id: requestedClipId, loop: true, clip: embedded };
      }
    }

    if (this.animationLibrary.has('idle')) {
      return this.animationLibrary.get('idle');
    }

    if (actor.embeddedAnimations?.length > 0) {
      const clip = actor.embeddedAnimations[0];
      return { id: clip.name || 'embedded_idle', loop: true, clip };
    }

    return null;
  }

  getActorAction(actor, clipEntry) {
    let action = actor.actionMap.get(clipEntry.id);
    if (action) return action;

    action = actor.mixer.clipAction(clipEntry.clip);
    actor.actionMap.set(clipEntry.id, action);
    return action;
  }

  configureActionLoop(action, shouldLoop) {
    if (shouldLoop) {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      return;
    }

    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }

  setActorAnimation(actor, requestedClipId) {
    if (!actor?.mixer) return;

    const clipEntry = this.resolveClipEntry(actor, requestedClipId);
    if (!clipEntry) return;
    if (actor.activeClipId === clipEntry.id && actor.activeAction) return;

    const nextAction = this.getActorAction(actor, clipEntry);
    this.configureActionLoop(nextAction, clipEntry.loop);

    const prevAction = actor.activeAction;
    actor.activeAction = nextAction;
    actor.activeClipId = clipEntry.id;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.setEffectiveTimeScale(1);
    nextAction.fadeIn(prevAction && prevAction !== nextAction ? 0.1 : 0.03);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(0.1);
    }
  }

  updateActorVisual(actor, entity, dtSec, simTime) {
    actor.group.position.set(entity.x, 0, entity.z);

    const moveVectorLen = Math.hypot(entity.vx || 0, entity.vz || 0);
    let targetHeading = actor.heading;
    if (entity.id === 'player') {
      if (Math.hypot(entity.facingX || 0, entity.facingZ || 0) > 0.001) {
        targetHeading = Math.atan2(entity.facingX, entity.facingZ);
      }
    } else if (moveVectorLen > 0.04) {
      targetHeading = Math.atan2(entity.vx, entity.vz);
    }

    actor.heading = targetHeading;
    actor.group.rotation.y = lerpAngle(actor.group.rotation.y, targetHeading, 0.26);

    if (actor.mixer) {
      this.setActorAnimation(actor, entity.animationClipId || 'idle');
      actor.mixer.update(dtSec);
      if (actor.activeAction) {
        actor.activeAction.timeScale = entity.animationClipId === 'run' ? 1.45 : 1.0;
      }
    } else {
      const bobAmount = moveVectorLen > 0.06 ? 0.03 : 0.014;
      actor.root.position.y = actor.baseY + Math.sin(simTime * 7 + actor.pulseOffset) * bobAmount;
    }

    const flashStrength = entity.hitFlashMs > 0 ? 0.62 : 0;
    for (const mat of actor.materials) {
      if (!mat || !mat.color || !mat.userData.baseColor) continue;
      mat.color.copy(mat.userData.baseColor).lerp(new THREE.Color(1, 0.48, 0.4), flashStrength);
      if (mat.emissive) {
        mat.emissive.setRGB(flashStrength * 0.75, flashStrength * 0.12, flashStrength * 0.08);
      }
    }
  }

  syncActors(state, dtSec) {
    const aliveIds = new Set();

    let playerActor = this.actors.get(state.player.id);
    if (!playerActor) {
      playerActor = this.createActor(state.player, true);
    } else if (this.assetsReady && playerActor.fallback) {
      playerActor = this.replaceFallbackActor(state.player, true);
    }
    aliveIds.add(state.player.id);
    this.updateActorVisual(playerActor, state.player, dtSec, state.timeSec);

    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      let actor = this.actors.get(enemy.id);
      if (!actor) {
        actor = this.createActor(enemy, false);
      } else if (this.assetsReady && actor.fallback) {
        actor = this.replaceFallbackActor(enemy, false);
      }
      aliveIds.add(enemy.id);
      this.updateActorVisual(actor, enemy, dtSec, state.timeSec);
    }

    for (const id of this.actors.keys()) {
      if (!aliveIds.has(id)) {
        this.destroyActor(id);
      }
    }
  }

  updateCamera(state) {
    const shakeScale = 0.028;
    this.cameraLookTarget.set(state.camera.x, 1.25, state.camera.z);

    this.cameraGoal.set(
      state.camera.x + state.cameraShake.x * shakeScale,
      8.5 + Math.abs(state.cameraShake.y) * 0.015,
      state.camera.z + 10.8 + state.cameraShake.y * shakeScale * 0.32
    );

    this.camera.position.lerp(this.cameraGoal, 0.22);
    this.camera.lookAt(this.cameraLookTarget);
  }

  updateEnemyScreenTargets(state) {
    this.enemyScreenTargets.length = 0;

    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const actor = this.actors.get(enemy.id);
      if (!actor) continue;

      this.tempVector.set(0, actor.clickHeight, 0);
      actor.group.localToWorld(this.tempVector);
      this.tempVector.project(this.camera);

      if (this.tempVector.z < -1 || this.tempVector.z > 1) continue;

      const x = (this.tempVector.x * 0.5 + 0.5) * this.width;
      const y = (-this.tempVector.y * 0.5 + 0.5) * this.height;
      const dist = this.camera.position.distanceTo(actor.group.position);
      const radius = clamp((220 / Math.max(1.2, dist)) * (this.height / 720), 26, 90);

      this.enemyScreenTargets.push({ id: enemy.id, x, y, radius });
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight || window.innerHeight));
    this.width = width;
    this.height = height;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  render(sim) {
    if (!this.renderer) return;

    const now = sim.state.timeSec;
    const dtSec = this.lastRenderTimeSec == null
      ? 1 / 60
      : clamp(now - this.lastRenderTimeSec, 1 / 120, 1 / 20);
    this.lastRenderTimeSec = now;

    this.syncActors(sim.state, dtSec);
    this.updateCamera(sim.state);
    this.updateEnemyScreenTargets(sim.state);

    this.renderer.render(this.scene, this.camera);
  }

  getEnemyScreenTargets() {
    return this.enemyScreenTargets;
  }
}
