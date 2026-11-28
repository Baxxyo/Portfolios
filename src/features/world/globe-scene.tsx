"use client";

import { forwardRef, Suspense, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import gsap from "gsap";
import { latLngToVector, saudiRings, vectorToLatLng, isInSaudi } from "./geo";

export type GlobePin = { id: string; lat: number; lng: number; highlight?: boolean };

export type GlobeHandle = {
  flyTo: (lat: number, lng: number, distance?: number, duration?: number) => Promise<void>;
  reset: () => void;
  zoom: (factor: number) => void;
  rotate: (dLng: number, dLat: number) => void;
};

type Props = {
  pins: GlobePin[];
  interactive?: boolean;
  autoRotate?: boolean;
  reducedMotion?: boolean;
  onSelectSaudi?: () => void;
  onSelectPin?: (id: string) => void;
  onReady?: () => void;
  /** Stops rendering (e.g. while the Saudi map is shown) without unmounting the scene. */
  paused?: boolean;
};

const DEFAULT_DISTANCE = 3.1;
const SUN = new THREE.Vector3(-0.6, 0.35, 1).normalize();

const earthVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const earthFragment = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform vec3 sunDir;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;
    float ndl = dot(normalize(vNormalW), sunDir);
    float dayMix = smoothstep(-0.25, 0.4, ndl);
    vec3 lit = day * (0.28 + 0.85 * max(ndl, 0.0));
    vec3 dark = night * vec3(1.0, 0.82, 0.55) * 1.35 + day * 0.05;
    vec3 color = mix(dark, lit, dayMix);
    // Cinematic grade: cooler shadows, gentle desaturation.
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(color, vec3(luma) * vec3(0.78, 0.86, 1.08), 0.28);
    // Digital layer: faint graticule every 15 degrees.
    vec2 g = abs(fract(vec2(vUv.x * 24.0, vUv.y * 12.0)) - 0.5);
    float line = (1.0 - smoothstep(0.0, 0.018, min(0.5 - g.x, 0.5 - g.y)));
    color += vec3(0.16, 0.85, 0.91) * line * 0.06;
    // Rim light.
    float fres = pow(1.0 - max(dot(vViewDir, normalize(vNormalW)), 0.0), 3.0);
    color += vec3(0.46, 0.34, 0.91) * fres * 0.55;
    gl_FragColor = vec4(color, 1.0);
  }
`;
const atmosphereVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const atmosphereFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    // Back faces: f is 0 at the outer silhouette and ~0.38 at the Earth's limb,
    // so the glow is strongest against the planet and fades to nothing outward.
    float f = clamp(-dot(vNormal, vViewDir), 0.0, 1.0);
    float intensity = pow(smoothstep(0.0, 0.4, f), 2.2) * 0.55;
    vec3 color = mix(vec3(0.16, 0.85, 0.91), vec3(0.46, 0.34, 0.91), 0.45);
    gl_FragColor = vec4(color * intensity, intensity);
  }
`;

