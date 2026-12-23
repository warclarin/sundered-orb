"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from "react";
import * as THREE from "three";
import { DOMAINS, TERRAINS } from "@/world/domains";
import {
  CENTERS,
  COMPASS,
  MAP_RADIUS,
  OCEAN,
  SHARE,
  SITES,
  fromMap,
  latitude,
  locate,
  longitude,
  toMap,
  type Vec3,
} from "@/world/geometry";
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
  flat: boolean;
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
  const uv = geometry.attributes.uv;
  const onMap = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const p: Vec3 = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const { index, gap } = locate(p);
    const ramp = THREE.MathUtils.smoothstep(gap, 0.001, 0.014);
    const lift = ramp * (index === OCEAN ? -0.008 : RISE[DOMAINS[index].terrain]);
    const r = 1 + lift;
    pos.setXYZ(i, p[0] * r, p[1] * r, p[2] * r);
    // Longitude comes from the grid column, so both edges of the map stay put.
    const lon = (Math.min(1, Math.max(0, uv.getX(i))) - 0.5) * Math.PI * 2;
    const [x, y] = toMap(lon, latitude(p));
    onMap.set([x, y, lift], i * 3);
  }
  geometry.setAttribute("onMap", new THREE.BufferAttribute(onMap, 3));
  return geometry;
}

interface PlanetProps extends Omit<GlobeProps, "insets"> {
  /** 0 on the globe, 1 on the flat map, in between while it unrolls. */
  unrolledRef: RefObject<number>;
}

function Planet({
  selected, hovered, flat, reducedMotion, onSelect, onHover, unrolledRef,
}: PlanetProps) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const outline = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => buildPlanet(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uSites: { value: SITES.map((s) => new THREE.Vector4(...s)) },
      uCompass: { value: new THREE.Vector3(...COMPASS) },
      uFlat: { value: 0 },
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
    const goal = flat ? 1 : 0;
    const step = THREE.MathUtils.damp(unrolledRef.current, goal, 5, Math.min(delta, 0.05));
    unrolledRef.current = reducedMotion || Math.abs(goal - step) < 0.002 ? goal : step;
    u.uFlat.value = unrolledRef.current;
    if (outline.current) outline.current.visible = unrolledRef.current < 0.02;
    if (!reducedMotion) u.uTime.value += Math.min(delta, 0.1);
  });

  const at = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const p = flat ? fromMap(e.point.x, e.point.y) : (e.point.toArray() as Vec3);
    const index = p ? locate(p).index : OCEAN;
    return index === OCEAN ? null : index;
  };

  return (
    <>
      <mesh geometry={geometry} raycast={() => null} frustumCulled={false}>
        <shaderMaterial
          ref={material}
          vertexShader={planetVertex}
          fragmentShader={planetFragment}
          uniforms={uniforms}
        />
      </mesh>
      {/* Ink outline: the same shape, slightly larger, seen from the inside. */}
      <mesh ref={outline} geometry={geometry} scale={1.013} raycast={() => null}>
        <meshBasicMaterial color="#101124" side={THREE.BackSide} />
      </mesh>
      {/* A plain ball or sheet to point at, far cheaper to test than the terrain. */}
      <mesh
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && e.buttons === 0) {
            onHover(at(e), e.nativeEvent.clientX, e.nativeEvent.clientY);
          }
        }}
        onPointerOut={() => onHover(null, 0, 0)}
        onClick={(e) => {
          const index = at(e);
          if (e.delta < 6 && index !== null) onSelect(index);
        }}
      >
        {flat ? (
          <planeGeometry args={[MAP_RADIUS * 4, MAP_RADIUS * 2]} />
        ) : (
          <sphereGeometry args={[1, 96, 64]} />
        )}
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

const MAP_POINTS = CENTERS.map((c) => toMap(longitude(c), latitude(c)));

/** Biggest regions get first claim on space for their name. */
const BY_SIZE = DOMAINS.map((_, i) => i).sort((a, b) => SHARE[b] - SHARE[a]);

type Box = [left: number, top: number, right: number, bottom: number];
const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Moves the lettering to match the camera. Every number in view is shown; a
 * name is shown when it would not run into other lettering.
 */
