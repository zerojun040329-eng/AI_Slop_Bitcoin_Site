import * as THREE from 'three';
import type { ObservatoryBlock } from '../../../types/observatory';
import { OBS_COLORS } from './observatoryPalette';

export interface BlockchainFlowController {
  group: THREE.Group;
  hitTargets: THREE.Mesh[];
  updateBlocks: (blocks: ObservatoryBlock[], isNewBlockEvent: boolean) => void;
  getBlockByMesh: (mesh: THREE.Object3D) => ObservatoryBlock | null;
  setHoveredBlockHeight: (height: number | null) => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

const MAX_CHAIN_BLOCKS = 7;

interface BlockSlotVisual {
  container: THREE.Group;
  innerMesh: THREE.Mesh;
  innerMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  particles: THREE.Points;
  particleMat: THREE.PointsMaterial;
  hitMesh: THREE.Mesh;
  baseScale: number;
  targetPos: THREE.Vector3;
  blockData: ObservatoryBlock | null;
}

export function buildBlockchainFlow(glowTexture: THREE.Texture): BlockchainFlowController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitEdgesGeo = new THREE.EdgesGeometry(unitBoxGeo, 1);
  const hitBoxGeo = new THREE.BoxGeometry(1.18, 1.18, 1.18);
  disposables.push(unitBoxGeo, unitEdgesGeo, hitBoxGeo);

  // Shared particle geometry template inside each block cube
  const txDotCount = 42;
  const txPositions = new Float32Array(txDotCount * 3);
  for (let i = 0; i < txDotCount; i++) {
    txPositions[i * 3] = (((i * 71) % 100) / 100 - 0.5) * 0.72;
    txPositions[i * 3 + 1] = (((i * 113) % 100) / 100 - 0.5) * 0.72;
    txPositions[i * 3 + 2] = (((i * 157) % 100) / 100 - 0.5) * 0.72;
  }
  const txParticleGeo = new THREE.BufferGeometry();
  txParticleGeo.setAttribute('position', new THREE.BufferAttribute(txPositions, 3));
  disposables.push(txParticleGeo);

  const slots: BlockSlotVisual[] = [];
  const hitTargets: THREE.Mesh[] = [];

