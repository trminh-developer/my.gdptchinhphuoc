import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export interface ThreeSmoothSceneProps {
  className?: string;
  /** Primary mesh/particle tint (defaults to GĐPT Chính Phước forest green) */
  primaryColor?: number;
  /** Secondary accent tint (defaults to warm gold) */
  accentColor?: number;
  /** Damping stiffness (higher = snappier response to pointer) */
  dampLambda?: number;
}

/**
 * Reusable Three.js smooth animation canvas using r186 patterns:
 * - THREE.Timer + renderer.setAnimationLoop for frame-rate independence
 * - THREE.MathUtils.damp for exponential pointer/motion smoothing
 * - THREE.AnimationMixer with InterpolateSmooth keyframe track
 * - Proper ResizeObserver, prefers-reduced-motion, and WebGL disposal
 */
export function ThreeSmoothScene({
  className = "",
  primaryColor = 0x1e4634,
  accentColor = 0xc6a15b,
  dampLambda = 4.5,
}: ThreeSmoothSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 0, 5);

    // Soft studio lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 5, 4);
    const rimLight = new THREE.DirectionalLight(accentColor, 1.0);
    rimLight.position.set(-4, -2, 2);
    scene.add(ambientLight, keyLight, rimLight);

    // Hero group driven by AnimationMixer + procedural damping
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const coreGeo = new THREE.IcosahedronGeometry(1.05, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.16,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    heroGroup.add(coreMesh);

    const wireGeo = new THREE.IcosahedronGeometry(1.22, 1);
    const wireMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    heroGroup.add(wireMesh);

    // Gentle floating particles
    const particleCount = 48;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: accentColor,
      size: 0.045,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Keyframed smooth breathing scale via AnimationMixer
    const scaleTrack = new THREE.VectorKeyframeTrack(
      ".scale",
      [0, 2.5, 5],
      [1, 1, 1, 1.06, 1.06, 1.06, 1, 1, 1]
    );
    scaleTrack.setInterpolation(THREE.InterpolateSmooth);
    const breatheClip = new THREE.AnimationClip("breathe", 5, [scaleTrack]);
    const mixer = new THREE.AnimationMixer(heroGroup);
    const breatheAction = mixer.clipAction(breatheClip);
    breatheAction.play();

    // Pointer target for smooth damping
    const targetRot = { x: 0, y: 0 };
    const currentRot = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      targetRot.y = nx * 0.35;
      targetRot.x = ny * 0.25;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // r186 Timer: keeps delta safe after tab switches
    const timer = new THREE.Timer();
    timer.connect(document);

    if (prefersReducedMotion) {
      renderer.render(scene, camera);
    } else {
      renderer.setAnimationLoop(() => {
        timer.update();
        const delta = timer.getDelta();
        const elapsed = timer.getElapsed();

        mixer.update(delta);

        // Exponential damping for silky pointer response
        currentRot.x = THREE.MathUtils.damp(
          currentRot.x,
          targetRot.x,
          dampLambda,
          delta
        );
        currentRot.y = THREE.MathUtils.damp(
          currentRot.y,
          targetRot.y,
          dampLambda,
          delta
        );

        heroGroup.rotation.x = currentRot.x + Math.sin(elapsed * 0.4) * 0.08;
        heroGroup.rotation.y = currentRot.y + elapsed * 0.18;
        heroGroup.position.y = Math.sin(elapsed * 0.9) * 0.12;

        wireMesh.rotation.y = -elapsed * 0.12;
        particles.rotation.y = elapsed * 0.04;

        renderer.render(scene, camera);
      });
    }

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("pointermove", handlePointerMove);
      resizeObserver.disconnect();
      timer.disconnect();

      mixer.stopAllAction();
      mixer.uncacheRoot(heroGroup);

      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [primaryColor, accentColor, dampLambda]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