function placeLettering(
  items: HTMLCollection,
  camera: THREE.Camera,
  size: { width: number; height: number },
  unrolled: number,
  selected: number | null,
) {
  const settled = unrolled === 0 || unrolled === 1;
  const em = size.width <= 820 ? 14 : unrolled === 1 ? 16 : 18;
  const point = new THREE.Vector3();
  const away = new THREE.Vector3();
  const spots = new Map<number, [number, number]>();

  for (let i = 0; i < items.length; i++) {
    const c = CENTERS[i];
    if (unrolled === 1) point.set(MAP_POINTS[i][0], MAP_POINTS[i][1], 0.02);
    else point.set(c[0], c[1], c[2]).multiplyScalar(1.02);
    away.copy(camera.position).sub(point);
    const facing = unrolled === 1 ? 1 : away.dot(point) / away.length();
    const show = settled && facing > 0.3;
    const el = items[i] as HTMLElement;
    el.style.visibility = show ? "visible" : "hidden";
    if (!show) continue;
    point.project(camera);
    const x = ((point.x + 1) / 2) * size.width;
    const y = ((1 - point.y) / 2) * size.height;
    spots.set(i, [x, y]);
    el.style.fontSize = `${i === selected ? em * 1.4 : em}px`;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -0.5em)`;
  }

  // Numbers sit on the spot itself, with the name on the line below.
  const taken = new Map<number, Box[]>();
  for (const [i, [x, y]] of spots) {
    taken.set(i, [[x - em * 0.55, y - em * 0.5, x + em * 0.55, y + em * 0.5]]);
  }
  const order = selected === null ? BY_SIZE : [selected, ...BY_SIZE.filter((i) => i !== selected)];
  for (const i of order) {
    const spot = spots.get(i);
    if (!spot) continue;
    const [x, y] = spot;
    const scale = i === selected ? em * 1.4 : em;
    const half = DOMAINS[i].name.length * scale * 0.235 + 3;
    const box: Box = [x - half, y + scale * 0.5, x + half, y + scale * 1.5];
    const clear = [...taken].every(([j, boxes]) => j === i || !boxes.some((o) => overlaps(box, o)));
    items[i].classList.toggle("is-short", !clear && i !== selected);
    if (clear || i === selected) taken.get(i)?.push(box);
  }
}

function Lettering({
  labelsRef, unrolledRef, selected,
}: {
  labelsRef: RefObject<HTMLDivElement | null>;
  unrolledRef: RefObject<number>;
  selected: number | null;
}) {
  useFrame(({ camera, size }) => {
    if (labelsRef.current) {
      placeLettering(labelsRef.current.children, camera, size, unrolledRef.current, selected);
    }
  });
  return null;
}

type RigProps = Pick<GlobeProps, "selected" | "hovered" | "flat" | "insets" | "reducedMotion">;

const HALF_VIEW = Math.tan((21 * Math.PI) / 180);

function Rig({ selected, hovered, flat, insets, reducedMotion }: RigProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const flight = useRef<{ facing: THREE.Vector3 | null; target: THREE.Vector3; distance: number } | null>(null);
  const touched = useRef(false);
  const placed = useRef(false);
  const shift = useRef({ x: 0, y: 0 });
  const size = useThree((s) => s.size);

  // Step back far enough for the globe or map to fit between the panels.
  const openWidth = Math.max(size.width - insets.left - insets.right, 200);
  const openHeight = Math.max(size.height - insets.bottom, 200);
  const home = flat
    ? Math.max(
        (MAP_RADIUS * 1.2 * size.height) / openHeight,
        (MAP_RADIUS * 2.12 * size.height) / openWidth,
      ) / HALF_VIEW
    : THREE.MathUtils.clamp((2.85 * size.height) / Math.min(openWidth, openHeight), 2.9, 9);

  const wasFlat = useRef(flat);
  useEffect(() => {
    const switched = wasFlat.current !== flat;
    wasFlat.current = flat;
    if (selected === null && !switched && !flat) return;
    touched.current = true;
    if (flat) {
      const [x, y] = selected === null ? [0, 0] : MAP_POINTS[selected];
      flight.current = {
        facing: new THREE.Vector3(0, 0, 1),
        target: new THREE.Vector3(x * 0.45, y * 0.45, 0),
        distance: selected === null ? home : home * 0.8,
      };
    } else {
      flight.current = {
        facing: selected === null ? null : new THREE.Vector3(...CENTERS[selected]),
        target: new THREE.Vector3(),
        distance: selected === null ? home : home * 0.92,
      };
    }
  }, [selected, flat, home]);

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
    const offset = camera.position.clone().sub(c.target);
    const k = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
    if (f) {
      // Move in angles, not a straight line, so the camera circles the globe.
      const now = new THREE.Spherical().setFromVector3(offset);
      const goal = new THREE.Spherical().setFromVector3(f.facing ?? offset);
      goal.phi = THREE.MathUtils.clamp(goal.phi, 0.2, Math.PI - 0.2);
      const turn = Math.atan2(Math.sin(goal.theta - now.theta), Math.cos(goal.theta - now.theta));
      now.theta += turn * k;
      now.phi += (goal.phi - now.phi) * k;
      now.radius += (f.distance - now.radius) * k;
      offset.setFromSpherical(now);
      c.target.lerp(f.target, k);
      const left = Math.abs(turn) + Math.abs(goal.phi - now.phi) + Math.abs(f.distance - now.radius);
      if (left + c.target.distanceTo(f.target) < 0.004) flight.current = null;
    } else if (flat) {
      // Keep the map within reach when it is dragged about.
      c.target.x = THREE.MathUtils.clamp(c.target.x, -MAP_RADIUS * 2, MAP_RADIUS * 2);
      c.target.y = THREE.MathUtils.clamp(c.target.y, -MAP_RADIUS, MAP_RADIUS);
      c.target.z = 0;
    } else {
      c.target.lerp(new THREE.Vector3(), k);
    }
    camera.position.copy(c.target).add(offset);
    c.autoRotate = !reducedMotion && !flat && !touched.current && hovered === null;
    c.update();
  });

  return (
    <OrbitControls
      ref={controls}
      enableRotate={!flat}
      enablePan={flat}
      mouseButtons={{
        LEFT: flat ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
      touches={{
        ONE: flat ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      rotateSpeed={0.55}
      minDistance={flat ? 1 : 1.7}
      maxDistance={16}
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
  const unrolledRef = useRef(0);
  const labelsRef = useRef<HTMLDivElement>(null);
  const { selected, hovered, flat, reducedMotion } = planet;
  return (
    <>
      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ fov: 42, position: [1.55, 0.95, 2.3], near: 0.1, far: 60 }}
        aria-hidden="true"
      >
        <Sky />
        <Planet {...planet} unrolledRef={unrolledRef} />
        <Rig {...{ selected, hovered, flat, insets, reducedMotion }} />
        <Lettering labelsRef={labelsRef} unrolledRef={unrolledRef} selected={selected} />
      </Canvas>
      <div ref={labelsRef} className="lettering" aria-hidden="true">
        {DOMAINS.map((d, i) => (
          <div key={d.id} className={i === selected ? "is-chosen" : undefined}>
            <b>{i + 1}</b>
            <span>{d.name}</span>
          </div>
        ))}
      </div>
    </>
  );
}
