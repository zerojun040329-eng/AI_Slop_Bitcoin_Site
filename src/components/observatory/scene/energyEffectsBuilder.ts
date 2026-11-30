import * as THREE from 'three';
import { OBS_COLORS } from './observatoryPalette';

export interface EnergyEffectsController {
  group: THREE.Group;
  triggerBlockPulse: () => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

export function buildEnergyEffects(glowTexture: THREE.Texture): EnergyEffectsController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Vertical Energy Beam connecting Globe Apex (0, -1.12, -0.32) -> Living Bitcoin Core (0, 1.48, 0)
  const beamGeo = new THREE.CylinderGeometry(0.032, 0.085, 2.75, 16, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uGold: { value: new THREE.Color(OBS_COLORS.gold) },
      uCyan: { value: new THREE.Color(OBS_COLORS.cyan) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uGold;
      uniform vec3 uCyan;
      varying vec2 vUv;
      void main() {
        float verticalFade = sin(vUv.y * 3.14159265);
        float surge = 0.55 + 0.45 * sin(vUv.y * 16.0 - uTime * 4.2);
        vec3 col = mix(uCyan, uGold, smoothstep(0.15, 0.78, vUv.y));
        float alpha = pow(verticalFade, 1.2) * (0.28 + surge * 0.24 + uPulse * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(beamGeo, beamMat);

  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(0, 0.16, -0.15);
  beamMesh.rotation.x = 0.11;
  group.add(beamMesh);

  // Bright flare where beam anchors into globe apex
  const apexFlareMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(apexFlareMat);
  const apexFlare = new THREE.Sprite(apexFlareMat);
  apexFlare.position.set(0, -1.08, -0.31);
  apexFlare.scale.set(2.1, 1.05, 1);
  group.add(apexFlare);

  // Rising energy sparks along vertical bridge
  const sparkCount = 44;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkOffsets = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkOffsets[i] = i / sparkCount;
    const angle = i * 2.39996;
    const r = 0.04 + (i % 5) * 0.025;
    sparkPos[i * 3] = Math.cos(angle) * r;
    sparkPos[i * 3 + 1] = -1.1 + sparkOffsets[i] * 2.5;
    sparkPos[i * 3 + 2] = -0.3 + sparkOffsets[i] * 0.3 + Math.sin(angle) * r;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.09,
    map: glowTexture,
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(sparkGeo, sparkMat);
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparks);

  // 2. Sparse Deep-Space Star & Ambient Data Dust Field (preserving #05070B negative space)
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  const starCols = new Float32Array(starCount * 3);
  const colWhite = new THREE.Color(OBS_COLORS.white);
  const colGold = new THREE.Color(OBS_COLORS.gold);
  const colCyan = new THREE.Color(OBS_COLORS.cyan);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    // Deterministic Fibonacci-like volumetric scatter outside central focal sphere
    const u = ((i * 73) % 1000) / 1000;
    const v = ((i * 197) % 1000) / 1000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = 11 + ((i * 29) % 18);
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi) * 0.62;
    starPos[i * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) - 1.5;

    if (i % 7 === 0) tmpCol.copy(colGold);
    else if (i % 11 === 0) tmpCol.copy(colCyan);
    else tmpCol.copy(colWhite);

    starCols[i * 3] = tmpCol.r;
    starCols[i * 3 + 1] = tmpCol.g;
    starCols[i * 3 + 2] = tmpCol.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.11,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(starGeo, starMat);
  const starField = new THREE.Points(starGeo, starMat);
  group.add(starField);

  let pulseLevel = 0;

  return {
    group,
    triggerBlockPulse() {
      pulseLevel = 1.0;
    },
    update(elapsed: number, delta: number) {
      pulseLevel = Math.max(0, pulseLevel - delta * 0.58);
      beamMat.uniforms.uTime.value = elapsed;
      beamMat.uniforms.uPulse.value = pulseLevel;

      const flarePulse = 1 + Math.sin(elapsed * 2.4) * 0.08 + pulseLevel * 0.65;
      apexFlare.scale.set(2.1 * flarePulse, 1.05 * flarePulse, 1);
      apexFlareMat.opacity = 0.7 + pulseLevel * 0.3;

      const posAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        const progress = (sparkOffsets[i] + elapsed * (0.28 + pulseLevel * 0.45)) % 1.0;
        const y = -1.08 + progress * 2.52;
        const z = -0.3 + progress * 0.3;
        const angle = i * 2.39996 + elapsed * 1.1;
        const r = (0.04 + (i % 5) * 0.022) * (1 - progress * 0.4);
        posAttr.setXYZ(i, Math.cos(angle) * r, y, z + Math.sin(angle) * r);
      }
      posAttr.needsUpdate = true;

      starField.rotation.y = elapsed * 0.012;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
