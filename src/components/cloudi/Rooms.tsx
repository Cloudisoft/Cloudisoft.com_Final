import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Activity, Room } from "./schedule";

/* Cloudi's home: seven small dioramas built from primitives so they cost
   almost nothing to download. Cloudi floats at the origin; the floor is at
   y = -1, the back wall at z = -2.2 and the left wall at x = -3.4. */

const FLOOR = -1;
const BACK = -2.2;
const LEFT = -3.4;

type MatProps = { color: string; rough?: number; metal?: number; emissive?: string; ei?: number; transparent?: boolean; opacity?: number };
function M({ color, rough = 0.7, metal = 0, emissive, ei = 1, transparent, opacity }: MatProps) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      emissive={emissive ?? "#000000"}
      emissiveIntensity={emissive ? ei : 0}
      transparent={transparent}
      opacity={opacity}
    />
  );
}
type V = [number, number, number];
function Box({ p, s, c, r, rough, metal, emissive, ei, shadow = true }: { p: V; s: V; c: string; r?: V; rough?: number; metal?: number; emissive?: string; ei?: number; shadow?: boolean }) {
  return (
    <mesh position={p} rotation={r} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
      <M color={c} rough={rough} metal={metal} emissive={emissive} ei={ei} />
    </mesh>
  );
}
function Cyl({ p, rt, rb, h, c, r, seg = 20, rough, metal, emissive, ei }: { p: V; rt: number; rb: number; h: number; c: string; r?: V; seg?: number; rough?: number; metal?: number; emissive?: string; ei?: number }) {
  return (
    <mesh position={p} rotation={r} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <M color={c} rough={rough} metal={metal} emissive={emissive} ei={ei} />
    </mesh>
  );
}
function Ball({ p, rad, c, s, rough, emissive, ei }: { p: V; rad: number; c: string; s?: V; rough?: number; emissive?: string; ei?: number }) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[rad, 20, 14]} />
      <M color={c} rough={rough} emissive={emissive} ei={ei} />
    </mesh>
  );
}

// ------------------------------------------------------------ shared pieces
function Shell({ wall, floor, side }: { wall: string; floor: string; side?: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, 0]} receiveShadow>
        <planeGeometry args={[12, 9]} />
        <M color={floor} rough={0.85} />
      </mesh>
      <mesh position={[0, 1.6, BACK]} receiveShadow>
        <planeGeometry args={[12, 5.2]} />
        <M color={wall} rough={0.95} />
      </mesh>
      <mesh position={[LEFT, 1.6, 1.3]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[7, 5.2]} />
        <M color={side ?? wall} rough={0.95} />
      </mesh>
      {/* skirting */}
      <Box p={[0, FLOOR + 0.06, BACK + 0.02]} s={[12, 0.12, 0.04]} c="#f3ecdf" shadow={false} />
    </group>
  );
}

function skyColor(day: number) {
  return new THREE.Color("#0b1238").lerp(new THREE.Color("#8fd0ff"), day);
}

function Snow({ area, count = 70, fall = 0.35, size = 0.05 }: { area: [number, number, number, number, number, number]; count?: number; fall?: number; size?: number }) {
  const ref = useRef<THREE.Points>(null);
  const [x0, x1, y0, y1, z0, z1] = area;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      a[i * 3] = x0 + Math.random() * (x1 - x0);
      a[i * 3 + 1] = y0 + Math.random() * (y1 - y0);
      a[i * 3 + 2] = z0 + Math.random() * (z1 - z0);
    }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count, x0, x1, y0, y1, z0, z1]);
  useFrame((st, dt) => {
    const a = geo.attributes.position.array as Float32Array;
    const t = st.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] -= fall * dt * (0.6 + (i % 5) * 0.12);
      a[i * 3] += Math.sin(t + i) * 0.002;
      if (a[i * 3 + 1] < y0) a[i * 3 + 1] = y1;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#ffffff" size={size} sizeAttenuation transparent opacity={0.9} depthWrite={false} />
    </points>
  );
}

