import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import CloudiSprite, { type CloudiControls, warmCloudi } from "../cloudi/CloudiSprite";
import * as THREE from "three";

/* A 3D present for the "something special" teaser. `progress` (0..1, from the
   section's scroll position) lifts the lid, lets light pour out, and then
   Cloudi, Cloudisoft's AI assistant, rises out of the box, waves and starts
   talking. The cursor turns the box. */

warmCloudi();

/** How far Cloudi has come out of the box, 0..1. */
export const revealAt = (p: number) => THREE.MathUtils.smoothstep(p, 0.5, 0.8);

/** Cloudi, live (blinking, talking, waving), rising out of the open present. */
function GiftCloudi({ progress, talking }: { progress: React.MutableRefObject<number>; talking: React.MutableRefObject<boolean> }) {
  const g = useRef<THREE.Group>(null);
  const eased = useRef(0);
  const ctl = useRef<CloudiControls>({ activity: "type", gesture: null, festive: true, interacting: false, look: [0, 0], lookAt: 0, drowsy: false, mood: null, risen: true });
  const phase = useRef({ out: false, at: 0 });
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    eased.current += (progress.current - eased.current) * Math.min(1, dt * 3.5);
    const r = revealAt(eased.current);
    const grp = g.current;
    if (!grp) return;
    grp.visible = r > 0.01;
    grp.position.set(0, -0.55 + r * 2.15 + Math.sin(t * 1.1) * 0.08 * r, 0.05);
    const k = 0.55 + r * 0.45;
    grp.scale.setScalar(k);
    // pops out with a spin and a heart-eyed hop, waves, then keeps talking
    const c = ctl.current, ph = phase.current;
    if (r > 0.9 && !ph.out) { ph.out = true; ph.at = t; }
    if (r < 0.5 && ph.out) { ph.out = false; c.gesture = null; }
    if (ph.out) {
      const since = t - ph.at;
      c.gesture = since < 1.4 ? "festive" : since < 3.8 ? "greet" : talking.current ? "explain" : "listen";
    } else c.gesture = r > 0.05 ? "notice" : null;
    c.look = [state.pointer.x * 0.6, -state.pointer.y * 0.6];
    c.lookAt = performance.now();
  });
  return (
    <group ref={g} visible={false}>
      <CloudiSprite ctl={ctl} day={1} shadow={false} />
    </group>
  );
}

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

/** Keeps the whole present and Cloudi in view on tall, narrow stages (phones). */
function FitCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const d = 8.2 * Math.max(1, 1.05 / aspect);
    camera.position.set(0, 1.5 * (d / 8.2), d);
    camera.lookAt(0, 0.85, 0);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Present({ progress }: { progress: React.MutableRefObject<number> }) {
  const out = useRef(0);
  const spin = useRef(0);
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
    out.current = revealAt(p);
    const r = out.current;
    if (root.current) {
      // the box spins slowly; as Cloudi comes out it turns to face the front,
      // so the lid always flies off to the left, away from Cloudi
      spin.current += dt * 0.25 * (1 - r);
      const front = Math.round(spin.current / (Math.PI * 2)) * Math.PI * 2 - 0.4;
      root.current.rotation.y = THREE.MathUtils.lerp(spin.current, front, THREE.MathUtils.smoothstep(r, 0, 0.6)) + state.pointer.x * 0.6 * (1 - r * 0.6);
      root.current.rotation.x = 0.18 - state.pointer.y * 0.2;
      root.current.position.y = Math.sin(t * 1.1) * 0.08 - 0.25;
    }
    if (lid.current) {
      // the lid lifts, then flies off to the side to make room for Cloudi
      lid.current.position.y = 0.92 + open * 1.1 + Math.sin(t * 3) * 0.02 * open - r * 0.75;
      lid.current.rotation.z = open * 0.55 + r * 0.45;
      lid.current.rotation.x = -open * 0.25;
      lid.current.position.x = -open * 0.6 - r * 1.15;
      lid.current.position.z = -r * 0.9;
      lid.current.scale.setScalar(1 - r * 0.25);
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

export default function Gift3D({ onFail, allowSoftware, progress, talking }: { onFail: () => void; allowSoftware: boolean; progress: React.MutableRefObject<number>; talking: React.MutableRefObject<boolean> }) {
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
        camera={{ position: [0, 1.5, 8.2], fov: 38 }}
        gl={{ antialias: true, alpha: true, failIfMajorPerformanceCaveat: !allowSoftware }}
        frameloop={visible ? "always" : "never"}
        onCreated={({ gl, camera }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          camera.lookAt(0, 0.85, 0);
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
        <FitCamera />
        <Present progress={progress} />
        <Suspense fallback={null}><GiftCloudi progress={progress} talking={talking} /></Suspense>
      </Canvas>
    </div>
  );
}