  // Perspective chain along mid-right space (matching reference composition)
  for (let i = 0; i < MAX_CHAIN_BLOCKS; i++) {
    const t = i / (MAX_CHAIN_BLOCKS - 1);
    const scale = THREE.MathUtils.lerp(0.86, 0.28, t);
    const targetPos = new THREE.Vector3(
      THREE.MathUtils.lerp(2.85, 6.75, t),
      THREE.MathUtils.lerp(-1.35, -0.45, t),
      THREE.MathUtils.lerp(0.65, -5.8, t),
    );

    const container = new THREE.Group();
    container.position.copy(targetPos);
    container.scale.setScalar(scale);
    container.rotation.set(0.22, -0.48, 0.04);

    const innerMat = new THREE.MeshStandardMaterial({
      color: OBS_COLORS.gold,
      emissive: new THREE.Color(OBS_COLORS.gold),
      emissiveIntensity: i === 0 ? 0.55 : 0.25,
      transparent: true,
      opacity: THREE.MathUtils.lerp(0.24, 0.08, t),
      roughness: 0.25,
      metalness: 0.6,
      depthWrite: false,
    });
    const innerMesh = new THREE.Mesh(unitBoxGeo, innerMat);
    container.add(innerMesh);

    const edgeMat = new THREE.LineBasicMaterial({
      color: i === 0 ? OBS_COLORS.white : OBS_COLORS.gold,
      transparent: true,
      opacity: THREE.MathUtils.lerp(0.95, 0.34, t),
      blending: THREE.AdditiveBlending,
    });
    container.add(new THREE.LineSegments(unitEdgesGeo, edgeMat));

    const particleMat = new THREE.PointsMaterial({
      size: 0.11,
      map: glowTexture,
      color: i === 0 ? OBS_COLORS.white : OBS_COLORS.gold,
      transparent: true,
      opacity: THREE.MathUtils.lerp(0.85, 0.3, t),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(txParticleGeo, particleMat);
    container.add(particles);

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitBoxGeo, hitMat);
    hitMesh.userData = { observatoryRole: 'block', slotIndex: i };
    container.add(hitMesh);
    hitTargets.push(hitMesh);

    disposables.push(innerMat, edgeMat, particleMat, hitMat);
    group.add(container);

    slots.push({
      container,
      innerMesh,
      innerMat,
      edgeMat,
      particles,
      particleMat,
      hitMesh,
      baseScale: scale,
      targetPos,
      blockData: null,
    });
  }

  // Connecting gold tether lines between consecutive blocks
  const tetherVerts = new Float32Array((MAX_CHAIN_BLOCKS - 1) * 6);
  const tetherGeo = new THREE.BufferGeometry();
  tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherVerts, 3));
  const tetherMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(tetherGeo, tetherMat);
  const tetherLines = new THREE.LineSegments(tetherGeo, tetherMat);
  group.add(tetherLines);

  // New-block shockwave ring at tip block position
  const forgeRingGeo = new THREE.RingGeometry(0.45, 0.62, 48);
  const forgeRingMat = new THREE.MeshBasicMaterial({
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(forgeRingGeo, forgeRingMat);
  const forgeRing = new THREE.Mesh(forgeRingGeo, forgeRingMat);
  forgeRing.position.copy(slots[0].targetPos);
  forgeRing.rotation.set(0.3, -0.45, 0);
  forgeRing.visible = false;
  group.add(forgeRing);

  let hoveredBlockHeight: number | null = null;
  let forgeAnimProgress = 1;
  let chainPulse = 0;

  return {
    group,
    hitTargets,
    updateBlocks(blocks: ObservatoryBlock[], isNewBlockEvent: boolean) {
      const count = Math.min(MAX_CHAIN_BLOCKS, blocks.length);
      for (let i = 0; i < MAX_CHAIN_BLOCKS; i++) {
        const slot = slots[i];
        slot.blockData = i < count ? blocks[i] : null;
        slot.container.visible = i < count || blocks.length === 0;
      }

      if (isNewBlockEvent && count > 0) {
        forgeAnimProgress = 0;
        chainPulse = 1.0;
        forgeRing.visible = true;
        // Shift blocks visually forward -> backward
        for (let i = 0; i < MAX_CHAIN_BLOCKS; i++) {
          if (i === 0) {
            slots[i].container.scale.setScalar(slots[i].baseScale * 0.25);
            slots[i].container.position.set(1.85, 0.15, 0.4);
          } else if (i - 1 < MAX_CHAIN_BLOCKS) {
            slots[i].container.position.copy(slots[i - 1].targetPos);
          }
        }
      }
    },
    getBlockByMesh(mesh: THREE.Object3D) {
      const idx = mesh.userData?.slotIndex;
      if (typeof idx !== 'number') return null;
      return slots[idx]?.blockData ?? null;
    },
    setHoveredBlockHeight(height: number | null) {
      hoveredBlockHeight = height;
    },
    update(elapsed: number, delta: number) {
      chainPulse = Math.max(0, chainPulse - delta * 0.65);
      if (forgeAnimProgress < 1) {
        forgeAnimProgress = Math.min(1, forgeAnimProgress + delta * 0.72);
        const eased = 1 - Math.pow(1 - forgeAnimProgress, 3);
        forgeRing.scale.setScalar(1 + eased * 3.1);
        forgeRingMat.opacity = (1 - forgeAnimProgress) * 0.85;
        if (forgeAnimProgress >= 1) {
          forgeRing.visible = false;
        }
      }

      const tetherAttr = tetherGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < MAX_CHAIN_BLOCKS; i++) {
        const slot = slots[i];
        const t = i / (MAX_CHAIN_BLOCKS - 1);
        const isHovered =
          hoveredBlockHeight !== null && slot.blockData?.height === hoveredBlockHeight;

        const floatY = Math.sin(elapsed * 0.85 + i * 0.75) * 0.045;
        const targetX = slot.targetPos.x;
        const targetY = slot.targetPos.y + floatY;
        const targetZ = slot.targetPos.z;

        slot.container.position.x = THREE.MathUtils.lerp(slot.container.position.x, targetX, Math.min(1, delta * 5.5));
        slot.container.position.y = THREE.MathUtils.lerp(slot.container.position.y, targetY, Math.min(1, delta * 5.5));
        slot.container.position.z = THREE.MathUtils.lerp(slot.container.position.z, targetZ, Math.min(1, delta * 5.5));

        const desiredScale = slot.baseScale * (isHovered ? 1.14 : 1.0) * (i === 0 ? 1 + chainPulse * 0.14 : 1);
        const curScale = THREE.MathUtils.lerp(slot.container.scale.x, desiredScale, Math.min(1, delta * 6.5));
        slot.container.scale.setScalar(curScale);

        slot.container.rotation.y = -0.48 + Math.sin(elapsed * 0.4 + i * 0.5) * 0.08;
        slot.particles.rotation.y += delta * (0.28 + (i === 0 ? 0.25 : 0));

        slot.innerMat.emissiveIntensity =
          (i === 0 ? 0.55 : 0.24) + chainPulse * 0.65 + (isHovered ? 0.5 : 0);
        slot.edgeMat.opacity = Math.min(
          1,
          THREE.MathUtils.lerp(0.92, 0.34, t) + chainPulse * 0.3 + (isHovered ? 0.35 : 0),
        );
        slot.edgeMat.color.setHex(i === 0 || isHovered ? OBS_COLORS.white : OBS_COLORS.gold);

        if (i < MAX_CHAIN_BLOCKS - 1) {
          const next = slots[i + 1];
          tetherAttr.setXYZ(i * 2, slot.container.position.x, slot.container.position.y, slot.container.position.z);
          tetherAttr.setXYZ(i * 2 + 1, next.container.position.x, next.container.position.y, next.container.position.z);
        }
      }
      tetherAttr.needsUpdate = true;
      tetherMat.opacity = 0.36 + chainPulse * 0.52;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
