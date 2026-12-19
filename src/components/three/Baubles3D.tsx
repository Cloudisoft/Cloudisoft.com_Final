import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* Glossy Christmas baubles hanging from the top of the hero. Each one is a
   damped pendulum: the cursor's sideways speed is "wind", scrolling adds a
   swing, and they slowly spin so reflections slide across the glass.
   Reflections come from an offline Lightformer environment (no HDR fetch). */

type Spec = { x: number; len: number; r: number; z: number; color: string; metal: number; stripe?: string };

const SPECS: Spec[] = [
  { x: -1.05, len: 0.1, r: 0.44, z: -1.2, color: "#c8102e", metal: 0.55, stripe: "#ffd76a" },
  { x: -0.98, len: 0.02, r: 0.28, z: 0.4, color: "#ffc93c", metal: 0.95 },
  { x: 0.05, len: 0.03, r: 0.22, z: -2.4, color: "#2bb38a", metal: 0.6 },
  // small ones in the open sky above the tree, and one by the left edge
  { x: 0.58, len: 0.16, r: 0.13, z: -0.6, color: "#ffc93c", metal: 0.8 },
  { x: 0.7, len: 0.07, r: 0.11, z: 0.2, color: "#c8102e", metal: 0.7 },
  { x: 0.82, len: 0.24, r: 0.15, z: -0.8, color: "#e5e7eb", metal: 0.9, stripe: "#c8102e" },
  { x: 0.93, len: 0.11, r: 0.12, z: 0.1, color: "#2b6cb0", metal: 0.85 },
  { x: -0.93, len: 0.26, r: 0.12, z: 0.3, color: "#ffc93c", metal: 0.8 },
];

function stripeTexture(base: string, stripe: string) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  g.fillStyle = stripe;
  g.fillRect(0, 112, 512, 10); g.fillRect(0, 134, 512, 10);
  for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(16 + i * 32, 128, 5, 0, 6.283); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Bauble({ s, i, wind }: { s: Spec; i: number; wind: React.MutableRefObject<number> }) {
  const pivot = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Group>(null);
  const { viewport, size } = useThree();
  const st = useRef({ a: (i % 2 ? 1 : -1) * 0.18, v: 0 });
  const map = useMemo(() => (s.stripe ? stripeTexture(s.color, s.stripe) : null), [s]);
  useEffect(() => () => map?.dispose(), [map]);

  // world-space layout from the viewport so it fills any aspect ratio
  const vw = viewport.width, vh = viewport.height;
  const scale = Math.min(1.25, Math.max(0.7, vw / 16));
  const topY = vh / 2 + 0.2;
  const L = 0.6 + s.len * vh;

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const p = st.current;
    // damped pendulum + wind + a little personal breeze
    const breeze = Math.sin(state.clock.elapsedTime * (0.6 + i * 0.07) + i) * 0.25;
    const acc = (-9.8 / L) * Math.sin(p.a) - p.v * 0.9 + (wind.current + breeze) * (1.2 - s.z * 0.1);
    p.v += acc * dt; p.a += p.v * dt;
    if (pivot.current) pivot.current.rotation.z = p.a;
    if (ball.current) ball.current.rotation.y += dt * (0.4 + (i % 3) * 0.15);
  });

  return (
    <group position={[(s.x - (s.x < -0.9 ? Math.max(0, 1440 - size.width) / 2200 : 0)) * (vw / 2), topY, s.z]}>
      <group ref={pivot}>
        <mesh position={[0, -L / 2, 0]}>
          <cylinderGeometry args={[0.008, 0.008, L, 4]} />
          <meshBasicMaterial color="#e9d29a" transparent opacity={0.7} />
        </mesh>
        <group ref={ball} position={[0, -L - s.r * scale, 0]} scale={scale}>
          {/* cap + loop */}
          <mesh position={[0, s.r + 0.05, 0]}>
            <cylinderGeometry args={[0.1, 0.11, 0.14, 24]} />
            <meshStandardMaterial color="#d9a441" metalness={1} roughness={0.25} />
          </mesh>
          <mesh position={[0, s.r + 0.15, 0]}>
            <torusGeometry args={[0.05, 0.014, 8, 20]} />
            <meshStandardMaterial color="#d9a441" metalness={1} roughness={0.25} />
          </mesh>
          <mesh>
            <sphereGeometry args={[s.r, 64, 48]} />
            <meshPhysicalMaterial
              color={map ? "#ffffff" : s.color}
              map={map}
              metalness={s.metal}
              roughness={0.12}
              clearcoat={1}
              clearcoatRoughness={0.05}
              envMapIntensity={1.4}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function BaubleRig({ wind }: { wind: React.MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!g.current) return;
    g.current.rotation.y += (state.pointer.x * 0.12 - g.current.rotation.y) * 0.05;
    g.current.rotation.x += (-state.pointer.y * 0.05 - g.current.rotation.x) * 0.05;
    wind.current *= 0.94;
  });
  return (
    <group ref={g}>
      {SPECS.map((s, i) => <Bauble key={i} s={s} i={i} wind={wind} />)}
    </group>
  );
}

export default function Baubles3D({ onFail, allowSoftware }: { onFail: () => void; allowSoftware: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const wind = useRef(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden));
    io.observe(el);
    const onVis = () => setVisible(!document.hidden);
    let lastX = 0, lastY = window.scrollY;
    const move = (e: PointerEvent) => { wind.current += Math.max(-3, Math.min(3, (e.clientX - lastX) * 0.02)); lastX = e.clientX; };
    const scroll = () => { wind.current += Math.max(-2, Math.min(2, (window.scrollY - lastY) * 0.01)); lastY = window.scrollY; };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  return (
    <div ref={host} className="xm-baubles">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 10], fov: 35 }}
        gl={{ antialias: true, alpha: true, powerPreference: "default", failIfMajorPerformanceCaveat: !allowSoftware }}
        frameloop={visible ? "always" : "never"}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onFail(); }, { once: true });
        }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <ambientLight intensity={0.35} />
        <pointLight position={[-6, 2, 6]} intensity={60} color="#ffd9a0" />
        <pointLight position={[7, -2, 5]} intensity={40} color="#a78bfa" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={3} color="#fff1d6" position={[0, 5, -6]} scale={[12, 3, 1]} />
          <Lightformer form="rect" intensity={2.4} color="#ffb347" position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={2} color="#8b5cf6" position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="ring" intensity={4} color="#ffffff" position={[2, 3, 6]} scale={2} />
        </Environment>
        <BaubleRig wind={wind} />
      </Canvas>
    </div>
  );
}
