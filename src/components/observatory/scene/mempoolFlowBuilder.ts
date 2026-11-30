import * as THREE from 'three';
import { OBS_COLORS } from './observatoryPalette';

export interface MempoolFlowController {
  group: THREE.Group;
  updateMetrics: (params: {
    txCount: number | null;
    vsizeBytes: number | null;
    vBytesPerSecond: number | null;
    fastestFee: number | null;
  }) => void;
  triggerBlockPulse: () => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

const MAX_MEMPOOL_PARTICLES = 1000;

interface ParticleSeed {
  tOffset: number;
  laneOffset: number;
  heightOffset: number;
  speedMul: number;
  feeTier: number; // 0..1
}

export function buildMempoolFlow(): MempoolFlowController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Stream curve sweeping from deep-left, arcing around Living Bitcoin & Globe, into Blockchain Flow right
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.5, -1.75, -3.2),
    new THREE.Vector3(-4.6, -1.05, -0.6),
    new THREE.Vector3(-1.4, -0.45, 1.35),
    new THREE.Vector3(1.5, -0.65, 1.15),
    new THREE.Vector3(4.2, -1.15, -0.45),
    new THREE.Vector3(8.8, -0.7, -4.2),
  ]);

  const particleGeo = new THREE.OctahedronGeometry(0.028, 0);
  const particleMat = new THREE.MeshBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const instanced = new THREE.InstancedMesh(particleGeo, particleMat, MAX_MEMPOOL_PARTICLES);
  disposables.push(particleGeo, particleMat);
  group.add(instanced);

  const seeds: ParticleSeed[] = [];
  const colGold = new THREE.Color(OBS_COLORS.gold);
  const colCyan = new THREE.Color(OBS_COLORS.cyan);
  const colWhite = new THREE.Color(OBS_COLORS.white);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < MAX_MEMPOOL_PARTICLES; i++) {
    const feeTier = ((i * 37) % 100) / 100;
    seeds.push({
      tOffset: i / MAX_MEMPOOL_PARTICLES,
      laneOffset: (((i * 97) % 200) / 100 - 1.0) * 0.72,
      heightOffset: (((i * 53) % 200) / 100 - 1.0) * 0.34,
      speedMul: 0.72 + ((i * 19) % 60) * 0.01,
      feeTier,
    });

    if (feeTier > 0.82) tmpColor.copy(colWhite);
    else if (feeTier > 0.42) tmpColor.copy(colGold);
    else tmpColor.copy(colCyan);
    instanced.setColorAt(i, tmpColor);
  }
  if (instanced.instanceColor) {
    instanced.instanceColor.needsUpdate = true;
  }

  let targetVisibleCount = 520;
  let currentVisibleCount = 520;
  let flowSpeed = 0.055;
  let feeScaleBoost = 1.0;
  let intakeSurge = 0;
  let phaseAccumulator = 0;

  const _pos = new THREE.Vector3();
  const _tangent = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _side = new THREE.Vector3();
  const _dummy = new THREE.Object3D();
  const _blockTarget = new THREE.Vector3(2.85, -1.35, 0.65);

  return {
    group,
    updateMetrics({ txCount, vsizeBytes, vBytesPerSecond, fastestFee }) {
      const vsizeMb = vsizeBytes !== null ? vsizeBytes / 1_000_000 : null;
      if (vsizeMb !== null) {
        // Map 1 MB..250 MB smoothly into 340..MAX_MEMPOOL_PARTICLES
        const ratio = THREE.MathUtils.clamp(Math.log10(1 + vsizeMb) / 2.4, 0.15, 1);
        targetVisibleCount = Math.round(280 + ratio * (MAX_MEMPOOL_PARTICLES - 280));
      } else if (txCount !== null) {
        const ratio = THREE.MathUtils.clamp(txCount / 120_000, 0.2, 1);
        targetVisibleCount = Math.round(280 + ratio * (MAX_MEMPOOL_PARTICLES - 280));
      }

      if (vBytesPerSecond !== null) {
        flowSpeed = 0.04 + THREE.MathUtils.clamp(vBytesPerSecond / 18_000, 0, 0.09);
      }

      if (fastestFee !== null) {
        feeScaleBoost = 0.92 + THREE.MathUtils.clamp(Math.log10(1 + fastestFee) * 0.24, 0, 0.55);
      }
    },
    triggerBlockPulse() {
      intakeSurge = 1.0;
    },
    update(elapsed: number, delta: number) {
      intakeSurge = Math.max(0, intakeSurge - delta * 0.62);
      currentVisibleCount = Math.round(
        THREE.MathUtils.lerp(currentVisibleCount, targetVisibleCount, Math.min(1, delta * 3)),
      );
      instanced.count = Math.max(180, Math.min(MAX_MEMPOOL_PARTICLES, currentVisibleCount));

      phaseAccumulator += delta * (flowSpeed + intakeSurge * 0.14);

      for (let i = 0; i < instanced.count; i++) {
        const s = seeds[i];
        const t = (s.tOffset + phaseAccumulator * s.speedMul) % 1.0;
        streamCurve.getPointAt(t, _pos);
        streamCurve.getTangentAt(t, _tangent);

        _side.crossVectors(_tangent, _up).normalize();
        const swirl = Math.sin(elapsed * 1.1 + i * 0.23) * 0.16;
        _pos.addScaledVector(_side, s.laneOffset + swirl);
        _pos.y += s.heightOffset + Math.cos(elapsed * 0.9 + i * 0.31) * 0.08;

        // During real new block event, leading ribbon particles pull toward newest block cube
        if (intakeSurge > 0.01 && t > 0.48 && t < 0.82) {
          const pull = intakeSurge * Math.sin(((t - 0.48) / 0.34) * Math.PI) * 0.52;
          _pos.lerp(_blockTarget, pull);
        }

        _dummy.position.copy(_pos);
        _dummy.lookAt(_pos.x + _tangent.x, _pos.y + _tangent.y, _pos.z + _tangent.z);
        const sizeBase = (0.65 + s.feeTier * 0.95) * feeScaleBoost * (1 + intakeSurge * 0.35);
        _dummy.scale.set(sizeBase * 0.85, sizeBase * 0.85, sizeBase * 2.4);
        _dummy.updateMatrix();
        instanced.setMatrixAt(i, _dummy.matrix);
      }
      instanced.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
