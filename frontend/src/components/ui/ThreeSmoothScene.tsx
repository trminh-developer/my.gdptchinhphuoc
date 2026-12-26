import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export interface ThreeSmoothSceneProps {
  className?: string;
  /** Primary material tint (defaults to GĐPT Chính Phước forest green) */
  primaryColor?: number;
  /** Secondary accent tint (defaults to warm gold) */
  accentColor?: number;
  /** Exponential damping stiffness (higher = snappier pointer response) */
  dampLambda?: number;
}

/**
 * Refined Three.js (r186) procedural canvas effect:
 * - ACESFilmicToneMapping + PMREM RoomEnvironment IBL for realistic PBR reflections
 * - Custom GLSL ShaderMaterial for flowing silk backdrop & soft-glow particle field
 * - MeshPhysicalMaterial hero sculpture + InstancedMesh orbiting golden motes
 * - THREE.Timer + AnimationMixer (InterpolateSmooth) + MathUtils.damp pointer parallax
 */
export function ThreeSmoothScene({
  className = "",
  primaryColor = 0x1e4634,
  accentColor = 0xc6a15b,
  dampLambda = 4.0,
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 6.2);

    // Environment reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Key & rim lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(4, 6, 5);
    const rimLight = new THREE.DirectionalLight(accentColor, 1.15);
    rimLight.position.set(-5, -3, 3);
    scene.add(keyLight, rimLight);

    // 1) Flowing GLSL silk wave backdrop
    const waveUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: new THREE.Color(primaryColor) },
      uColorB: { value: new THREE.Color(accentColor) },
    };

    const waveGeo = new THREE.PlaneGeometry(14, 9, 64, 40);
    const waveMat = new THREE.ShaderMaterial({
      uniforms: waveUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uMouse;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          vUv = uv;
          vec3 pos = position;
          float w1 = sin(pos.x * 0.75 + uTime * 0.55) * cos(pos.y * 0.9 - uTime * 0.4);
          float w2 = sin((pos.x + pos.y) * 0.5 - uTime * 0.35) * 0.5;
          float pointerRipple = exp(-length(pos.xy * 0.25 - uMouse) * 1.4) * 0.35;
          float wave = (w1 + w2) * 0.28 + pointerRipple;
          pos.z += wave;
          vWave = wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          float mixFactor = smoothstep(-0.35, 0.45, vWave) * 0.55 + vUv.x * 0.25;
          vec3 col = mix(uColorA, uColorB, clamp(mixFactor, 0.0, 1.0));
          float edgeFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x)
                         * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          gl_FragColor = vec4(col, edgeFade * 0.14);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.position.set(0, 0, -2.4);
    waveMesh.rotation.x = -0.18;
    scene.add(waveMesh);

    // 2) Hero PBR Sculpture (TorusKnot + Golden Wireframe Halo)
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const knotGeo = new THREE.TorusKnotGeometry(0.92, 0.24, 180, 32, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: primaryColor,
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
      iridescence: 0.35,
      iridescenceIOR: 1.3,
      transparent: true,
      opacity: 0.24,
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    heroGroup.add(knotMesh);

    const haloGeo = new THREE.IcosahedronGeometry(1.75, 1);
    const haloEdges = new THREE.EdgesGeometry(haloGeo);
    const haloMat = new THREE.LineBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.28,
    });
    const haloLines = new THREE.LineSegments(haloEdges, haloMat);
    heroGroup.add(haloLines);

    // 3) InstancedMesh orbiting golden motes (single draw call)
    const moteCount = 36;
    const moteGeo = new THREE.OctahedronGeometry(0.045, 0);
    const moteMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.2,
      metalness: 0.7,
      emissive: accentColor,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.65,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    scene.add(motes);

    const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
      radius: 1.85 + (i % 5) * 0.32,
      speed: 0.14 + (i % 7) * 0.035,
      phase: (i / moteCount) * Math.PI * 2,
      yAmp: 0.45 + (i % 4) * 0.2,
      scale: 0.65 + (i % 3) * 0.25,
    }));
    const dummy = new THREE.Object3D();

    // 4) Soft-glow GLSL Particle Field
    const particleCount = 90;
    const pPositions = new Float32Array(particleCount * 3);
    const pScales = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 10;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 0.5;
      pScales[i] = 0.5 + Math.random() * 1.2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute("aScale", new THREE.BufferAttribute(pScales, 1));

    const particleUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uColor: { value: new THREE.Color(accentColor) },
    };

    const particleMat = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixelRatio;
        attribute float aScale;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          pos.y += sin(uTime * 0.45 + pos.x * 0.8) * 0.18;
          pos.x += cos(uTime * 0.35 + pos.y * 0.7) * 0.12;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = (28.0 * aScale * uPixelRatio) / max(-mvPosition.z, 1.0);
          vAlpha = 0.25 + 0.25 * sin(uTime * 1.2 + aScale * 6.28);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          float strength = smoothstep(0.5, 0.05, dist);
          if (strength <= 0.001) discard;
          gl_FragColor = vec4(uColor, strength * vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 5) Smooth keyframe breathing via AnimationMixer
    const scaleTrack = new THREE.VectorKeyframeTrack(
      ".scale",
      [0, 3, 6],
      [1, 1, 1, 1.05, 1.05, 1.05, 1, 1, 1]
    );
    scaleTrack.setInterpolation(THREE.InterpolateSmooth);
    const breatheClip = new THREE.AnimationClip("breathe", 6, [scaleTrack]);
    const mixer = new THREE.AnimationMixer(heroGroup);
    mixer.clipAction(breatheClip).play();

    // Pointer tracking + exponential damping
    const targetPointer = { x: 0, y: 0 };
    const dampedPointer = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      targetPointer.x = nx;
      targetPointer.y = ny;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          const pr = Math.min(window.devicePixelRatio, 2);
          renderer.setPixelRatio(pr);
          renderer.setSize(w, h);
          particleUniforms.uPixelRatio.value = pr;
        }
      }
    });
    resizeObserver.observe(container);

    const updateMotes = (elapsed: number) => {
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const angle = s.phase + elapsed * s.speed;
        dummy.position.set(
          Math.cos(angle) * s.radius,
          Math.sin(angle * 1.3) * s.yAmp,
          Math.sin(angle) * s.radius * 0.6
        );
        dummy.rotation.set(elapsed * 0.4 + i, elapsed * 0.6, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        motes.setMatrixAt(i, dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    };

    const timer = new THREE.Timer();
    timer.connect(document);

    if (prefersReducedMotion) {
      updateMotes(0);
      renderer.render(scene, camera);
    } else {
      renderer.setAnimationLoop(() => {
        timer.update();
        const delta = timer.getDelta();
        const elapsed = timer.getElapsed();

        mixer.update(delta);

        dampedPointer.x = THREE.MathUtils.damp(
          dampedPointer.x,
          targetPointer.x,
          dampLambda,
          delta
        );
        dampedPointer.y = THREE.MathUtils.damp(
          dampedPointer.y,
          targetPointer.y,
          dampLambda,
          delta
        );

        waveUniforms.uTime.value = elapsed;
        waveUniforms.uMouse.value.set(dampedPointer.x * 1.4, -dampedPointer.y * 1.0);
        particleUniforms.uTime.value = elapsed;

        heroGroup.rotation.x = dampedPointer.y * 0.22 + Math.sin(elapsed * 0.35) * 0.08;
        heroGroup.rotation.y = dampedPointer.x * 0.35 + elapsed * 0.14;
        heroGroup.position.y = Math.sin(elapsed * 0.75) * 0.1;

        haloLines.rotation.y = -elapsed * 0.1;
        haloLines.rotation.z = elapsed * 0.06;

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          dampedPointer.x * 0.28,
          dampLambda * 0.7,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          0.15 - dampedPointer.y * 0.18,
          dampLambda * 0.7,
          delta
        );
        camera.lookAt(0, 0, 0);

        updateMotes(elapsed);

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

      waveGeo.dispose();
      waveMat.dispose();
      knotGeo.dispose();
      knotMat.dispose();
      haloGeo.dispose();
      haloEdges.dispose();
      haloMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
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
