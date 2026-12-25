import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Environment, Lightformer } from "@react-three/drei";
import { tex } from "./kit";
import CloudiSprite, { type CloudiControls, warmCloudi } from "./CloudiSprite";

export { warmCloudi };
import RoomSet, { roomLight } from "./Rooms";
import type { Activity, Room } from "./schedule";

export type SceneState = {
  room: Room;
  activity: Activity;
  day: number;
  festive: boolean;
  open: boolean;
  running: boolean;
};

/** Where Cloudi sits in each room (on the bed, behind the desk, on the bench, ...). */
function anchor(room: Room, activity: Activity): [number, number, number] {
  if (room === "bedroom") return activity === "sleep" ? [0, 0.42, -0.45] : [0, 0.32, -0.25];
  if (room === "living") return activity === "nap" ? [0, 0.36, -0.5] : [0, 0.4, -0.45];
  if (room === "office" || room === "dining") return [0, 0.02, 0];
  if (room === "garden") return [0.05, 0.14, -0.5];
  return [0, 0, 0];
}

/** Light mood for each emotion the team can set: [brightness, key colour]. */
const MOOD_LIGHT: Record<string, [number, string]> = {
  happy: [1.15, "#fff1d0"], stressed: [0.85, "#e6e9f5"], sad: [0.7, "#a9c2ff"], angry: [1, "#ffc2b0"],
  quiet: [0.55, "#9a9ce0"], engaged: [1.1, "#fff4e0"], mischievous: [1, "#ffe1f0"],
};

/** Studio lighting like the hero scene: warm key, amber and violet rims. */
function Env() {
  return (
    <Environment resolution={128}>
      <Lightformer form="rect" intensity={2.4} color="#fff1d6" position={[0, 5, 6]} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={2} color="#ffb347" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#8b5cf6" position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="ring" intensity={2.6} color="#ffffff" position={[2, 3, 6]} scale={2} />
    </Environment>
  );
}

