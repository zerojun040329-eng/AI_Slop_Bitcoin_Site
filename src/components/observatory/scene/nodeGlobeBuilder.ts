import * as THREE from 'three';
import { mesh as topoMesh } from 'topojson-client';
import landAtlas from 'world-atlas/land-110m.json';
import type { ObservatoryNodePoint } from '../../../types/observatory';
import { latLonToVector3, OBS_COLORS } from './observatoryPalette';

export interface NodeGlobeController {
  group: THREE.Group;
  hitTarget: THREE.InstancedMesh;
  setNodes: (nodes: ObservatoryNodePoint[]) => void;
  getNodeSelection: (instanceId: number) => { node: ObservatoryNodePoint; nearbyCount: number } | null;
  setHoveredNode: (instanceId: number | null) => void;
  triggerBlockPulse: () => void;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

const GLOBE_RADIUS = 3.25;
const MAX_NODE_INSTANCES = 850;
const ARC_COUNT = 24;
const PACKETS_PER_ARC = 2;

export function buildNodeGlobe(glowTexture: THREE.Texture): NodeGlobeController {
  const group = new THREE.Group();
  group.position.set(0, -4.35, -0.35);

  const globeSpinGroup = new THREE.Group();
  globeSpinGroup.rotation.z = 0.08;
  globeSpinGroup.rotation.x = 0.14;
  group.add(globeSpinGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Translucent Obsidian-Glass Earth Sphere
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS - 0.02, 64, 48);
  const sphereMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b13,
    metalness: 0.15,
    roughness: 0.28,
    transparent: true,
    opacity: 0.9,
    clearcoat: 0.65,
    clearcoatRoughness: 0.25,
  });
  disposables.push(sphereGeo, sphereMat);
  globeSpinGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

  // Atmospheric Fresnel Horizon Rim
  const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.03, 64, 48);
  const atmosMat = new THREE.ShaderMaterial({
    uniforms: {
      uCyan: { value: new THREE.Color(OBS_COLORS.cyan) },
      uWhite: { value: new THREE.Color(OBS_COLORS.white) },
      uPulse: { value: 0 },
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
      uniform vec3 uCyan;
      uniform vec3 uWhite;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(viewDir, vNormal));
        float rim = pow(1.0 - ndotv, 3.6);
        vec3 col = mix(uCyan, uWhite, rim * 0.45);
        gl_FragColor = vec4(col, rim * (0.55 + uPulse * 0.35));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(atmosGeo, atmosMat);
  globeSpinGroup.add(new THREE.Mesh(atmosGeo, atmosMat));

  // 2. Real Earth Continental Coastlines from world-atlas/land-110m.json
  const landObject = landAtlas.objects.land as Parameters<typeof topoMesh>[1];
  const coastMultiLine = topoMesh(landAtlas as unknown as Parameters<typeof topoMesh>[0], landObject);
  const coastSegments: number[] = [];
  const shorePoints: number[] = [];
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  for (const ring of coastMultiLine.coordinates) {
    for (let i = 0; i < ring.length - 1; i++) {
      const [lon1, lat1] = ring[i];
      const [lon2, lat2] = ring[i + 1];
      latLonToVector3(lat1, lon1, GLOBE_RADIUS + 0.008, vA);
      latLonToVector3(lat2, lon2, GLOBE_RADIUS + 0.008, vB);
      coastSegments.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
      if (i % 3 === 0) {
        shorePoints.push(vA.x, vA.y, vA.z);
      }
    }
  }

  const coastGeo = new THREE.BufferGeometry();
  coastGeo.setAttribute('position', new THREE.Float32BufferAttribute(coastSegments, 3));
  const coastMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(coastGeo, coastMat);
  globeSpinGroup.add(new THREE.LineSegments(coastGeo, coastMat));

  // Subtle gold/white shoreline micro-dust tracing real landmasses
  const shoreGeo = new THREE.BufferGeometry();
  shoreGeo.setAttribute('position', new THREE.Float32BufferAttribute(shorePoints, 3));
  const shoreMat = new THREE.PointsMaterial({
    size: 0.036,
    map: glowTexture,
    color: OBS_COLORS.gold,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(shoreGeo, shoreMat);
  globeSpinGroup.add(new THREE.Points(shoreGeo, shoreMat));

  // Subtle Latitude / Longitude Graticule Wireframe
  const gridGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.003, 24, 14);
  const gridEdges = new THREE.EdgesGeometry(gridGeo, 1);
  gridGeo.dispose();
  const gridMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.06,
  });
  disposables.push(gridEdges, gridMat);
  globeSpinGroup.add(new THREE.LineSegments(gridEdges, gridMat));

  // 3. Real Public Bitcoin Nodes (InstancedMesh) + Raycast Hit Targets
  const nodeGeo = new THREE.OctahedronGeometry(0.034, 0);
  const nodeMat = new THREE.MeshBasicMaterial({
    color: OBS_COLORS.cyan,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
  });
  const nodeInstanced = new THREE.InstancedMesh(nodeGeo, nodeMat, MAX_NODE_INSTANCES);
  nodeInstanced.count = 0;
  disposables.push(nodeGeo, nodeMat);
  globeSpinGroup.add(nodeInstanced);

  const hitGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitTarget = new THREE.InstancedMesh(hitGeo, hitMat, MAX_NODE_INSTANCES);
  hitTarget.count = 0;
  hitTarget.userData = { observatoryRole: 'globe-node' };
  disposables.push(hitGeo, hitMat);
  globeSpinGroup.add(hitTarget);

  // 4. Visual Great-Circle Network Arcs & Traveling Pulses (between major real node clusters)
  const arcCurves: THREE.QuadraticBezierCurve3[] = [];
  const arcSegmentsGeo = new THREE.BufferGeometry();
  const arcLineMat = new THREE.LineBasicMaterial({
    color: OBS_COLORS.cyan,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(arcSegmentsGeo, arcLineMat);
  const arcLines = new THREE.LineSegments(arcSegmentsGeo, arcLineMat);
  globeSpinGroup.add(arcLines);

  const packetGeo = new THREE.SphereGeometry(0.032, 8, 6);
  const packetMat = new THREE.MeshBasicMaterial({
    color: OBS_COLORS.white,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
  });
  const packetInstanced = new THREE.InstancedMesh(
    packetGeo,
    packetMat,
    ARC_COUNT * PACKETS_PER_ARC,
  );
  packetInstanced.count = 0;
  disposables.push(packetGeo, packetMat);
  globeSpinGroup.add(packetInstanced);

  // 5. Outer Equatorial Gold & White Orbital Rings around Globe
  const globeRingConfigs = [
    { radius: 3.72, tube: 0.008, tiltX: Math.PI / 2 - 0.14, tiltY: 0.06, color: OBS_COLORS.gold, opacity: 0.58, speed: 0.09 },
    { radius: 4.05, tube: 0.006, tiltX: Math.PI / 2 - 0.1, tiltY: -0.08, color: OBS_COLORS.white, opacity: 0.32, speed: -0.06 },
    { radius: 4.38, tube: 0.006, tiltX: Math.PI / 2 - 0.18, tiltY: 0.1, color: OBS_COLORS.gold, opacity: 0.36, speed: 0.045 },
  ];
  const outerRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseOpacity: number; speed: number }> = [];
  for (const cfg of globeRingConfigs) {
    const rGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 8, 180);
    const rMat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: cfg.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
    group.add(rMesh);
    disposables.push(rGeo, rMat);
    outerRings.push({ mesh: rMesh, mat: rMat, baseOpacity: cfg.opacity, speed: cfg.speed });
  }

  let currentNodes: ObservatoryNodePoint[] = [];
  const nodePositions: THREE.Vector3[] = [];
  let hoveredInstanceId: number | null = null;
  let pulseLevel = 0;

  const _dummy = new THREE.Object3D();
  const _pos = new THREE.Vector3();
  const _start = new THREE.Vector3();
  const _end = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const _col = new THREE.Color();

  const rebuildArcs = () => {
    arcCurves.length = 0;
    if (nodePositions.length < 12) {
      arcSegmentsGeo.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
      packetInstanced.count = 0;
      return;
    }

    const segVerts: number[] = [];
    const stride = Math.max(1, Math.floor(nodePositions.length / (ARC_COUNT * 2)));
    for (let i = 0; i < ARC_COUNT; i++) {
      const idxA = (i * stride * 3) % nodePositions.length;
      const idxB = (idxA + Math.floor(nodePositions.length * 0.37) + i * 7) % nodePositions.length;
      _start.copy(nodePositions[idxA]);
      _end.copy(nodePositions[idxB]);
      const dist = _start.distanceTo(_end);
      if (dist < 0.8 || dist > 5.8) continue;

      _mid.addVectors(_start, _end).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS + 0.32 + dist * 0.12);
      const curve = new THREE.QuadraticBezierCurve3(_start.clone(), _mid.clone(), _end.clone());
      arcCurves.push(curve);

      const pts = curve.getPoints(24);
      for (let k = 0; k < pts.length - 1; k++) {
        segVerts.push(pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z);
      }
    }

    arcSegmentsGeo.setAttribute('position', new THREE.Float32BufferAttribute(segVerts, 3));
    arcSegmentsGeo.computeBoundingSphere();
    packetInstanced.count = arcCurves.length * PACKETS_PER_ARC;
  };

  return {
    group,
    hitTarget,
    setNodes(nodes: ObservatoryNodePoint[]) {
      currentNodes = nodes.slice(0, MAX_NODE_INSTANCES);
      nodePositions.length = 0;

      for (let i = 0; i < currentNodes.length; i++) {
        const pt = currentNodes[i];
        latLonToVector3(pt.lat, pt.lon, GLOBE_RADIUS + 0.025, _pos);
        nodePositions.push(_pos.clone());

        _dummy.position.copy(_pos);
        _dummy.lookAt(0, 0, 0);
        const s = 0.85 + ((i * 13) % 7) * 0.1;
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        nodeInstanced.setMatrixAt(i, _dummy.matrix);
        hitTarget.setMatrixAt(i, _dummy.matrix);

        _col.setHex(i % 5 === 0 ? OBS_COLORS.white : OBS_COLORS.cyan);
        nodeInstanced.setColorAt(i, _col);
      }

      nodeInstanced.count = currentNodes.length;
      hitTarget.count = currentNodes.length;
      nodeInstanced.instanceMatrix.needsUpdate = true;
      hitTarget.instanceMatrix.needsUpdate = true;
      if (nodeInstanced.instanceColor) {
        nodeInstanced.instanceColor.needsUpdate = true;
      }
      hitTarget.computeBoundingSphere();

      rebuildArcs();
    },
    getNodeSelection(instanceId: number) {
      const node = currentNodes[instanceId];
      if (!node) return null;
      const targetPos = nodePositions[instanceId];
      let nearbyCount = 1;
      if (targetPos) {
        for (let i = 0; i < nodePositions.length; i++) {
          if (i !== instanceId && targetPos.distanceToSquared(nodePositions[i]) < 0.16) {
            nearbyCount++;
          }
        }
      }
      return { node, nearbyCount };
    },
    setHoveredNode(instanceId: number | null) {
      if (hoveredInstanceId === instanceId) return;
      if (hoveredInstanceId !== null && hoveredInstanceId < currentNodes.length) {
        _col.setHex(hoveredInstanceId % 5 === 0 ? OBS_COLORS.white : OBS_COLORS.cyan);
        nodeInstanced.setColorAt(hoveredInstanceId, _col);
      }
      hoveredInstanceId = instanceId;
      if (hoveredInstanceId !== null && hoveredInstanceId < currentNodes.length) {
        _col.setHex(OBS_COLORS.gold);
        nodeInstanced.setColorAt(hoveredInstanceId, _col);
      }
      if (nodeInstanced.instanceColor) {
        nodeInstanced.instanceColor.needsUpdate = true;
      }
    },
    triggerBlockPulse() {
      pulseLevel = 1.0;
    },
    update(elapsed: number, delta: number) {
      pulseLevel = Math.max(0, pulseLevel - delta * 0.58);
      globeSpinGroup.rotation.y += delta * (0.045 + pulseLevel * 0.08);

      atmosMat.uniforms.uPulse.value = pulseLevel;
      arcLineMat.opacity = 0.3 + pulseLevel * 0.35;
      nodeMat.opacity = 0.88 + pulseLevel * 0.12;

      let pIdx = 0;
      const packetSpeed = 0.22 + pulseLevel * 0.45;
      for (let i = 0; i < arcCurves.length; i++) {
        const curve = arcCurves[i];
        for (let p = 0; p < PACKETS_PER_ARC; p++) {
          const t = (elapsed * packetSpeed + i * 0.19 + p * 0.5) % 1.0;
          curve.getPointAt(t, _pos);
          _dummy.position.copy(_pos);
          const scale = 0.8 + Math.sin(t * Math.PI) * 0.75 + pulseLevel * 0.6;
          _dummy.scale.setScalar(scale);
          _dummy.updateMatrix();
          packetInstanced.setMatrixAt(pIdx++, _dummy.matrix);
        }
      }
      if (pIdx > 0) {
        packetInstanced.instanceMatrix.needsUpdate = true;
      }

      for (let i = 0; i < outerRings.length; i++) {
        const ring = outerRings[i];
        ring.mesh.rotation.z += delta * ring.speed * (1 + pulseLevel * 1.4);
        ring.mat.opacity = Math.min(1, ring.baseOpacity + pulseLevel * 0.32);
      }
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