function Window({ x, y = 1.25, w = 1.6, h = 1.4, day, festive }: { x: number; y?: number; w?: number; h?: number; day: number; festive: boolean }) {
  const sky = skyColor(day);
  return (
    <group position={[x, y, BACK + 0.01]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={sky} toneMapped={false} />
      </mesh>
      {day < 0.35 ? (
        <mesh position={[w * 0.25, h * 0.22, 0.01]}>
          <circleGeometry args={[0.13, 24]} />
          <meshBasicMaterial color="#fff6d8" toneMapped={false} />
        </mesh>
      ) : (
        <mesh position={[-w * 0.2, h * 0.2, 0.01]}>
          <circleGeometry args={[0.16, 24]} />
          <meshBasicMaterial color="#fff1a8" toneMapped={false} />
        </mesh>
      )}
      {/* distant hills */}
      <mesh position={[0, -h * 0.38, 0.015]}>
        <planeGeometry args={[w, h * 0.24]} />
        <meshBasicMaterial color={festive ? "#e9f2ff" : new THREE.Color("#1b3a2a").lerp(new THREE.Color("#6fb36a"), day)} />
      </mesh>
      {festive && <Snow area={[-w / 2, w / 2, -h / 2, h / 2, 0.02, 0.04]} count={55} fall={0.25} size={0.035} />}
      {/* frame + cross bars */}
      {[[0, h / 2, w + 0.12, 0.08], [0, -h / 2, w + 0.12, 0.1], [0, 0, 0.05, h]].map(([px, py, sw, sh], i) => (
        <Box key={i} p={[px, py, 0.04]} s={[sw, sh, 0.06]} c="#f5efe6" shadow={false} />
      ))}
      {[-w / 2, w / 2].map((px) => <Box key={px} p={[px, 0, 0.04]} s={[0.08, h + 0.08, 0.06]} c="#f5efe6" shadow={false} />)}
      <Box p={[0, h * 0.08, 0.04]} s={[w, 0.04, 0.05]} c="#f5efe6" shadow={false} />
      {/* curtains */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * (w / 2 + 0.22), -0.05, 0.08]} castShadow>
          <boxGeometry args={[0.32, h + 0.5, 0.06]} />
          <M color="#3d4b8f" rough={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Clock({ p, rot }: { p: V; rot?: V }) {
  const hRef = useRef<THREE.Mesh>(null);
  const mRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const d = new Date();
    const m = d.getMinutes() + d.getSeconds() / 60;
    const hh = (d.getHours() % 12) + m / 60;
    if (mRef.current) mRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (hRef.current) hRef.current.rotation.z = -(hh / 12) * Math.PI * 2;
  });
  return (
    <group position={p} rotation={rot}>
      <mesh><cylinderGeometry args={[0.32, 0.32, 0.05, 32]} /><M color="#f8f4ea" /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <torusGeometry args={[0.32, 0.03, 8, 32]} />
        <M color="#c08a3e" metal={0.6} rough={0.3} />
      </mesh>
      <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <mesh ref={hRef}><boxGeometry args={[0.03, 0.34, 0.01]} /><M color="#222" /></mesh>
        <mesh ref={mRef}><boxGeometry args={[0.02, 0.5, 0.01]} /><M color="#222" /></mesh>
      </group>
    </group>
  );
}

function Plant({ p, s = 1 }: { p: V; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.18, 0]} rt={0.22} rb={0.16} h={0.36} c="#c2663a" />
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return <Ball key={i} p={[Math.cos(a) * 0.14, 0.55 + (i % 3) * 0.12, Math.sin(a) * 0.14]} rad={0.17} s={[0.7, 1.4, 0.45]} c={i % 2 ? "#2f9e4f" : "#3fb35f"} />;
      })}
    </group>
  );
}

function Frame({ p, w = 0.9, h = 0.7, art }: { p: V; w?: number; h?: number; art: string }) {
  return (
    <group position={p}>
      <Box p={[0, 0, 0]} s={[w + 0.1, h + 0.1, 0.05]} c="#d4a15a" metal={0.3} rough={0.4} shadow={false} />
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={art} roughness={0.9} />
      </mesh>
      <mesh position={[-w * 0.15, -h * 0.05, 0.035]}>
        <circleGeometry args={[h * 0.25, 20]} />
        <meshStandardMaterial color="#ffd166" />
      </mesh>
    </group>
  );
}

function Lamp({ p, color = "#ffd9a0", power = 6 }: { p: V; color?: string; power?: number }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.03, 0]} rt={0.14} rb={0.16} h={0.06} c="#3a3a46" metal={0.4} />
      <Cyl p={[0, 0.3, 0]} rt={0.02} rb={0.02} h={0.55} c="#3a3a46" metal={0.4} />
      <Cyl p={[0, 0.66, 0]} rt={0.14} rb={0.24} h={0.26} c="#fff3d6" emissive={color} ei={1.2} />
      <pointLight position={[0, 0.6, 0.15]} color={color} intensity={power} distance={4} decay={2} />
    </group>
  );
}