/** Soft bokeh behind the floating diorama, like the character art. */
function Bokeh() {
  const g = useRef<THREE.Group>(null);
  const dots = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    x: Math.sin(i * 2.4) * 5.5, y: Math.cos(i * 1.7) * 3 + 0.5, s: 0.5 + ((i * 37) % 7) * 0.12,
    c: ["#ffb347", "#ffd59a", "#c4a6ff", "#ff8fab"][i % 4], k: i,
  })), []);
  useFrame((st) => {
    g.current?.children.forEach((c, i) => {
      const d = dots[i];
      c.position.y = d.y + Math.sin(st.clock.elapsedTime * 0.25 + d.k) * 0.25;
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.18 + 0.12 * Math.sin(st.clock.elapsedTime * 0.6 + d.k * 2);
    });
  });
  return (
    <group ref={g} position={[0, 0, -6]}>
      {dots.map((d, i) => (
        <sprite key={i} position={[d.x, d.y, 0]} scale={[d.s, d.s, 1]}>
          <spriteMaterial map={tex.glow()} color={d.c} transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

function CameraRig({ open }: { open: boolean }) {
  const { camera, size } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const wide = size.width / size.height;
    // collapsed: a cosy close-up on Cloudi; open: the whole room
    const pos = open ? new THREE.Vector3(0.7, 2.1, 8.6 / Math.min(1.25, Math.max(0.75, wide))) : new THREE.Vector3(0.6, 1.75, 9.4);
    const look = open ? new THREE.Vector3(0, -0.15, 0) : new THREE.Vector3(0, -0.12, 0);
    camera.position.lerp(pos, 1 - Math.exp(-dt * 3));
    target.lerp(look, 1 - Math.exp(-dt * 3));
    camera.lookAt(target);
  });
  return null;
}

function Zzz({ on }: { on: boolean }) {
  const g = useRef<THREE.Group>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    x.font = "bold 52px system-ui, sans-serif";
    x.fillStyle = "#ffffff";
    x.strokeStyle = "#7c8cf0";
    x.lineWidth = 6;
    x.strokeText("Z", 14, 52);
    x.fillText("Z", 14, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useFrame((st) => {
    if (!g.current) return;
    g.current.visible = on;
    g.current.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.35 + i / 3) % 1;
      c.position.set(0.7 + t * 0.5 + Math.sin(t * 6) * 0.08, 1.1 + t * 0.9, 0.3);
      c.scale.setScalar(0.18 + t * 0.22);
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2].map((i) => (
        <sprite key={i}>
          <spriteMaterial map={tex} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** Golden sparkle burst for the festive greeting. */
function Sparkles({ ctl }: { ctl: React.MutableRefObject<CloudiControls> }) {
  const g = useRef<THREE.Points>(null);
  const t0 = useRef(-10);
  const geo = useMemo(() => {
    const n = 60;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    gg.userData.dir = Array.from({ length: n }, () => new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize());
    return gg;
  }, []);
  useFrame((st) => {
    const now = st.clock.elapsedTime;
    if (ctl.current.gesture === "festive" && now - t0.current > 2.5) t0.current = now;
    const t = now - t0.current;
    if (!g.current) return;
    g.current.visible = t < 2.2;
    if (!g.current.visible) return;
    const a = geo.attributes.position.array as Float32Array;
    (geo.userData.dir as THREE.Vector3[]).forEach((d, i) => {
      const r = t * 1.6;
      a[i * 3] = d.x * r;
      a[i * 3 + 1] = 0.2 + d.y * r - t * t * 0.4;
      a[i * 3 + 2] = d.z * r + 0.3;
    });
    geo.attributes.position.needsUpdate = true;
    (g.current.material as THREE.PointsMaterial).opacity = 1 - t / 2.2;
  });
  return (
    <points ref={g} geometry={geo}>
      <pointsMaterial color="#ffd76a" size={0.09} transparent depthWrite={false} toneMapped={false} />
    </points>
  );
}

function World({ s, ctl }: { s: SceneState; ctl: React.MutableRefObject<CloudiControls> }) {
  const L = roomLight(s.room, s.day);
  const holder = useRef<THREE.Group>(null);
  const [ax, ay, az] = anchor(s.room, s.activity);
  const float = useRef<THREE.Group>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const lightK = useRef(1);
  const keyCol = useRef(new THREE.Color(L.keyColor));
  const tmpCol = useMemo(() => new THREE.Color(), []);
  useFrame((st, dt) => {
    // the whole diorama floats gently, like the hero's tree island
    if (float.current) {
      const t = st.clock.elapsedTime;
      float.current.position.y = Math.sin(t * 0.6) * 0.04;
      float.current.rotation.y = 0.32 + Math.sin(t * 0.25) * 0.04;
    }
    // mood lighting set by the team
    const ml = ctl.current.mood ? MOOD_LIGHT[ctl.current.mood] : null;
    const k = ml ? ml[0] : 1;
    lightK.current = THREE.MathUtils.damp(lightK.current, k, 2, dt);
    keyCol.current.lerp(tmpCol.set(ml ? ml[1] : L.keyColor), 1 - Math.exp(-dt * 2));
    if (amb.current) amb.current.intensity = L.ambient * lightK.current;
    if (key.current) { key.current.intensity = L.key * lightK.current; key.current.color.copy(keyCol.current); }
    const h = holder.current;
    if (!h) return;
    // when Cloudi notices the visitor it pauses, rises off the bed/sofa/desk
    // and floats forward to face them, with the room still behind it
    const c = ctl.current;
    const lift = s.open ? 0.7 : c.risen || c.gesture ? 1 : 0;
    h.position.x = THREE.MathUtils.damp(h.position.x, ax * (1 - lift * 0.6), 2.5, dt);
    h.position.y = THREE.MathUtils.damp(h.position.y, ay + lift * 0.28, 2.5, dt);
    h.position.z = THREE.MathUtils.damp(h.position.z, az + lift * 0.95, 2.5, dt);
  });
  return (
    <>
      <ambientLight ref={amb} intensity={L.ambient} />
      <hemisphereLight args={["#ffffff", "#8a6a50", 0.35]} />
      <directionalLight
        ref={key}
        position={[2.5, 4.5, 3.5]}
        intensity={L.key}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-bias={-0.0008}
        shadow-normalBias={0.03}
      />
      <pointLight position={[-1.2, 0.6, 2.2]} intensity={1.8} color="#ffd6a5" distance={6} />
      {s.open && <Bokeh />}
      <group ref={float} rotation={[0, 0.32, 0]}>
        <RoomSet room={s.room} day={s.day} festive={s.festive} activity={s.activity} />
        <group ref={holder} position={[ax, ay, az]}>
          <CloudiSprite ctl={ctl} day={s.day} />
          <ZzzLive ctl={ctl} />
          <Sparkles ctl={ctl} />
        </group>
      </group>
    </>
  );
}

function ZzzLive({ ctl }: { ctl: React.MutableRefObject<CloudiControls> }) {
  const on = useRef(false);
  useFrame(() => { on.current = (ctl.current.activity === "sleep" || ctl.current.activity === "nap") && !ctl.current.gesture && !ctl.current.risen; });
  return <ZzzToggle on={on} />;
}
function ZzzToggle({ on }: { on: React.MutableRefObject<boolean> }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { if (g.current) g.current.visible = on.current; });
  return <group ref={g}><Zzz on /></group>;
}

function Clocked({ running }: { running: boolean }) {
  // Draw at ~30 fps while collapsed and 60 fps when open; nothing while paused.
  const { invalidate } = useThree();
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last >= 1000 / 31) { last = t; invalidate(); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, invalidate]);
  return null;
}

export default function CloudiScene({ s, ctl, onFail }: { s: SceneState; ctl: React.MutableRefObject<CloudiControls>; onFail?: () => void }) {
  return (
    <Canvas
      resize={{ offsetSize: true, scroll: false }}
      frameloop={s.running ? (s.open ? "always" : "demand") : "never"}
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      camera={{ fov: 32, near: 0.1, far: 40, position: [0.55, 0.55, 5.1] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.addEventListener("webglcontextlost", () => onFail?.(), { once: true });
      }}
    >
      <Clocked running={s.running && !s.open} />
      <CameraRig open={s.open} />
      <Suspense fallback={null}>
        <Env />
        <World s={s} ctl={ctl} />
      </Suspense>
    </Canvas>
  );
}
