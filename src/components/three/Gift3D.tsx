import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* A 3D present for the "something special" teaser. `progress` (0..1, from the
   section's scroll position) lifts and tips the lid, lets light pour out and
   speeds up the sparkles. The cursor turns the box. */

const RED = "#c8102e";
const GOLD = "#f2c14e";

function Bow() {
  const loop = useMemo(() => new THREE.TorusGeometry(0.32, 0.09, 16, 48, Math.PI * 1.75), []);
  useEffect(() => () => loop.dispose(), [loop]);
  const mat = <meshPhysicalMaterial color={GOLD} metalness={0.9} roughness={0.22} clearcoat={1} />;
  return (
    <group position={[0, 0.2, 0]}>
      <mesh geometry={loop} position={[-0.3, 0.12, 0]} rotation={[0, 0.25, 0.5]}>{mat}</mesh>
      <mesh geometry={loop} position={[0.3, 0.12, 0]} rotation={[0, -0.25, Math.PI - 0.5]}>{mat}</mesh>
      <mesh position={[0, 0.05, 0]}><sphereGeometry args={[0.16, 24, 24]} />{mat}</mesh>
    </group>
  );
}

function beamTexture() {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,1)");
  g.fillStyle = grad; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}

function Present({ progress }: { progress: React.MutableRefObject<number> }) {
  const root = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const eased = useRef(0);
  const beamMap = useMemo(() => beamTexture(), []);
  useEffect(() => () => beamMap.dispose(), [beamMap]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    eased.current += (progress.current - eased.current) * Math.min(1, dt * 4);
    const p = eased.current;
    const open = THREE.MathUtils.smoothstep(p, 0.25, 0.75);
    if (root.current) {
      root.current.rotation.y = t * 0.25 + state.pointer.x * 0.6;
      root.current.rotation.x = 0.18 - state.pointer.y * 0.2;
      root.current.position.y = Math.sin(t * 1.1) * 0.08 - 0.25;
    }
    if (lid.current) {
      lid.current.position.y = 0.92 + open * 1.1 + Math.sin(t * 3) * 0.02 * open;
      lid.current.rotation.z = open * 0.55;
      lid.current.rotation.x = -open * 0.25;
      lid.current.position.x = -open * 0.6;
    }
    const pulse = 0.85 + Math.sin(t * 2.4) * 0.15;
    if (glow.current) (glow.current.material as THREE.MeshBasicMaterial).opacity = open * 0.9 * pulse;
    if (beam.current) {
      beam.current.scale.set(1, 0.2 + open * 1.3, 1);
      beam.current.position.y = 0.9 + (0.2 + open * 1.3) * 1.2;
      (beam.current.material as THREE.MeshBasicMaterial).opacity = open * 0.35 * pulse;
    }
    if (light.current) light.current.intensity = open * 30 * pulse;
  });

  const paper = <meshPhysicalMaterial color={RED} roughness={0.35} clearcoat={0.8} clearcoatRoughness={0.2} sheen={0.6} sheenColor="#ff8a8a" />;
  const ribbon = <meshPhysicalMaterial color={GOLD} metalness={0.85} roughness={0.25} clearcoat={1} />;

  return (
    <group ref={root}>
      {/* box */}
      <RoundedBox args={[1.8, 1.6, 1.8]} radius={0.06} smoothness={4} position={[0, 0, 0]}>{paper}</RoundedBox>
      <mesh position={[0, 0, 0]}><boxGeometry args={[0.3, 1.62, 1.83]} />{ribbon}</mesh>
      <mesh position={[0, 0, 0]}><boxGeometry args={[1.83, 1.62, 0.3]} />{ribbon}</mesh>
      {/* inner glow at the opening */}
      <mesh ref={glow} position={[0, 0.81, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.7, 1.7]} />
        <meshBasicMaterial color="#fff3c4" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={beam}>
        <cylinderGeometry args={[0.95, 0.7, 2.4, 40, 1, true]} />
        <meshBasicMaterial color="#ffd76a" alphaMap={beamMap} transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight ref={light} position={[0, 1.3, 0]} color="#ffd98a" intensity={0} distance={8} />
      {/* lid */}
      <group ref={lid} position={[0, 0.92, 0]}>
        <RoundedBox args={[1.95, 0.34, 1.95]} radius={0.05} smoothness={4}>{paper}</RoundedBox>
        <mesh><boxGeometry args={[0.32, 0.36, 1.98]} />{ribbon}</mesh>
        <mesh><boxGeometry args={[1.98, 0.36, 0.32]} />{ribbon}</mesh>
        <Bow />
      </group>
      <Sparkles count={70} scale={[3.2, 4, 3.2]} position={[0, 1.6, 0]} size={4} speed={0.6} color="#ffe08a" opacity={0.9} />
    </group>
  );
}

export default function Gift3D({ onFail, allowSoftware, progress }: { onFail: () => void; allowSoftware: boolean; progress: React.MutableRefObject<number> }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={host} className="xm-gift3d">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.2, 7.2], fov: 38 }}
        gl={{ antialias: true, alpha: true, failIfMajorPerformanceCaveat: !allowSoftware }}
        frameloop={visible ? "always" : "never"}
        onCreated={({ gl, camera }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          camera.lookAt(0, 0.6, 0);
          gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onFail(); }, { once: true });
        }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[-4, 6, 5]} intensity={2.2} color="#fff1da" />
        <pointLight position={[4, 1, 4]} intensity={30} color="#a78bfa" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={3} color="#fff1d6" position={[0, 5, -5]} scale={[10, 3, 1]} />
          <Lightformer form="rect" intensity={2} color="#ff9f43" position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={2} color="#7c3aed" position={[5, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
        </Environment>
        <Present progress={progress} />
      </Canvas>
    </div>
  );
}
