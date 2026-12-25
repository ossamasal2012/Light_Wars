import React, {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createModularBlasterGroup} from '../ar/threeModels';
import {computeBlasterStats} from '../game/blasters';
import type {BlasterLoadout} from '../game/types';

interface BlasterPreview3DProps {
  loadout: BlasterLoadout;
  interactive?: boolean;
  className?: string;
}

export const BlasterPreview3D: React.FC<BlasterPreview3DProps> = ({
  loadout,
  interactive = false,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;

  const rebuildModelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildModelRef.current?.();
  }, [loadout]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(180, container.clientHeight || 320);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 30);
    camera.position.set(0.55, 0.24, 0.88);
    camera.lookAt(0, 0, -0.15);

    const keyLight = new THREE.DirectionalLight('#fff5e4', 1.9);
    keyLight.position.set(2.5, 3.5, 3);
    scene.add(keyLight);

    const hemi = new THREE.HemisphereLight('#38bdf8', '#0f172a', 0.85);
    scene.add(hemi);

    const rimLight = new THREE.DirectionalLight('#22d3ee', 1.4);
    rimLight.position.set(-2.5, 1.0, -2.5);
    scene.add(rimLight);

    // Subtle pedestal ring
    const ringGeo = new THREE.RingGeometry(0.36, 0.4, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, -0.22, -0.15);
    scene.add(ring);

    const pivot = new THREE.Group();
    pivot.position.set(0, 0.02, -0.12);
    scene.add(pivot);

    let currentModel: THREE.Group | null = null;
    const mountModel = () => {
      if (currentModel) {
        pivot.remove(currentModel);
        currentModel.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
      }
      const stats = computeBlasterStats(loadoutRef.current);
      const {group} = createModularBlasterGroup(loadoutRef.current, stats);
      group.position.set(0, 0, 0.22);
      currentModel = group;
      pivot.add(group);
    };

    mountModel();
    rebuildModelRef.current = () => {
      mountModel();
      requestRender();
    };

    let targetYaw = -0.35;
    let targetPitch = 0.08;
    let currentYaw = targetYaw;
    let currentPitch = targetPitch;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        currentYaw = THREE.MathUtils.lerp(currentYaw, targetYaw, isSoftwareGl ? 1 : 0.16);
        currentPitch = THREE.MathUtils.lerp(currentPitch, targetPitch, isSoftwareGl ? 1 : 0.16);
        pivot.rotation.y = currentYaw;
        pivot.rotation.x = currentPitch;
        renderer.render(scene, camera);

        const settled =
          Math.abs(currentYaw - targetYaw) < 0.002 &&
          Math.abs(currentPitch - targetPitch) < 0.002;
        const done = () => {
          renderBusy = false;
          if (renderDirty || (!settled && !isSoftwareGl)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRender();

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive && !dragging) {
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        targetYaw = -0.35 + nx * 0.28;
        targetPitch = 0.08 - ny * 0.12;
        if (!isSoftwareGl) requestRender();
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw += dx * 0.012;
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.008, -0.55, 0.55);
      requestRender();
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(150, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
    };
  }, [interactive]);

  return (
    <div
      ref={mountRef}
      data-testid="blaster-3d-preview"
      className={`w-full h-full ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    />
  );
};