// ------------------------------------------------------------- festive set
function Tree({ p, s = 1 }: { p: V; s?: number }) {
  const lights = useRef<THREE.Group>(null);
  useFrame((st) => {
    lights.current?.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 1.2 + Math.sin(st.clock.elapsedTime * 3 + i * 1.7) * 0.9;
    });
  });
  const cols = ["#ff3b5c", "#ffd93d", "#5eead4", "#c084fc", "#4ade80"];
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.15, 0]} rt={0.08} rb={0.1} h={0.3} c="#6b3f1d" />
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.55 + i * 0.42, 0]} castShadow>
          <coneGeometry args={[0.62 - i * 0.16, 0.7, 20]} />
          <M color={["#1f7a3c", "#238a43", "#2a9a4c"][i]} rough={0.8} />
        </mesh>
      ))}
      <group ref={lights}>
        {Array.from({ length: 16 }, (_, i) => {
          const y = 0.35 + (i / 16) * 1.25;
          const r = 0.58 - (i / 16) * 0.45;
          const a = i * 2.3;
          return (
            <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
              <sphereGeometry args={[0.045, 10, 8]} />
              <meshStandardMaterial color={cols[i % 5]} emissive={cols[i % 5]} emissiveIntensity={1.5} />
            </mesh>
          );
        })}
      </group>
      <mesh position={[0, 1.72, 0]} rotation={[0, 0, Math.PI / 10]}>
        <octahedronGeometry args={[0.13, 0]} />
        <meshStandardMaterial color="#ffd76a" emissive="#ffb703" emissiveIntensity={2} />
      </mesh>
      <pointLight position={[0, 1, 0.5]} color="#ffcf7a" intensity={2.5} distance={3} />
    </group>
  );
}
function Gifts({ p }: { p: V }) {
  const g: [V, V, string, string][] = [
    [[0, 0.18, 0], [0.42, 0.36, 0.42], "#d61f36", "#ffd76a"],
    [[0.42, 0.13, 0.12], [0.3, 0.26, 0.3], "#1f7a3c", "#ffffff"],
    [[-0.35, 0.11, 0.2], [0.26, 0.22, 0.26], "#2563eb", "#ffd76a"],
  ];
  return (
    <group position={p}>
      {g.map(([pp, s, c, rb], i) => (
        <group key={i} position={pp}>
          <Box p={[0, 0, 0]} s={s} c={c} rough={0.5} />
          <Box p={[0, 0, 0]} s={[s[0] * 0.18, s[1] + 0.01, s[2] + 0.01]} c={rb} rough={0.4} />
          <Box p={[0, 0, 0]} s={[s[0] + 0.01, s[1] + 0.01, s[2] * 0.18]} c={rb} rough={0.4} />
        </group>
      ))}
    </group>
  );
}
function Garland({ y = 2.85, from = -3.3, to = 3.3, z = BACK + 0.08 }: { y?: number; from?: number; to?: number; z?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((st) => {
    ref.current?.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m.emissive) m.emissiveIntensity = 1 + Math.sin(st.clock.elapsedTime * 2.5 + i) * 0.8;
    });
  });
  const n = 22;
  const cols = ["#ff3b5c", "#ffd93d", "#5eead4", "#c084fc", "#4ade80"];
  const pts = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const x = from + (to - from) * t;
    return [x, y - Math.sin(((t * 4) % 1) * Math.PI) * 0.22, z] as V;
  });
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), [from, to, y, z]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 80, 0.07, 6, false]} />
        <M color="#1d6b35" rough={0.9} />
      </mesh>
      <group ref={ref}>
        {pts.map((q, i) => (
          <mesh key={i} position={[q[0], q[1] - 0.1, q[2] + 0.05]}>
            <sphereGeometry args={[0.05, 10, 8]} />
            <meshStandardMaterial color={cols[i % 5]} emissive={cols[i % 5]} emissiveIntensity={1.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
function Stocking({ p }: { p: V }) {
  return (
    <group position={p}>
      <Box p={[0, 0, 0]} s={[0.22, 0.42, 0.08]} c="#d61f36" />
      <Box p={[0.08, -0.22, 0]} s={[0.34, 0.16, 0.08]} c="#d61f36" />
      <Box p={[0, 0.22, 0.01]} s={[0.28, 0.1, 0.1]} c="#ffffff" rough={1} />
    </group>
  );
}

// ---------------------------------------------------------------- the rooms
function Bedroom({ day, festive }: { day: number; festive: boolean }) {
  return (
    <group>
      <Shell wall="#cdb8e8" floor="#b98b62" side="#bfa9dc" />
      <Window x={-1.6} day={day} festive={festive} />
      {/* bed */}
      <Box p={[0, -0.78, -0.4]} s={[2.9, 0.42, 2.2]} c="#8a5a3b" />
      <Box p={[0, -0.47, -0.4]} s={[2.75, 0.22, 2.05]} c="#fffaf2" rough={0.9} />
      <Box p={[0, -0.36, 0.3]} s={[2.85, 0.12, 1.1]} c="#7c8cf0" rough={0.95} />
      <Box p={[0, -0.1, -1.55]} s={[2.9, 1.3, 0.16]} c="#8a5a3b" />
      <Ball p={[-0.7, -0.24, -1.15]} rad={0.36} s={[1.2, 0.42, 0.65]} c="#ffffff" rough={1} />
      <Ball p={[0.7, -0.24, -1.15]} rad={0.36} s={[1.2, 0.42, 0.65]} c="#ffe1ec" rough={1} />
      {/* nightstand + lamp + alarm clock */}
      <Box p={[2.05, -0.62, -1.2]} s={[0.8, 0.76, 0.7]} c="#9b6b48" />
      <Box p={[2.05, -0.62, -0.84]} s={[0.6, 0.06, 0.02]} c="#d9b38c" shadow={false} />
      <Lamp p={[2.15, -0.24, -1.3]} />
      <Box p={[1.8, -0.15, -1.05]} s={[0.24, 0.16, 0.12]} c="#ff6b6b" emissive="#ff3b3b" ei={0.25} />
      {/* rug, art, bookshelf */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.01, 1.4]} receiveShadow>
        <circleGeometry args={[1.3, 40]} />
        <M color="#f1c6d8" rough={1} />
      </mesh>
      <Frame p={[1.3, 1.5, BACK + 0.03]} art="#a7d8f0" />
      <Box p={[-2.95, 0.6, -0.4]} s={[0.4, 0.06, 1.3]} c="#f5efe6" />
      {["#f97316", "#22c55e", "#3b82f6", "#eab308", "#ec4899"].map((c, i) => (
        <Box key={c} p={[-2.95, 0.82, -0.9 + i * 0.22]} s={[0.3, 0.38 + (i % 2) * 0.06, 0.16]} c={c} />
      ))}
      <Plant p={[-2.6, FLOOR, 1.5]} s={0.9} />
      {festive && (
        <>
          <Tree p={[-2.45, FLOOR, -1.2]} s={0.95} />
          <Gifts p={[-1.7, FLOOR, -0.4]} />
          <Garland />
          <Stocking p={[2.45, 0.5, BACK + 0.08]} />
        </>
      )}
    </group>
  );
}

function Monitor({ p, r }: { p: V; r: V }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 160;
    const g = c.getContext("2d")!;
    g.fillStyle = "#0f172a"; g.fillRect(0, 0, 256, 160);
    const cols = ["#f472b6", "#60a5fa", "#fbbf24", "#34d399", "#c084fc"];
    for (let i = 0; i < 12; i++) {
      g.fillStyle = cols[i % 5];
      g.fillRect(14 + (i % 3) * 18, 14 + i * 11, 40 + ((i * 37) % 120), 6);
    }
    g.fillStyle = "#ffb01f"; g.beginPath(); g.arc(212, 40, 18, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <group position={p} rotation={r}>
      <Box p={[0, 0.42, 0]} s={[1.05, 0.66, 0.05]} c="#1f2937" metal={0.4} rough={0.3} />
      <mesh position={[0, 0.42, 0.03]}>
        <planeGeometry args={[0.96, 0.58]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <Cyl p={[0, 0.06, 0]} rt={0.03} rb={0.03} h={0.12} c="#374151" />
      <Box p={[0, 0, 0]} s={[0.36, 0.02, 0.22]} c="#374151" />
      <pointLight position={[0, 0.45, 0.4]} color="#8ab4ff" intensity={1.6} distance={2.2} />
    </group>
  );
}

function Office({ day, festive }: { day: number; festive: boolean }) {
  return (
    <group>
      <Shell wall="#cfe3f5" floor="#a87b55" side="#bcd6ee" />
      <Window x={1.5} day={day} festive={festive} />
      {/* desk in front of Cloudi */}
      <Box p={[0, -0.62, 0.95]} s={[3.2, 0.08, 1.0]} c="#e7cfa8" rough={0.5} />
      {[-1.5, 1.5].map((x) => <Box key={x} p={[x, -0.82, 0.95]} s={[0.08, 0.36, 0.9]} c="#c9a97e" />)}
      <Box p={[0, -0.565, 0.78]} s={[0.9, 0.035, 0.3]} c="#2b2f3a" rough={0.4} />
      <Monitor p={[-1.0, -0.58, 0.92]} r={[0, 0.6, 0]} />
      <Box p={[0.95, -0.56, 0.8]} s={[0.12, 0.02, 0.18]} c="#2b2f3a" />
      <Cyl p={[1.35, -0.5, 1.05]} rt={0.08} rb={0.07} h={0.16} c="#ffffff" />
      <Plant p={[1.25, -0.58, 0.5]} s={0.5} />
      {/* shelf with books + trophies */}
      <Box p={[-1.5, 1.3, BACK + 0.15]} s={[2.0, 0.06, 0.3]} c="#f5efe6" />
      {["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#06b6d4"].map((c, i) => (
        <Box key={c} p={[-2.3 + i * 0.2, 1.52, BACK + 0.15]} s={[0.16, 0.38 + (i % 3) * 0.05, 0.24]} c={c} />
      ))}
      <Ball p={[-0.8, 1.45, BACK + 0.15]} rad={0.11} c="#ffd76a" rough={0.2} />
      <Clock p={[-1.5, 2.25, BACK + 0.04]} rot={[Math.PI / 2, 0, 0]} />
      <Frame p={[-3.37, 1.2, 0.2]} w={1} h={0.7} art="#ffb4a2" />
      <Lamp p={[-2.6, FLOOR, -1.4]} power={4} />
      {festive && (
        <>
          <Tree p={[2.6, FLOOR, -1.3]} s={0.9} />
          <Gifts p={[2.4, FLOOR, -0.3]} />
          <Garland />
        </>
      )}
    </group>
  );
}

function Steam({ p }: { p: V }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    g.current?.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.5 + i / 3) % 1;
      c.position.y = t * 0.5;
      c.position.x = Math.sin(t * 6 + i) * 0.04;
      c.scale.setScalar(0.5 + t);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.45;
    });
  });
  return (
    <group ref={g} position={p}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} /></mesh>
      ))}
    </group>
  );
}

