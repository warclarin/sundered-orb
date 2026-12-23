"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import * as THREE from "three";
import { DOMAINS, TERRAINS } from "@/world/domains";
import { CENTERS, SITES, locate, type Vec3 } from "@/world/geometry";
import {
  planetFragment,
  planetVertex,
  skyFragment,
  skyVertex,
} from "@/world/shaders";

/** Screen space covered by panels, so the globe can centre in what is left. */
export interface Insets {
  left: number;
  right: number;
  bottom: number;
}

interface GlobeProps {
  selected: number | null;
  hovered: number | null;
  insets: Insets;
  reducedMotion: boolean;
  onSelect: (index: number) => void;
  onHover: (index: number | null, x: number, y: number) => void;
}

/** Colours are used as painted, so skip three's linear conversion. */
function rgb(hex: string): Vec3 {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** Some land stands proud of its neighbours; the rest sinks. */
const RISE: Record<(typeof TERRAINS)[number], number> = {
  ice: 0.016,
  dunes: 0.006,
  jungle: 0.012,
  sea: -0.008,
  machine: 0.014,
  volcanic: 0.018,
  crystal: 0.02,
  city: 0.018,
  plains: 0.004,
  void: -0.03,
};

function buildPlanet() {
  const geometry = new THREE.SphereGeometry(1, 320, 200);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p: Vec3 = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const { index, gap } = locate(p);
    const ramp = THREE.MathUtils.smoothstep(gap, 0.004, 0.03);
    const r = 1 + ramp * RISE[DOMAINS[index].terrain];
    pos.setXYZ(i, p[0] * r, p[1] * r, p[2] * r);
  }
  return geometry;
}

function Planet({ selected, hovered, reducedMotion, onSelect, onHover }: Omit<GlobeProps, "insets">) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => buildPlanet(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uSites: { value: SITES.map((s) => new THREE.Vector3(...s)) },
      uDark: {
        value: DOMAINS.map(
          (d) => new THREE.Vector4(...rgb(d.colors[0]), TERRAINS.indexOf(d.terrain)),
        ),
      },
      uLight: { value: DOMAINS.map((d) => new THREE.Vector3(...rgb(d.colors[1]))) },
      uSelected: { value: -1 },
      uHover: { value: -1 },
      uFocus: { value: 0 },
      uTime: { value: 0 },
      uPixel: { value: 1 },
    }),
    [],
  );

  useFrame(({ gl }, delta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    u.uSelected.value = selected ?? -1;
    u.uHover.value = hovered ?? -1;
    u.uPixel.value = gl.getPixelRatio();
    u.uFocus.value = THREE.MathUtils.damp(u.uFocus.value, selected === null ? 0 : 1, 6, delta);
    if (!reducedMotion) u.uTime.value += Math.min(delta, 0.1);
  });

  const at = (e: ThreeEvent<PointerEvent | MouseEvent>) => locate(e.point.toArray() as Vec3).index;

  return (
    <>
      <mesh geometry={geometry} raycast={() => null}>
        <shaderMaterial
          ref={material}
          vertexShader={planetVertex}
          fragmentShader={planetFragment}
          uniforms={uniforms}
        />
      </mesh>
      {/* Ink outline: the same shape, slightly larger, seen from the inside. */}
      <mesh geometry={geometry} scale={1.013} raycast={() => null}>
        <meshBasicMaterial color="#101124" side={THREE.BackSide} />
      </mesh>
      {/* A plain ball to point at, far cheaper to test than the terrain. */}
      <mesh
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && e.buttons === 0) {
            onHover(at(e), e.nativeEvent.clientX, e.nativeEvent.clientY);
          }
        }}
        onPointerOut={() => onHover(null, 0, 0)}
        onClick={(e) => {
          if (e.delta < 6) onSelect(at(e));
        }}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}

function Sky() {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uPixel: { value: 1 } }), []);
  useFrame(({ gl }) => {
    if (material.current) material.current.uniforms.uPixel.value = gl.getPixelRatio();
  });
  return (
    <mesh raycast={() => null}>
      <sphereGeometry args={[30, 32, 24]} />
      <shaderMaterial
        ref={material}
        vertexShader={skyVertex}
        fragmentShader={skyFragment}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function Rig({ selected, hovered, insets, reducedMotion }: Pick<GlobeProps, "selected" | "hovered" | "insets" | "reducedMotion">) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const flight = useRef<{ to: THREE.Vector3; distance: number } | null>(null);
  const touched = useRef(false);
  const shift = useRef({ x: 0, y: 0 });
  const size = useThree((s) => s.size);

  // Narrow openings need the camera further back to fit the whole ball.
  const open = Math.min(size.width - insets.left - insets.right, size.height - insets.bottom);
  const home = THREE.MathUtils.clamp((2.75 * size.height) / Math.max(open, 200), 2.9, 7);

  useEffect(() => {
    if (selected === null) return;
    touched.current = true;
    flight.current = {
      to: new THREE.Vector3(...CENTERS[selected]),
      distance: home * 0.92,
    };
  }, [selected, home]);

  const placed = useRef(false);
  useFrame(({ camera }, delta) => {
    const c = controls.current;
    if (!c) return;
    const dt = Math.min(delta, 0.05);
    if (!placed.current) {
      camera.position.setLength(home);
      placed.current = true;
    }

    const ease = reducedMotion ? 1 : 1 - Math.exp(-6 * dt);
    shift.current.x += ((insets.right - insets.left) / 2 - shift.current.x) * ease;
    shift.current.y += (insets.bottom / 2 - shift.current.y) * ease;
    (camera as THREE.PerspectiveCamera).setViewOffset(
      size.width, size.height, shift.current.x, shift.current.y, size.width, size.height,
    );

    const f = flight.current;
    if (f) {
      // Move in angles, not a straight line, so the camera circles the globe.
      const now = new THREE.Spherical().setFromVector3(camera.position);
      const goal = new THREE.Spherical().setFromVector3(f.to);
      goal.phi = THREE.MathUtils.clamp(goal.phi, 0.2, Math.PI - 0.2);
      const turn = Math.atan2(Math.sin(goal.theta - now.theta), Math.cos(goal.theta - now.theta));
      const k = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
      now.theta += turn * k;
      now.phi += (goal.phi - now.phi) * k;
      now.radius += (f.distance - now.radius) * k;
      camera.position.setFromSpherical(now);
      if (Math.abs(turn) + Math.abs(goal.phi - now.phi) + Math.abs(f.distance - now.radius) < 0.004) {
        flight.current = null;
      }
    }
    c.autoRotate = !reducedMotion && !touched.current && hovered === null;
    c.update();
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      rotateSpeed={0.55}
      minDistance={1.7}
      maxDistance={8}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI - 0.15}
      autoRotateSpeed={0.5}
      onStart={() => {
        touched.current = true;
        flight.current = null;
      }}
    />
  );
}

export default function Globe({ insets, ...planet }: GlobeProps) {
  return (
    <Canvas
      flat
      dpr={[1, 2]}
      camera={{ fov: 42, position: [1.2, 0.9, 2.6], near: 0.1, far: 60 }}
      aria-hidden="true"
    >
      <Sky />
      <Planet {...planet} />
      <Rig
        selected={planet.selected}
        hovered={planet.hovered}
        insets={insets}
        reducedMotion={planet.reducedMotion}
      />
    </Canvas>
  );
}