function Earth({ onSelectSaudi, onReady }: Pick<Props, "onSelectSaudi" | "onReady">) {
  const [day, night] = useLoader(THREE.TextureLoader, ["/textures/earth-day.webp", "/textures/earth-night.webp"]);
  const gl = useThree((s) => s.gl);
  useMemo(() => {
    for (const t of [day, night]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    }
  }, [day, night, gl]);
  const uniforms = useMemo(
    () => ({ dayMap: { value: day }, nightMap: { value: night }, sunDir: { value: SUN.clone() } }),
    [day, night],
  );
  // Keep the visible hemisphere lit: the sun sits over the viewer's shoulder, so the
  // terminator and city lights stay visible on one edge wherever the camera goes.
  const scratch = useMemo(() => ({ view: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  useFrame(({ camera }) => {
    const { view, right, up } = scratch;
    view.copy(camera.position).normalize();
    right.crossVectors(up, view).normalize();
    uniforms.sunDir.value.copy(view).multiplyScalar(0.8).addScaledVector(right, -0.6).addScaledVector(up, 0.3).normalize();
  });
  useEffect(() => onReady?.(), [onReady]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // a drag, not a click
    const p = e.object.worldToLocal(e.point.clone());
    const { lat, lng } = vectorToLatLng(p.x, p.y, p.z);
    if (isInSaudi(lat, lng)) {
      e.stopPropagation();
      onSelectSaudi?.();
    }
  };

  return (
    <group>
      <mesh onClick={onClick}>
        <sphereGeometry args={[1, 96, 96]} />
        <shaderMaterial vertexShader={earthVertex} fragmentShader={earthFragment} uniforms={uniforms} />
      </mesh>
      <mesh scale={1.08}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          vertexShader={atmosphereVertex}
          fragmentShader={atmosphereFragment}
          blending={THREE.AdditiveBlending}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      <SaudiOutline />
    </group>
  );
}

function SaudiOutline() {
  const lines = useMemo(() => {
    return saudiRings().map((ring) => {
      const pts = ring.map(([lng, lat]) => new THREE.Vector3(...latLngToVector(lat, lng, 1.003)));
      const geometry = new THREE.BufferGeometry().setFromPoints(pts);
      const material = new THREE.LineBasicMaterial({ color: "#29D9E8", transparent: true, opacity: 0.9 });
      return new THREE.Line(geometry, material);
    });
  }, []);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    for (const l of lines) (l.material as THREE.LineBasicMaterial).opacity = 0.55 + Math.sin(clock.elapsedTime * 1.6) * 0.25;
  });
  return (
    <group ref={ref}>
      {lines.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  );
}

function Pins({ pins, onSelectPin }: { pins: GlobePin[]; onSelectPin?: (id: string) => void }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    group.current?.children.forEach((c, i) => {
      const s = 1 + Math.sin(clock.elapsedTime * 2 + i) * 0.18;
      c.scale.setScalar(s);
    });
  });
  return (
    <group ref={group}>
      {pins.map((p) => (
        <mesh
          key={p.id}
          position={latLngToVector(p.lat, p.lng, 1.012)}
          onClick={(e) => {
            if (e.delta > 6) return;
            e.stopPropagation();
            onSelectPin?.(p.id);
          }}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <sphereGeometry args={[p.highlight ? 0.014 : 0.009, 16, 16]} />
          <meshBasicMaterial color={p.highlight ? "#29D9E8" : "#9A84F0"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Stars() {
  const geometry = useMemo(() => {
    const count = 1400;
    const positions = new Float32Array(count * 3);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const r = 40 + rand() * 40;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  return (
    <points geometry={geometry}>
      <pointsMaterial size={0.09} color="#D9E0F1" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

const Controller = forwardRef<GlobeHandle, { interactive: boolean; autoRotate: boolean; reducedMotion: boolean }>(function Controller(
  { interactive, autoRotate, reducedMotion },
  ref,
) {
  const { camera, gl, invalidate } = useThree();
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.enablePan = false;
    c.minDistance = 1.35;
    c.maxDistance = 6;
    c.rotateSpeed = 0.55;
    c.zoomSpeed = 0.7;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    return c;
  }, [camera, gl]);

  useEffect(() => {
    controls.enabled = interactive;
    controls.enableZoom = interactive;
    controls.autoRotate = autoRotate && !reducedMotion;
    controls.autoRotateSpeed = 0.35;
  }, [controls, interactive, autoRotate, reducedMotion]);
  useEffect(() => () => controls.dispose(), [controls]);
  useFrame(() => controls.update());

  useImperativeHandle(
    ref,
    () => ({
      flyTo(lat, lng, distance = 2.2, duration = 2.2) {
        const start = camera.position.clone();
        const startDist = start.length();
        const from = start.clone().normalize();
        const to = new THREE.Vector3(...latLngToVector(lat, lng, 1)).normalize();
        const q0 = new THREE.Quaternion();
        const q = new THREE.Quaternion().setFromUnitVectors(from, to);
        const tmp = new THREE.Quaternion();
        const proxy = { t: 0 };
        const wasAuto = controls.autoRotate;
        controls.autoRotate = false;
        return new Promise<void>((resolve) => {
          const done = () => {
            controls.autoRotate = wasAuto;
            resolve();
          };
          if (reducedMotion) {
            camera.position.copy(to.multiplyScalar(distance));
            camera.lookAt(0, 0, 0);
            invalidate();
            done();
            return;
          }
          gsap.to(proxy, {
            t: 1,
            duration,
            ease: "power3.inOut",
            onUpdate: () => {
              tmp.slerpQuaternions(q0, q, proxy.t);
              const dir = from.clone().applyQuaternion(tmp);
              // Arc outward slightly mid-flight for a cinematic pull-back.
              const arc = Math.sin(proxy.t * Math.PI) * 0.35;
              camera.position.copy(dir.multiplyScalar(THREE.MathUtils.lerp(startDist, distance, proxy.t) + arc));
              camera.lookAt(0, 0, 0);
            },
            onComplete: done,
          });
        });
      },
      reset() {
        const target = new THREE.Vector3(...latLngToVector(22, 30, DEFAULT_DISTANCE));
        if (reducedMotion) camera.position.copy(target);
        else gsap.to(camera.position, { x: target.x, y: target.y, z: target.z, duration: 1.4, ease: "power2.inOut" });
      },
      zoom(factor) {
        const d = THREE.MathUtils.clamp(camera.position.length() * factor, controls.minDistance, controls.maxDistance);
        const target = camera.position.clone().setLength(d);
        if (reducedMotion) camera.position.copy(target);
        else gsap.to(camera.position, { x: target.x, y: target.y, z: target.z, duration: 0.5, ease: "power2.out" });
      },
      rotate(dLng, dLat) {
        const { lat, lng } = vectorToLatLng(camera.position.x, camera.position.y, camera.position.z);
        const next = latLngToVector(THREE.MathUtils.clamp(lat + dLat, -80, 80), lng + dLng, camera.position.length());
        camera.position.set(...next);
        camera.lookAt(0, 0, 0);
      },
    }),
    [camera, controls, invalidate, reducedMotion],
  );
  return null;
});

/** Narrow canvases would clip the sphere at the sides; zoom out so it always fits. */
function FitToWidth() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.zoom = Math.min(1, size.width / size.height);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/** The WebGL Earth. Lazy-loaded by its parents; never rendered on the server. */
const GlobeScene = forwardRef<GlobeHandle, Props>(function GlobeScene(
  { pins, interactive = true, autoRotate = true, reducedMotion = false, onSelectSaudi, onSelectPin, onReady, paused = false },
  ref,
) {
  const initial = useMemo(() => latLngToVector(22, 30, DEFAULT_DISTANCE), []);
  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.1, far: 200, position: initial }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
      aria-hidden
    >
      <FitToWidth />
      <Stars />
      <Suspense fallback={null}>
        <Earth onSelectSaudi={onSelectSaudi} onReady={onReady} />
        <Pins pins={pins} onSelectPin={onSelectPin} />
      </Suspense>
      <Controller ref={ref} interactive={interactive} autoRotate={autoRotate} reducedMotion={reducedMotion} />
    </Canvas>
  );
});

export default GlobeScene;
