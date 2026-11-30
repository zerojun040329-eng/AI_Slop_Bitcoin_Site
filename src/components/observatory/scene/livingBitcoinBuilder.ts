import * as THREE from 'three';
import { OBS_COLORS } from './observatoryPalette';

export interface LivingBitcoinController {
  group: THREE.Group;
  hitTarget: THREE.Mesh;
  setHovered: (hovered: boolean) => void;
  triggerBlockPulse: () => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

function createBitcoinGlyphGroup(
  goldMaterial: THREE.MeshStandardMaterial,
  wireMaterial: THREE.LineBasicMaterial,
): THREE.Group {
  const glyphGroup = new THREE.Group();

  // Outer B silhouette (centered around origin)
  const outer = new THREE.Shape();
  outer.moveTo(-0.34, -0.58);
  outer.lineTo(0.14, -0.58);
  outer.bezierCurveTo(0.45, -0.58, 0.52, -0.38, 0.52, -0.24);
  outer.bezierCurveTo(0.52, -0.09, 0.42, -0.01, 0.28, 0.02);
  outer.bezierCurveTo(0.41, 0.06, 0.48, 0.14, 0.48, 0.27);
  outer.bezierCurveTo(0.48, 0.43, 0.38, 0.58, 0.09, 0.58);
  outer.lineTo(-0.34, 0.58);
  outer.closePath();

  // Upper bowl cutout
  const upperHole = new THREE.Path();
  upperHole.moveTo(-0.11, 0.10);
  upperHole.lineTo(0.08, 0.10);
  upperHole.bezierCurveTo(0.24, 0.10, 0.27, 0.18, 0.27, 0.25);
  upperHole.bezierCurveTo(0.27, 0.34, 0.22, 0.40, 0.07, 0.40);
  upperHole.lineTo(-0.11, 0.40);
  upperHole.closePath();

  // Lower bowl cutout
  const lowerHole = new THREE.Path();
  lowerHole.moveTo(-0.11, -0.40);
  lowerHole.lineTo(0.10, -0.40);
  lowerHole.bezierCurveTo(0.27, -0.40, 0.30, -0.32, 0.30, -0.23);
  lowerHole.bezierCurveTo(0.30, -0.14, 0.25, -0.08, 0.09, -0.08);
  lowerHole.lineTo(-0.11, -0.08);
  lowerHole.closePath();

  outer.holes.push(upperHole, lowerHole);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 24,
  };

  const bGeo = new THREE.ExtrudeGeometry(outer, extrudeSettings);
  bGeo.center();
  const bMesh = new THREE.Mesh(bGeo, goldMaterial);
  glyphGroup.add(bMesh);

  const bEdges = new THREE.EdgesGeometry(bGeo, 24);
  glyphGroup.add(new THREE.LineSegments(bEdges, wireMaterial));

  // Classic double vertical strokes protruding top & bottom
  const barPositionsX = [-0.15, 0.08];
  const barYs = [0.70, -0.70];
  for (const bx of barPositionsX) {
    for (const by of barYs) {
      const barGeo = new THREE.BoxGeometry(0.11, 0.24, 0.14);
      const barMesh = new THREE.Mesh(barGeo, goldMaterial);
      barMesh.position.set(bx, by, 0);
      glyphGroup.add(barMesh);

      const barEdge = new THREE.EdgesGeometry(barGeo, 20);
      const barWire = new THREE.LineSegments(barEdge, wireMaterial);
      barWire.position.copy(barMesh.position);
      glyphGroup.add(barWire);
    }
  }

  glyphGroup.scale.setScalar(0.95);
  glyphGroup.rotation.z = -0.19; // Classic iconic Bitcoin tilt
  return glyphGroup;
}