function Coffee({ day, festive }: { day: number; festive: boolean }) {
  return (
    <group>
      <Shell wall="#f4d7b5" floor="#7a5236" side="#ecc89f" />
      <Window x={-2.0} w={1.3} day={day} festive={festive} />
      {/* counter + espresso machine */}
      <Box p={[1.2, -0.45, -1.7]} s={[3.6, 1.1, 0.8]} c="#5b3a26" />
      <Box p={[1.2, 0.12, -1.7]} s={[3.7, 0.06, 0.86]} c="#f3ead8" rough={0.3} />
      <Box p={[0.6, 0.45, -1.8]} s={[0.8, 0.6, 0.5]} c="#c0c4cc" metal={0.8} rough={0.25} />
      <Box p={[0.6, 0.42, -1.53]} s={[0.5, 0.12, 0.05]} c="#1f2937" emissive="#22c55e" ei={0.6} />
      <Cyl p={[0.45, 0.18, -1.5]} rt={0.06} rb={0.05} h={0.1} c="#ffffff" />
      <Steam p={[0.45, 0.25, -1.5]} />
      {/* jars + shelf */}
      <Box p={[1.6, 1.25, BACK + 0.15]} s={[2.4, 0.05, 0.3]} c="#f3ead8" />
      {["#a16207", "#78350f", "#fbbf24", "#92400e", "#d97706"].map((c, i) => (
        <Cyl key={c} p={[0.65 + i * 0.45, 1.42, BACK + 0.15]} rt={0.11} rb={0.11} h={0.3} c={c} rough={0.3} />
      ))}
      {/* pendant lights */}
      {[0.3, 1.6, 2.8].map((x) => (
        <group key={x} position={[x, 2.4, -1.4]}>
          <Cyl p={[0, 0.5, 0]} rt={0.008} rb={0.008} h={1} c="#111" />
          <Ball p={[0, 0, 0]} rad={0.15} c="#fff1c1" emissive="#ffcf70" ei={2} />
          <pointLight color="#ffcf70" intensity={2.2} distance={3.5} />
        </group>
      ))}
      {/* cafe table */}
      <Cyl p={[2.1, -0.4, 0.7]} rt={0.55} rb={0.55} h={0.05} c="#f8f1e3" />
      <Cyl p={[2.1, -0.7, 0.7]} rt={0.04} rb={0.12} h={0.6} c="#3a2a1f" />
      <Cyl p={[2.0, -0.32, 0.6]} rt={0.07} rb={0.06} h={0.12} c="#ffffff" />
      <Ball p={[2.3, -0.33, 0.8]} rad={0.09} s={[1.3, 0.5, 1]} c="#d4914a" />
      <Frame p={[-0.4, 1.5, BACK + 0.03]} w={0.7} h={0.9} art="#f9c6a0" />
      <Plant p={[-2.8, FLOOR, 1.2]} />
      {festive && (
        <>
          <Tree p={[-2.6, FLOOR, -1.0]} s={0.9} />
          <Garland y={2.95} />
          <Gifts p={[2.9, FLOOR, 1.5]} />
        </>
      )}
    </group>
  );
}

