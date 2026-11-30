import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { ObservatorySelection, ObservatorySnapshot } from '../../types/observatory';
import { createRadialGlowTexture, OBS_COLORS } from './scene/observatoryPalette';
import { buildLivingBitcoin } from './scene/livingBitcoinBuilder';
import { buildNodeGlobe } from './scene/nodeGlobeBuilder';
import { buildBlockchainFlow } from './scene/blockchainFlowBuilder';
import { buildMempoolFlow } from './scene/mempoolFlowBuilder';
import { buildEnergyEffects } from './scene/energyEffectsBuilder';

export type ObservatoryQualityMode = 'high' | 'eco';

interface ObservatoryCanvasProps {
  active: boolean;
  snapshot: ObservatorySnapshot | null;
  blockEventSeq: number;
  qualityMode: ObservatoryQualityMode;
  onSelect: (selection: ObservatorySelection | null) => void;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  if (!debugExt) return false;
  const renderer = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
  return (
    renderer.includes('swiftshader') ||
    renderer.includes('llvmpipe') ||
    renderer.includes('software') ||
    renderer.includes('microsoft basic render')
  );
}

export const ObservatoryCanvas: React.FC<ObservatoryCanvasProps> = ({
  active,
  snapshot,
  blockEventSeq,
  qualityMode,
  onSelect,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const activeRef = useRef(active);
  const qualityRef = useRef(qualityMode);
  const onSelectRef = useRef(onSelect);
  activeRef.current = active;
  qualityRef.current = qualityMode;
  onSelectRef.current = onSelect;

  const sceneApiRef = useRef<{
    applySnapshot: (next: ObservatorySnapshot | null, isNewBlockEvent: boolean) => void;
    triggerBlockPulse: () => void;
  } | null>(null);
  const lastBlockEventSeqRef = useRef(blockEventSeq);
  const lastNodesTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed');
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(OBS_COLORS.bg, 1);

    const canvasEl = renderer.domElement;
    canvasEl.style.display = 'block';
    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    container.appendChild(canvasEl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(OBS_COLORS.bg);
    scene.fog = new THREE.FogExp2(OBS_COLORS.bg, 0.032);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    const baseCameraZ = width < 820 ? 12.2 : width < 1120 ? 10.9 : 9.85;
    camera.position.set(0, 0.35, baseCameraZ);
    camera.lookAt(0, -0.58, 0);

    // Environment & Calibrated Lighting
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    const ambientLight = new THREE.AmbientLight(0xdce6f5, 0.32);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 1.85);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(OBS_COLORS.cyan, 1.15);
    rimLight.position.set(-5, -2, -5);
    scene.add(rimLight);

    const corePointLight = new THREE.PointLight(OBS_COLORS.gold, 2.2, 11, 1.6);
    corePointLight.position.set(0, 1.48, 0.6);
    scene.add(corePointLight);

    // Build Modular 3D Subsystems
    const glowTexture = createRadialGlowTexture(64);
    const livingBitcoin = buildLivingBitcoin(glowTexture);
    const nodeGlobe = buildNodeGlobe(glowTexture);
    const blockchainFlow = buildBlockchainFlow(glowTexture);
    const mempoolFlow = buildMempoolFlow();
    const energyEffects = buildEnergyEffects(glowTexture);

    scene.add(livingBitcoin.group);
    scene.add(nodeGlobe.group);
    scene.add(blockchainFlow.group);
    scene.add(mempoolFlow.group);
    scene.add(energyEffects.group);

    // Post-processing (skipped automatically on software WebGL per threejs skill)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.52, 0.42, 0.62);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    // Expose live update bindings
    sceneApiRef.current = {
      applySnapshot(next, isNewBlockEvent) {
        if (!next) return;
        blockchainFlow.updateBlocks(next.blocks, isNewBlockEvent);
        mempoolFlow.updateMetrics({
          txCount: next.mempool.count,
          vsizeBytes: next.mempool.vsizeBytes,
          vBytesPerSecond: next.mempool.vBytesPerSecond,
          fastestFee: next.fees.fastestFee,
        });
        if (
          next.nodes.length > 0 &&
          next.network.bitnodesTimestamp !== lastNodesTimestampRef.current
        ) {
          lastNodesTimestampRef.current = next.network.bitnodesTimestamp ?? Date.now();
          nodeGlobe.setNodes(next.nodes);
        }
      },
      triggerBlockPulse() {
        livingBitcoin.triggerBlockPulse();
        nodeGlobe.triggerBlockPulse();
        mempoolFlow.triggerBlockPulse();
        energyEffects.triggerBlockPulse();
      },
    };

    // Hydrate initial snapshot if already loaded
    if (snapshot) {
      sceneApiRef.current.applySnapshot(snapshot, false);
    }

    // Pointer parallax, subtle drag orbit, zoom, and raycast inspection
    const pointerNdc = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const lookTarget = new THREE.Vector3(0, -0.58, 0);
    const raycastables: THREE.Object3D[] = [
      livingBitcoin.hitTarget,
      nodeGlobe.hitTarget,
      ...blockchainFlow.hitTargets,
    ];

    let targetParallaxX = 0;
    let targetParallaxY = 0;
    let curParallaxX = 0;
    let curParallaxY = 0;

    let isDragging = false;
    let dragDistance = 0;
    let prevPointerX = 0;
    let prevPointerY = 0;
    let targetOrbitYaw = 0;
    let targetOrbitPitch = 0;
    let curOrbitYaw = 0;
    let curOrbitPitch = 0;
    let targetZoomZ = baseCameraZ;
    let curZoomZ = baseCameraZ;
    let lastRaycastMs = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvasEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      targetParallaxX = pointerNdc.x * 0.42;
      targetParallaxY = pointerNdc.y * 0.24;
    };

    const runHoverRaycast = () => {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastables, false);
      livingBitcoin.setHovered(false);
      blockchainFlow.setHoveredBlockHeight(null);
      nodeGlobe.setHoveredNode(null);

      if (hits.length === 0) {
        canvasEl.style.cursor = isDragging ? 'grabbing' : 'default';
        return;
      }

      const top = hits[0];
      const role = top.object.userData?.observatoryRole;
      if (role === 'living-bitcoin') {
        livingBitcoin.setHovered(true);
        canvasEl.style.cursor = 'pointer';
      } else if (role === 'block') {
        const blk = blockchainFlow.getBlockByMesh(top.object);
        if (blk) {
          blockchainFlow.setHoveredBlockHeight(blk.height);
          canvasEl.style.cursor = 'pointer';
        }
      } else if (role === 'globe-node' && typeof top.instanceId === 'number') {
        nodeGlobe.setHoveredNode(top.instanceId);
        canvasEl.style.cursor = 'pointer';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevPointerX = e.clientX;
      prevPointerY = e.clientY;
      updateNdc(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      if (isDragging) {
        const dx = e.clientX - prevPointerX;
        const dy = e.clientY - prevPointerY;
        dragDistance += Math.hypot(dx, dy);
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        targetOrbitYaw = THREE.MathUtils.clamp(targetOrbitYaw - dx * 0.0032, -0.52, 0.52);
        targetOrbitPitch = THREE.MathUtils.clamp(targetOrbitPitch + dy * 0.0022, -0.22, 0.26);
        canvasEl.style.cursor = 'grabbing';
        return;
      }

      const now = performance.now();
      if (now - lastRaycastMs >= 50) {
        lastRaycastMs = now;
        runHoverRaycast();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = isDragging && dragDistance < 6;
      isDragging = false;
      canvasEl.style.cursor = 'default';
      if (!wasClick) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastables, false);
      if (hits.length === 0) {
        onSelectRef.current(null);
        return;
      }

      const top = hits[0];
      const role = top.object.userData?.observatoryRole;
      if (role === 'block') {
        const blk = blockchainFlow.getBlockByMesh(top.object);
        onSelectRef.current(blk ? { kind: 'block', block: blk } : null);
      } else if (role === 'globe-node' && typeof top.instanceId === 'number') {
        const nodeSel = nodeGlobe.getNodeSelection(top.instanceId);
        onSelectRef.current(
          nodeSel
            ? { kind: 'node', node: nodeSel.node, nearbyCount: nodeSel.nearbyCount }
            : null,
        );
      } else {
        onSelectRef.current(null);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoomZ = THREE.MathUtils.clamp(targetZoomZ + e.deltaY * 0.004, 7.8, 13.6);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    const onContextRestored = () => {
      setContextLost(false);
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('wheel', onWheel, { passive: false });
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(
        Math.min(
          window.devicePixelRatio || 1,
          isSoftwareGl ? 1 : qualityRef.current === 'eco' ? 1.25 : 2,
        ),
      );
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w, h);
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Software WebGL loop pacing per threejs/SKILL.md §2.3
    const afterDraw = (cb: () => void) => {
      const id = requestAnimationFrame(() => requestAnimationFrame(cb));
      return id;
    };

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let elapsedSim = 0;
    let lastEcoRenderMs = 0;

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDelta = Math.min(0.06, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      // Pause GPU rendering cleanly while user views another dashboard tab
      if (!activeRef.current || contextLost) {
        if (isSoftwareGl) {
          rafId = afterDraw(tick);
        } else {
          rafId = requestAnimationFrame(tick);
        }
        return;
      }

      // Eco mode caps rendering smoothly at ~30 FPS
      if (qualityRef.current === 'eco' && !isSoftwareGl && nowMs - lastEcoRenderMs < 32) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastEcoRenderMs = nowMs;

      const motionScale = prefersReducedMotion ? 0.18 : 1.0;
      const simDelta = rawDelta * motionScale;
      elapsedSim += simDelta;

      // Smoothly damp camera parallax + subtle orbit + zoom
      const damp = Math.min(1, rawDelta * 5.2);
      curParallaxX = THREE.MathUtils.lerp(curParallaxX, targetParallaxX, damp);
      curParallaxY = THREE.MathUtils.lerp(curParallaxY, targetParallaxY, damp);
      curOrbitYaw = THREE.MathUtils.lerp(curOrbitYaw, targetOrbitYaw, damp * 0.85);
      curOrbitPitch = THREE.MathUtils.lerp(curOrbitPitch, targetOrbitPitch, damp * 0.85);
      curZoomZ = THREE.MathUtils.lerp(curZoomZ, targetZoomZ, damp);

      const camX = Math.sin(curOrbitYaw) * curZoomZ + curParallaxX;
      const camZ = Math.cos(curOrbitYaw) * curZoomZ;
      const camY = 0.35 + curOrbitPitch * 4.5 + curParallaxY;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(lookTarget);

      // Subtle core tilt toward pointer
      livingBitcoin.group.rotation.y = THREE.MathUtils.lerp(
        livingBitcoin.group.rotation.y,
        curParallaxX * 0.18,
        damp,
      );
      livingBitcoin.group.rotation.x = THREE.MathUtils.lerp(
        livingBitcoin.group.rotation.x,
        -curParallaxY * 0.16,
        damp,
      );

      livingBitcoin.update(elapsedSim, simDelta);
      nodeGlobe.update(elapsedSim, simDelta);
      blockchainFlow.update(elapsedSim, simDelta);
      mempoolFlow.update(elapsedSim, simDelta);
      energyEffects.update(elapsedSim, simDelta);

      const useBloom = !isSoftwareGl && composer !== null && qualityRef.current === 'high';
      if (useBloom && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        rafId = afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = isSoftwareGl ? afterDraw(tick) : requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();

      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);

      livingBitcoin.dispose();
      nodeGlobe.dispose();
      blockchainFlow.dispose();
      mempoolFlow.dispose();
      energyEffects.dispose();
      glowTexture.dispose();
      roomEnv.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      if (composer) composer.dispose();
      renderer.dispose();

      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Sync live snapshot updates into 3D subsystems
  useEffect(() => {
    const isNewBlock = blockEventSeq > lastBlockEventSeqRef.current;
    if (isNewBlock) {
      lastBlockEventSeqRef.current = blockEventSeq;
      sceneApiRef.current?.triggerBlockPulse();
    }
    sceneApiRef.current?.applySnapshot(snapshot, isNewBlock);
  }, [snapshot, blockEventSeq]);

  if (webglError || contextLost) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#05070B] px-6 text-center">
        <div className="max-w-md space-y-2 border border-[#F0F2F5]/15 bg-[#05070B]/90 px-6 py-5">
          <div className="font-mono-tabular text-xs tracking-[0.2em] text-[#D6AD58] uppercase">
            WEBGL RENDERER STANDBY
          </div>
          <p className="text-sm text-[#F0F2F5]/80">
            {contextLost
              ? '3D WebGL 컨텍스트가 일시 중단되었습니다. 복구 대기 중입니다.'
              : '브라우저에서 WebGL 3D 가속을 사용할 수 없어 텔레메트리 HUD 모드로 표시합니다.'}
          </p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
};