export function buildLivingBitcoin(glowTexture: THREE.Texture): LivingBitcoinController {
  const group = new THREE.Group();
  group.position.set(0, 1.48, 0);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Metallic/Holographic 3D Bitcoin Glyph
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: OBS_COLORS.gold,
    metalness: 0.9,
    roughness: 0.24,
    emissive: new THREE.Color(0x9b7222),
    emissiveIntensity: 0.52,
    envMapIntensity: 1.45,
  });
  const glyphWireMaterial = new THREE.LineBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(goldMaterial, glyphWireMaterial);

  const glyphGroup = createBitcoinGlyphGroup(goldMaterial, glyphWireMaterial);
  glyphGroup.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      disposables.push(child.geometry);
    }
  });
  group.add(glyphGroup);

  // Inner radiant halo behind glyph
  const coreHaloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(coreHaloMat);
  const coreHalo = new THREE.Sprite(coreHaloMat);
  coreHalo.scale.set(3.4, 3.4, 1);
  group.add(coreHalo);

  // 2. Geodesic Wireframe Shells
  const shellContainer = new THREE.Group();
  group.add(shellContainer);

  const icoMainGeo = new THREE.IcosahedronGeometry(1.62, 2);
  const icoMainEdges = new THREE.EdgesGeometry(icoMainGeo, 1);
  icoMainGeo.dispose();
  const icoMainMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(icoMainEdges, icoMainMat);
  shellContainer.add(new THREE.LineSegments(icoMainEdges, icoMainMat));

  const icoOuterGeo = new THREE.IcosahedronGeometry(1.68, 1);
  const icoOuterEdges = new THREE.EdgesGeometry(icoOuterGeo, 1);
  icoOuterGeo.dispose();
  const icoOuterMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(icoOuterEdges, icoOuterMat);
  shellContainer.add(new THREE.LineSegments(icoOuterEdges, icoOuterMat));

  // Fresnel energy aura shader sphere
  const fresnelGeo = new THREE.SphereGeometry(1.63, 48, 36);
  const fresnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(OBS_COLORS.gold) },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uHover: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uPulse;
      uniform float uHover;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(viewDir, vNormal));
        float fresnel = pow(1.0 - ndotv, 3.2);
        float shimmer = 0.88 + 0.12 * sin(uTime * 1.4 + vNormal.y * 5.0);
        float alpha = fresnel * (0.38 + uPulse * 0.45 + uHover * 0.16) * shimmer;
        gl_FragColor = vec4(uColor * (1.0 + uPulse * 0.6), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  disposables.push(fresnelGeo, fresnelMat);
  group.add(new THREE.Mesh(fresnelGeo, fresnelMat));

  // 3. Undulating Particle Sphere + Inter-Particle Constellation Lines
  const particleCount = 1500;
  const basePos = new Float32Array(particleCount * 3);
  const phases = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const nodeSampleVectors: THREE.Vector3[] = [];

  for (let i = 0; i < particleCount; i++) {
    const y = 1 - (i / (particleCount - 1)) * 2;
    const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const rad = 1.56 + ((i * 37) % 100) * 0.0018;
    const px = Math.cos(theta) * rAtY * rad;
    const py = y * rad;
    const pz = Math.sin(theta) * rAtY * rad;
    basePos[i * 3] = px;
    basePos[i * 3 + 1] = py;
    basePos[i * 3 + 2] = pz;
    phases[i] = (i * 0.317) % (Math.PI * 2);
    sizes[i] = i % 11 === 0 ? 2.1 : 1.0 + (i % 5) * 0.18;
    if (i % 7 === 0) {
      nodeSampleVectors.push(new THREE.Vector3(px, py, pz));
    }
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  particleGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const particleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uColorGold: { value: new THREE.Color(OBS_COLORS.gold) },
      uColorWhite: { value: new THREE.Color(OBS_COLORS.white) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uPulse;
      uniform float uPixelRatio;
      varying float vBright;
      void main() {
        vec3 n = normalize(position);
        float wave = sin(uTime * 1.15 + aPhase + position.y * 2.2) * 0.055;
        float burst = uPulse * 0.24 * (0.5 + 0.5 * sin(aPhase * 2.0));
        vec3 displaced = position + n * (wave + burst);
        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (18.0 / max(1.0, -mvPosition.z)) * (1.0 + uPulse * 0.45);
        vBright = 0.55 + 0.45 * sin(uTime * 1.8 + aPhase);
      }
    `,
    fragmentShader: `
      uniform vec3 uColorGold;
      uniform vec3 uColorWhite;
      uniform float uPulse;
      varying float vBright;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.04, d);
        vec3 col = mix(uColorGold, uColorWhite, glow * 0.35 + uPulse * 0.25);
        gl_FragColor = vec4(col, glow * (0.45 + vBright * 0.48));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(particleGeo, particleMat);
  const particleCloud = new THREE.Points(particleGeo, particleMat);
  shellContainer.add(particleCloud);

  // Constellation edges connecting nearby sampled sphere nodes
  const lineVerts: number[] = [];
  for (let i = 0; i < nodeSampleVectors.length; i++) {
    let links = 0;
    for (let j = i + 1; j < nodeSampleVectors.length && links < 3; j++) {
      if (nodeSampleVectors[i].distanceToSquared(nodeSampleVectors[j]) < 0.36) {
        lineVerts.push(
          nodeSampleVectors[i].x,
          nodeSampleVectors[i].y,
          nodeSampleVectors[i].z,
          nodeSampleVectors[j].x,
          nodeSampleVectors[j].y,
          nodeSampleVectors[j].z,
        );
        links++;
      }
    }
  }
  const constGeo = new THREE.BufferGeometry();
  constGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const constMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(constGeo, constMat);
  shellContainer.add(new THREE.LineSegments(constGeo, constMat));

  // 4. Concentric Multi-Axis Orbital Rings + Traveling Flares
  interface RingEntry {
    pivot: THREE.Group;
    speed: number;
    baseOpacity: number;
    mat: THREE.MeshBasicMaterial;
    flare: THREE.Sprite;
    radius: number;
  }
  const ringEntries: RingEntry[] = [];
  const ringConfigs = [
    { radius: 2.08, tube: 0.008, tiltX: 1.24, tiltY: 0.34, speed: 0.18, color: OBS_COLORS.gold, opacity: 0.65 },
    { radius: 2.38, tube: 0.006, tiltX: 1.12, tiltY: -0.44, speed: -0.14, color: OBS_COLORS.white, opacity: 0.42 },
    { radius: 2.72, tube: 0.007, tiltX: 1.32, tiltY: 0.18, speed: 0.11, color: OBS_COLORS.gold, opacity: 0.5 },
    { radius: 3.12, tube: 0.005, tiltX: 1.02, tiltY: -0.28, speed: -0.08, color: OBS_COLORS.gold, opacity: 0.28 },
  ];

  for (let i = 0; i < ringConfigs.length; i++) {
    const cfg = ringConfigs[i];
    const pivot = new THREE.Group();
    pivot.rotation.set(cfg.tiltX, cfg.tiltY, i * 0.35);

    const torusGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 8, 160);
    const torusMat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: cfg.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const torusMesh = new THREE.Mesh(torusGeo, torusMat);
    pivot.add(torusMesh);

    const flareMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: cfg.color === OBS_COLORS.white ? OBS_COLORS.white : OBS_COLORS.gold,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.scale.set(0.28, 0.28, 1);
    flare.position.set(cfg.radius, 0, 0);
    pivot.add(flare);

    disposables.push(torusGeo, torusMat, flareMat);
    group.add(pivot);
    ringEntries.push({
      pivot,
      speed: cfg.speed,
      baseOpacity: cfg.opacity,
      mat: torusMat,
      flare,
      radius: cfg.radius,
    });
  }

  // 5. Block-Event Outward Shockwave Ring
  const waveGeo = new THREE.RingGeometry(1.45, 1.72, 96);
  const waveMat = new THREE.MeshBasicMaterial({
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(waveGeo, waveMat);
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.visible = false;
  group.add(waveMesh);

  // Invisible hit sphere for hover feedback
  const hitGeo = new THREE.SphereGeometry(1.78, 16, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitGeo, hitMat);
  const hitTarget = new THREE.Mesh(hitGeo, hitMat);
  hitTarget.userData = { observatoryRole: 'living-bitcoin' };
  group.add(hitTarget);

  let hoverAmount = 0;
  let isHovered = false;
  let pulseLevel = 0;
  let waveProgress = 1;

  return {
    group,
    hitTarget,
    setHovered(hovered: boolean) {
      isHovered = hovered;
    },
    triggerBlockPulse() {
      pulseLevel = 1.0;
      waveProgress = 0.0;
      waveMesh.visible = true;
    },
    update(elapsed: number, delta: number) {
      hoverAmount = THREE.MathUtils.lerp(hoverAmount, isHovered ? 1 : 0, Math.min(1, delta * 7));
      pulseLevel = Math.max(0, pulseLevel - delta * 0.55);

      if (waveProgress < 1) {
        waveProgress = Math.min(1, waveProgress + delta * 0.62);
        const eased = 1 - Math.pow(1 - waveProgress, 3);
        waveMesh.scale.setScalar(1 + eased * 2.15);
        waveMat.opacity = (1 - waveProgress) * 0.72;
        if (waveProgress >= 1) {
          waveMesh.visible = false;
        }
      }

      // Gentle cosmic breathing & glyph oscillation
      glyphGroup.rotation.y = Math.sin(elapsed * 0.38) * 0.24;
      glyphGroup.position.y = Math.sin(elapsed * 0.9) * 0.04;
      goldMaterial.emissiveIntensity = 0.52 + pulseLevel * 0.9 + hoverAmount * 0.28;

      const haloScale = 3.4 + Math.sin(elapsed * 1.4) * 0.14 + pulseLevel * 1.3 + hoverAmount * 0.4;
      coreHalo.scale.set(haloScale, haloScale, 1);
      coreHaloMat.opacity = 0.4 + pulseLevel * 0.42 + hoverAmount * 0.15;

      shellContainer.rotation.y += delta * (0.09 + pulseLevel * 0.35);
      shellContainer.rotation.x = Math.sin(elapsed * 0.22) * 0.08;

      icoMainMat.opacity = 0.32 + pulseLevel * 0.38 + hoverAmount * 0.15;
      constMat.opacity = 0.22 + pulseLevel * 0.3 + hoverAmount * 0.12;

      fresnelMat.uniforms.uTime.value = elapsed;
      fresnelMat.uniforms.uPulse.value = pulseLevel;
      fresnelMat.uniforms.uHover.value = hoverAmount;

      particleMat.uniforms.uTime.value = elapsed;
      particleMat.uniforms.uPulse.value = pulseLevel;

      for (let i = 0; i < ringEntries.length; i++) {
        const entry = ringEntries[i];
        entry.pivot.rotation.z += delta * entry.speed * (1 + pulseLevel * 1.8);
        entry.mat.opacity = Math.min(1, entry.baseOpacity + pulseLevel * 0.45 + hoverAmount * 0.18);
        const angle = elapsed * (entry.speed * 3.2) + i * 1.7;
        entry.flare.position.set(Math.cos(angle) * entry.radius, Math.sin(angle) * entry.radius, 0);
      }
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