function Fitness({ day, festive }: { day: number; festive: boolean }) {
  return (
    <group>
      <Shell wall="#c9f0e0" floor="#9c7a5c" side="#b4e6d0" />
      <Window x={1.7} day={day} festive={festive} />
      {/* yoga mat under Cloudi */}
      <Box p={[0, FLOOR + 0.015, 0.2]} s={[1.4, 0.03, 2.4]} c="#a78bfa" rough={0.9} shadow={false} />
      {/* mirror */}
      <Box p={[-1.4, 1.0, BACK + 0.04]} s={[1.5, 2.2, 0.04]} c="#dbeafe" metal={0.9} rough={0.05} />
      {/* wall bars */}
      {[-3.3].map((x) => (
        <group key={x}>
          {[-0.4, 0.4].map((z) => <Box key={z} p={[x, 0.6, -1.2 + z]} s={[0.08, 3.2, 0.08]} c="#c49464" />)}
          {Array.from({ length: 9 }, (_, i) => <Cyl key={i} p={[x, -0.7 + i * 0.33, -1.2]} rt={0.025} rb={0.025} h={0.8} r={[Math.PI / 2, 0, 0]} c="#c49464" />)}
        </group>
      ))}
      {/* kettlebell, ball, bottle */}
      <Ball p={[1.8, -0.8, 0.6]} rad={0.2} c="#ef4444" rough={0.4} />
      <mesh position={[1.8, -0.55, 0.6]} rotation={[0, 0, 0]}><torusGeometry args={[0.1, 0.03, 8, 16, Math.PI]} /><M color="#ef4444" /></mesh>
      <Ball p={[2.6, -0.55, -0.6]} rad={0.45} c="#38bdf8" rough={0.5} />
      <Cyl p={[1.3, -0.82, 1.2]} rt={0.07} rb={0.07} h={0.36} c="#22d3ee" rough={0.2} />
      <Frame p={[2.3, 1.6, BACK + 0.03]} w={0.7} h={0.5} art="#fde68a" />
      <Clock p={[0.4, 2.3, BACK + 0.04]} rot={[Math.PI / 2, 0, 0]} />
      {festive && (
        <>
          <Tree p={[-2.5, FLOOR, 0.6]} s={0.85} />
          <Garland />
        </>
      )}
    </group>
  );
}

