import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import CloudiSprite, { type CloudiControls } from "./CloudiSprite";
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

/** Where Cloudi floats in each room (on the bed, behind the desk, ...). */
function anchor(room: Room, activity: Activity): [number, number, number] {
  if (room === "bedroom") return activity === "sleep" ? [0, 0.42, -0.45] : [0, 0.32, -0.25];
  if (room === "living") return [0, 0.05, -0.3];
  if (room === "office" || room === "dining") return [0, 0.02, 0];
  if (room === "garden" && activity === "relax") return [0, 0.2, -0.4];
  return [0, 0, 0];
}

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex;
    return () => { tex.dispose(); pm.dispose(); scene.environment = null; };
  }, [gl, scene]);
  return null;
}

function CameraRig({ open }: { open: boolean }) {
  const { camera, size } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const wide = size.width / size.height;
    // collapsed: a cosy close-up on Cloudi; open: the whole room
    const pos = open ? new THREE.Vector3(0.9, 1.15, 7.6 / Math.min(1.25, Math.max(0.75, wide))) : new THREE.Vector3(0.45, 0.45, 6.3);
    const look = open ? new THREE.Vector3(0, 0.25, 0) : new THREE.Vector3(0, 0.12, 0);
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
  useFrame((_, dt) => {
    const h = holder.current;
    if (!h) return;
    // interaction lifts Cloudi off the bed/sofa a little, towards the visitor
    const lift = s.open || ctl.current.gesture ? 1 : 0;
    h.position.x = THREE.MathUtils.damp(h.position.x, ax, 3, dt);
    h.position.y = THREE.MathUtils.damp(h.position.y, ay + lift * 0.1, 3, dt);
    h.position.z = THREE.MathUtils.damp(h.position.z, az + lift * 0.35, 3, dt);
  });
  return (
    <>
      <ambientLight intensity={L.ambient} />
      <hemisphereLight args={["#ffffff", "#8a6a50", 0.35]} />
      <directionalLight
        position={[2.5, 4.5, 3.5]}
        intensity={L.key}
        color={L.keyColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0008}
        shadow-normalBias={0.03}
      />
      <pointLight position={[-1.2, 0.6, 2.2]} intensity={2.5} color="#ffd6a5" distance={6} />
      <RoomSet room={s.room} day={s.day} festive={s.festive} activity={s.activity} />
      <group ref={holder} position={[ax, ay, az]}>
        <CloudiSprite ctl={ctl} day={s.day} />
        <ZzzLive ctl={ctl} />
        <Sparkles ctl={ctl} />
      </group>
    </>
  );
}

function ZzzLive({ ctl }: { ctl: React.MutableRefObject<CloudiControls> }) {
  const on = useRef(false);
  useFrame(() => { on.current = ctl.current.activity === "sleep" && !ctl.current.gesture; });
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
      <Env />
      <CameraRig open={s.open} />
      <Suspense fallback={null}>
        <World s={s} ctl={ctl} />
      </Suspense>
    </Canvas>
  );
}