function Dining({ day, festive }: { day: number; festive: boolean }) {
  const flame = useRef<THREE.PointLight>(null);
  useFrame((st) => {
    if (flame.current) flame.current.intensity = 1.6 + Math.sin(st.clock.elapsedTime * 13) * 0.25 + Math.sin(st.clock.elapsedTime * 7) * 0.2;
  });
  return (
    <group>
      <Shell wall="#f6dcc8" floor="#8b5e3c" side="#efcdb3" />
      <Window x={-1.6} day={day} festive={festive} />
      {/* table in front */}
      <Box p={[0, -0.62, 0.95]} s={[3.0, 0.08, 1.1]} c="#a86d43" rough={0.45} />
      <Box p={[0, -0.575, 0.95]} s={[2.9, 0.01, 0.5]} c={festive ? "#d61f36" : "#f2e8d8"} rough={0.9} shadow={false} />
      {[-1.35, 1.35].map((x) => <Box key={x} p={[x, -0.82, 0.95]} s={[0.1, 0.36, 0.9]} c="#8a5634" />)}
      {/* plates + food */}
      <Cyl p={[0, -0.56, 0.85]} rt={0.28} rb={0.24} h={0.03} c="#ffffff" rough={0.3} />
      <Ball p={[0, -0.51, 0.85]} rad={0.16} s={[1, 0.4, 1]} c="#f59e0b" />
      <Ball p={[0.08, -0.47, 0.82]} rad={0.05} c="#16a34a" />
      <Cyl p={[0.9, -0.56, 0.95]} rt={0.18} rb={0.15} h={0.03} c="#ffffff" />
      <Ball p={[0.9, -0.52, 0.95]} rad={0.1} c="#ef4444" />
      <Cyl p={[-0.8, -0.48, 1.0]} rt={0.07} rb={0.05} h={0.2} c="#c7e9ff" rough={0.1} />
      {/* candles */}
      {[-1.1, -1.25].map((x, i) => (
        <group key={x} position={[x, -0.45, 0.85 + i * 0.15]}>
          <Cyl p={[0, 0, 0]} rt={0.035} rb={0.035} h={0.24 + i * 0.06} c="#fff8e6" />
          <Ball p={[0, 0.16 + i * 0.03, 0]} rad={0.03} s={[0.8, 1.6, 0.8]} c="#ffd27a" emissive="#ffb703" ei={3} />
        </group>
      ))}
      <pointLight ref={flame} position={[-1.15, -0.1, 1.0]} color="#ffb35c" intensity={1.6} distance={3} />
      {/* chairs + pendant */}
      {[-1.9, 1.9].map((x) => (
        <group key={x} position={[x, 0, 0.3]}>
          <Box p={[0, -0.6, 0]} s={[0.6, 0.06, 0.6]} c="#6b4226" />
          <Box p={[x > 0 ? 0.27 : -0.27, -0.25, 0]} s={[0.06, 0.7, 0.6]} c="#6b4226" />
          {[-0.25, 0.25].map((z) => <Box key={z} p={[0, -0.82, z]} s={[0.05, 0.36, 0.05]} c="#6b4226" />)}
        </group>
      ))}
      <group position={[0, 2.2, 0.3]}>
        <Cyl p={[0, 0.6, 0]} rt={0.01} rb={0.01} h={1.2} c="#111" />
        <Cyl p={[0, 0, 0]} rt={0.12} rb={0.45} h={0.3} c="#1f2937" emissive="#ffcf70" ei={0.3} />
        <pointLight position={[0, -0.2, 0]} color="#ffd9a0" intensity={3} distance={4} />
      </group>
      <Frame p={[1.4, 1.4, BACK + 0.03]} w={1.2} h={0.8} art="#c7d2fe" />
      <Plant p={[2.8, FLOOR, -1.4]} />
      {festive && (
        <>
          <Tree p={[-2.6, FLOOR, -1.2]} s={0.95} />
          <Garland />
          <Ball p={[0.45, -0.5, 0.75]} rad={0.07} c="#ffd76a" rough={0.2} />
        </>
      )}
    </group>
  );
}

function Flower({ p, c }: { p: V; c: string }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.2, 0]} rt={0.015} rb={0.015} h={0.4} c="#15803d" seg={6} />
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return <Ball key={i} p={[Math.cos(a) * 0.07, 0.42, Math.sin(a) * 0.07]} rad={0.055} c={c} />;
      })}
      <Ball p={[0, 0.43, 0]} rad={0.045} c="#fde047" />
    </group>
  );
}

function Drops({ on }: { on: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    if (!g.current) return;
    g.current.visible = on;
    g.current.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 1.4 + i / 8) % 1;
      c.position.set(1.42 + t * 0.35, 0.1 - t * t * 1.2, 0.55 + Math.sin(i) * 0.06);
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i}><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.4} transparent opacity={0.85} /></mesh>
      ))}
    </group>
  );
}

function Garden({ day, festive, activity }: { day: number; festive: boolean; activity: Activity }) {
  const sky = skyColor(day);
  return (
    <group>
      <mesh position={[0, 2, -4.5]}>
        <planeGeometry args={[20, 9]} />
        <meshBasicMaterial color={sky} toneMapped={false} />
      </mesh>
      <mesh position={day < 0.35 ? [3, 3.2, -4.4] : [-3, 3.3, -4.4]}>
        <circleGeometry args={[0.45, 32]} />
        <meshBasicMaterial color={day < 0.35 ? "#fff6d8" : "#fff1a8"} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, 0]} receiveShadow>
        <planeGeometry args={[20, 12]} />
        <M color={festive ? "#f1f5ff" : "#5fae4f"} rough={1} />
      </mesh>
      {/* hills */}
      {[[-4, -3.8, 2.2, "#4f9a43"], [3.5, -4, 2.6, "#5aa64c"]].map(([x, z, r, c], i) => (
        <mesh key={i} position={[x as number, FLOOR, z as number]} scale={[1.6, 0.7, 1]}>
          <sphereGeometry args={[r as number, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <M color={festive ? "#e6eeff" : (c as string)} rough={1} />
        </mesh>
      ))}
      {/* fence */}
      {Array.from({ length: 15 }, (_, i) => <Box key={i} p={[-4.2 + i * 0.6, -0.55, -2.4]} s={[0.12, 0.9, 0.06]} c="#f5efe6" />)}
      {[-0.35, -0.75].map((y) => <Box key={y} p={[0, y, -2.38]} s={[8.6, 0.08, 0.04]} c="#f5efe6" />)}
      {/* tree */}
      <Cyl p={[-2.6, -0.1, -1.3]} rt={0.14} rb={0.2} h={1.8} c="#7c4a24" />
      {[[0, 1.1, 0, 0.85], [-0.45, 0.85, 0.2, 0.6], [0.45, 0.9, 0.1, 0.62]].map(([x, y, z, r], i) => (
        <Ball key={i} p={[-2.6 + x, y, -1.3 + z]} rad={r} c={festive ? "#2f6b3a" : "#3fa34d"} rough={0.9} />
      ))}
      {/* flower bed by Cloudi (the watering target) */}
      <Box p={[2.1, -0.9, 0.6]} s={[1.5, 0.2, 0.7]} c="#7a4b2a" />
      {["#f472b6", "#fb7185", "#c084fc", "#facc15", "#60a5fa"].map((c, i) => <Flower key={c} p={[1.55 + i * 0.28, -0.8, 0.45 + (i % 2) * 0.25]} c={c} />)}
      <Drops on={activity === "water"} />
      {/* swing for relaxing */}
      <group position={[0, 0, -0.2]}>
        {[-1.2, 1.2].map((x) => <Cyl key={x} p={[x, 0.6, -0.4]} rt={0.05} rb={0.06} h={3.2} c="#8b5a2b" />)}
        <Cyl p={[0, 2.15, -0.4]} rt={0.05} rb={0.05} h={2.5} r={[0, 0, Math.PI / 2]} c="#8b5a2b" />
      </group>
      {festive ? (
        <>
          <Snow area={[-5, 5, -1, 3.6, -3, 2.5]} count={160} fall={0.45} size={0.06} />
          <group position={[2.8, FLOOR, -1.4]}>
            <Ball p={[0, 0.3, 0]} rad={0.36} c="#ffffff" rough={1} />
            <Ball p={[0, 0.82, 0]} rad={0.26} c="#ffffff" rough={1} />
            <Ball p={[0, 1.18, 0]} rad={0.18} c="#ffffff" rough={1} />
            <mesh position={[0, 1.18, 0.18]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.04, 0.18, 10]} /><M color="#f97316" /></mesh>
            <Cyl p={[0, 1.38, 0]} rt={0.12} rb={0.12} h={0.2} c="#111827" />
          </group>
          <Tree p={[-1.6, FLOOR, -1.8]} s={0.8} />
        </>
      ) : (
        <Ball p={[3.2, -0.75, -1.4]} rad={0.35} s={[1.4, 0.8, 1]} c="#2f8f3e" />
      )}
    </group>
  );
}

function Fireplace({ p }: { p: V }) {
  const fire = useRef<THREE.PointLight>(null);
  const flames = useRef<THREE.Group>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (fire.current) fire.current.intensity = 3 + Math.sin(t * 11) * 0.5 + Math.sin(t * 5.3) * 0.4;
    flames.current?.children.forEach((c, i) => c.scale.set(1, 0.8 + Math.abs(Math.sin(t * 6 + i * 2)) * 0.5, 1));
  });
  return (
    <group position={p}>
      <Box p={[0, 0.0, 0]} s={[1.7, 1.6, 0.4]} c="#b45f3c" rough={0.9} />
      <Box p={[0, 0.85, 0.05]} s={[1.95, 0.12, 0.55]} c="#f3ead8" />
      <Box p={[0, -0.25, 0.18]} s={[1.0, 0.8, 0.1]} c="#1a0f0a" shadow={false} />
      <group ref={flames} position={[0, -0.5, 0.22]}>
        {[-0.2, 0, 0.2].map((x, i) => (
          <mesh key={x} position={[x, 0.15, 0]}>
            <coneGeometry args={[0.12 - i * 0.01, 0.42, 10]} />
            <meshBasicMaterial color={i === 1 ? "#ffd166" : "#ff7a1f"} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={fire} position={[0, -0.3, 0.6]} color="#ff8a3d" intensity={3} distance={5} />
    </group>
  );
}

function Living({ day, festive }: { day: number; festive: boolean }) {
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((st) => {
    if (screen.current) screen.current.color.setHSL((st.clock.elapsedTime * 0.07) % 1, 0.6, 0.55 + Math.sin(st.clock.elapsedTime * 3) * 0.05);
  });
  return (
    <group>
      <Shell wall="#e8d9c4" floor="#8a6043" side="#dccab1" />
      <Window x={1.6} day={day} festive={festive} />
      <Fireplace p={[-1.7, -0.2, BACK + 0.2]} />
      {/* sofa behind Cloudi */}
      <Box p={[0, -0.7, -0.75]} s={[2.9, 0.5, 1.1]} c="#4f6bd8" rough={0.95} />
      <Box p={[0, -0.15, -1.25]} s={[2.9, 0.9, 0.3]} c="#4f6bd8" rough={0.95} />
      {[-1.5, 1.5].map((x) => <Box key={x} p={[x, -0.45, -0.75]} s={[0.3, 0.75, 1.1]} c="#4561c9" rough={0.95} />)}
      <Ball p={[-0.95, -0.18, -0.95]} rad={0.24} s={[1, 1, 0.45]} c="#fbbf24" rough={1} />
      <Ball p={[0.95, -0.18, -0.95]} rad={0.24} s={[1, 1, 0.45]} c="#f472b6" rough={1} />
      {/* TV on the right, angled to Cloudi */}
      <group position={[2.6, -0.35, 0.9]} rotation={[0, -1.15, 0]}>
        <Box p={[0, -0.4, 0]} s={[1.2, 0.3, 0.45]} c="#3f2a1d" />
        <Box p={[0, 0.25, 0]} s={[1.3, 0.78, 0.06]} c="#111827" metal={0.5} rough={0.3} />
        <mesh position={[0, 0.25, 0.035]}>
          <planeGeometry args={[1.2, 0.68]} />
          <meshBasicMaterial ref={screen} color="#6aa7ff" toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.3, 0.6]} color="#8ab4ff" intensity={1.8} distance={3} />
      </group>
      {/* rug, coffee table, lamp, art, clock */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.01, 0.6]} receiveShadow>
        <planeGeometry args={[3.4, 2.2]} />
        <M color="#e9c46a" rough={1} />
      </mesh>
      <Box p={[0, -0.72, 1.3]} s={[1.2, 0.06, 0.6]} c="#c08a5a" rough={0.4} />
      {[-0.5, 0.5].map((x) => <Box key={x} p={[x, -0.87, 1.3]} s={[0.06, 0.26, 0.5]} c="#9a6a40" />)}
      <Ball p={[0.3, -0.62, 1.3]} rad={0.12} s={[1.2, 0.45, 1.2]} c="#ef4444" />
      <Lamp p={[2.7, FLOOR, -1.4]} />
      <Clock p={[0.9, 2.2, BACK + 0.04]} rot={[Math.PI / 2, 0, 0]} />
      <Frame p={[-3.37, 1.3, 0.6]} w={1.1} h={0.75} art="#b5e3d8" />
      {festive && (
        <>
          <Tree p={[-2.75, FLOOR, -0.4]} s={1.05} />
          <Gifts p={[-2.2, FLOOR, 0.5]} />
          <Garland />
          {[-2.2, -1.7, -1.2].map((x) => <Stocking key={x} p={[x, 0.38, BACK + 0.5]} />)}
        </>
      )}
    </group>
  );
}

export default function RoomSet({ room, day, festive, activity }: { room: Room; day: number; festive: boolean; activity: Activity }) {
  switch (room) {
    case "bedroom": return <Bedroom day={day} festive={festive} />;
    case "office": return <Office day={day} festive={festive} />;
    case "coffee": return <Coffee day={day} festive={festive} />;
    case "fitness": return <Fitness day={day} festive={festive} />;
    case "dining": return <Dining day={day} festive={festive} />;
    case "garden": return <Garden day={day} festive={festive} activity={activity} />;
    case "living": return <Living day={day} festive={festive} />;
  }
}

/** Ambient light per room: warmer and dimmer at night. */
export function roomLight(room: Room, day: number) {
  const outside = room === "garden";
  return {
    ambient: outside ? 0.35 + day * 0.55 : 0.45 + day * 0.25,
    key: outside ? 0.6 + day * 1.6 : 0.9 + day * 0.8,
    keyColor: day > 0.5 ? "#fff4e0" : "#b8c4ff",
  };
}
