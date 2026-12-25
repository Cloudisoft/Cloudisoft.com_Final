import { useEffect, useMemo, useRef } from "react";
import { tex } from "./kit";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import type { Activity } from "./schedule";

/* Cloudi is drawn from the original character art (cut out of the reference
   images), standing in the three.js rooms. The art turns, hops, squashes and
   swaps expressions; props and the festive hat are real 3D objects. */

export type Face = "hmph" | "hehe" | "love" | "sorry" | "thanks" | "morning";
export type Gesture = "notice" | "greet" | "festive" | "talk" | "listen" | "bye" | null;
export type CloudiControls = { activity: Activity; gesture: Gesture; festive: boolean; interacting: boolean };

const FACES: Face[] = ["hmph", "hehe", "love", "sorry", "thanks", "morning"];
const URLS = FACES.map((f) => `/cloudi/cut/${f}.webp`);
const W = 2.05;
const H = W / 1.324;

type Prop = "mug" | "laptop" | "spoon" | "dumbbell" | "can" | "book" | null;
type Pose = { face: Face; yaw: number; dx: number; dy: number; tilt: number; prop: Prop; bob: number; speed: number };

/** Base pose for each daily activity. yaw > 0 turns Cloudi to its left. */
function activityPose(a: Activity): Pose {
  switch (a) {
    case "sleep": return { face: "thanks", yaw: 0.35, dx: 0, dy: -0.18, tilt: -0.28, prop: null, bob: 0.02, speed: 0.6 };
    case "stretch": return { face: "morning", yaw: 0, dx: 0, dy: 0, tilt: 0, prop: null, bob: 0.05, speed: 1 };
    case "coffee": return { face: "hehe", yaw: -0.3, dx: 0, dy: 0, tilt: 0.04, prop: "mug", bob: 0.04, speed: 1 };
    case "type": return { face: "hmph", yaw: 0.5, dx: 0.15, dy: 0, tilt: 0, prop: null, bob: 0.015, speed: 5 };
    case "call": return { face: "morning", yaw: -0.2, dx: 0, dy: 0, tilt: -0.05, prop: null, bob: 0.03, speed: 2.4 };
    case "eat": return { face: "hehe", yaw: 0, dx: 0, dy: -0.05, tilt: 0, prop: "spoon", bob: 0.03, speed: 2 };
    case "lift": return { face: "hmph", yaw: 0, dx: 0, dy: 0, tilt: 0, prop: "dumbbell", bob: 0.06, speed: 2.2 };
    case "yoga": return { face: "thanks", yaw: 0, dx: 0, dy: 0.1, tilt: 0, prop: null, bob: 0.08, speed: 0.7 };
    case "water": return { face: "hehe", yaw: -0.55, dx: 0.35, dy: 0, tilt: -0.08, prop: "can", bob: 0.03, speed: 1.2 };
    case "relax": return { face: "love", yaw: 0, dx: 0, dy: 0, tilt: 0, prop: null, bob: 0.02, speed: 0.9 };
    case "tv": return { face: "hehe", yaw: -0.55, dx: -0.1, dy: -0.05, tilt: 0, prop: null, bob: 0.02, speed: 1 };
    case "read": return { face: "thanks", yaw: 0.25, dx: 0, dy: 0, tilt: 0.06, prop: "book", bob: 0.02, speed: 0.8 };
  }
}

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,0.55)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function Props({ which }: { which: React.MutableRefObject<Prop> }) {
  const refs = useRef<Record<string, THREE.Group | null>>({});
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    for (const [k, g] of Object.entries(refs.current)) {
      if (!g) continue;
      g.visible = which.current === k;
      if (!g.visible) continue;
      if (k === "mug") g.rotation.z = Math.max(0, Math.sin(t * 0.9)) * 0.5;
      if (k === "spoon") g.position.y = -0.38 + Math.abs(Math.sin(t * 2)) * 0.22;
      if (k === "dumbbell") g.position.y = -0.5 + Math.abs(Math.sin(t * 2.2)) * 0.55;
      if (k === "can") g.rotation.z = 0.35 + Math.sin(t * 1.2) * 0.12;
      if (k === "book") g.rotation.x = -0.5 + Math.sin(t * 0.5) * 0.04;
    }
  });
  const set = (k: string) => (g: THREE.Group | null) => { refs.current[k] = g; };
  const mat = (c: string, rough = 0.5, metal = 0) => <meshStandardMaterial color={c} roughness={rough} metalness={metal} />;
  return (
    <group>
      <group ref={set("mug")} position={[0.72, -0.42, 0.12]}>
        <mesh castShadow><cylinderGeometry args={[0.13, 0.11, 0.26, 20]} />{mat("#ffffff", 0.3)}</mesh>
        <mesh position={[0.14, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.07, 0.022, 8, 16]} />{mat("#ffffff", 0.3)}</mesh>
        <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.11, 20]} />{mat("#6b3a1f", 0.2)}</mesh>
        <mesh position={[0, 0, 0.115]}><circleGeometry args={[0.05, 16]} /><meshBasicMaterial color="#ffb01f" /></mesh>
      </group>
      <group ref={set("spoon")} position={[0.55, -0.38, 0.15]} rotation={[0, 0, 0.5]}>
        <mesh><cylinderGeometry args={[0.015, 0.015, 0.36, 8]} />{mat("#d1d5db", 0.2, 0.9)}</mesh>
        <mesh position={[0, 0.2, 0]} scale={[1, 0.6, 0.5]}><sphereGeometry args={[0.06, 12, 8]} />{mat("#d1d5db", 0.2, 0.9)}</mesh>
      </group>
      <group ref={set("dumbbell")} position={[0, -0.5, 0.2]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 1.5, 10]} />{mat("#9ca3af", 0.3, 0.8)}</mesh>
        {[-0.75, 0.75].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.15, 0.15, 0.16, 18]} />{mat("#ef4444", 0.5)}</mesh>
        ))}
      </group>
      <group ref={set("can")} position={[0.85, -0.2, 0.15]} rotation={[0, 0, 0.35]}>
        <mesh castShadow><cylinderGeometry args={[0.14, 0.16, 0.3, 18]} />{mat("#22c55e", 0.4)}</mesh>
        <mesh position={[0.2, 0.06, 0]} rotation={[0, 0, -1.1]}><cylinderGeometry args={[0.02, 0.035, 0.32, 8]} />{mat("#16a34a", 0.4)}</mesh>
      </group>
      <group ref={set("book")} position={[0, -0.48, 0.32]} rotation={[-0.5, 0, 0]}>
        <mesh castShadow><boxGeometry args={[0.62, 0.42, 0.06]} />{mat("#3b82f6", 0.6)}</mesh>
        <mesh position={[0, 0, 0.032]}><boxGeometry args={[0.56, 0.38, 0.005]} />{mat("#fff8e6", 0.9)}</mesh>
      </group>
    </group>
  );
}

function SantaHat() {
  return (
    <group position={[0.3, H * 0.47, 0.06]} rotation={[0, 0, -0.38]}>
      <mesh position={[0, 0.24, 0]} castShadow><coneGeometry args={[0.27, 0.56, 24]} /><meshStandardMaterial color="#d61f36" roughness={0.75} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.27, 0.075, 12, 28]} /><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>
      <mesh position={[0.04, 0.55, 0]}><sphereGeometry args={[0.085, 14, 10]} /><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>
    </group>
  );
}

/** Warm glow behind Cloudi, like the art's halo; brighter for GOOD MORNING. */
function Aura({ state }: { state: React.MutableRefObject<{ emote: Face }> }) {
  const m = useRef<THREE.SpriteMaterial>(null);
  const sp = useRef<THREE.Sprite>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const morning = state.current.emote === "morning";
    if (m.current) m.current.opacity = THREE.MathUtils.lerp(m.current.opacity, (morning ? 0.55 : 0.28) + Math.sin(t * 2) * 0.05, 0.08);
    if (sp.current) { const k = (morning ? 3.6 : 3.0) + Math.sin(t * 1.5) * 0.1; sp.current.scale.set(k, k * 0.8, 1); }
  });
  return (
    <sprite ref={sp} position={[0, 0, -0.15]} scale={[3, 2.4, 1]}>
      <spriteMaterial ref={m} map={tex.glow()} color="#ffb347" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** 3D hearts that float up around Cloudi while it shows LOVE YOU. */
function Hearts({ state }: { state: React.MutableRefObject<{ emote: Face }> }) {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.12);
    sh.bezierCurveTo(-0.2, 0.02, -0.12, 0.16, 0, 0.07);
    sh.bezierCurveTo(0.12, 0.16, 0.2, 0.02, 0, -0.12);
    const e = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
    e.center();
    return e;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const amt = useRef(0);
  useFrame((st, dt) => {
    amt.current = THREE.MathUtils.damp(amt.current, state.current.emote === "love" ? 1 : 0, 4, dt);
    const grp = g.current;
    if (!grp) return;
    grp.visible = amt.current > 0.02;
    if (!grp.visible) return;
    grp.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.45 + i / 5) % 1;
      const side = i % 2 ? 1 : -1;
      c.position.set(side * (0.95 + (i % 3) * 0.12) + Math.sin(t * 6 + i) * 0.08, -0.2 + t * 1.3, 0.1 + (i % 2) * 0.1);
      c.rotation.set(0, Math.sin(t * 4 + i) * 0.6, side * 0.25);
      c.scale.setScalar((0.6 + (i % 3) * 0.2) * Math.sin(t * Math.PI) * amt.current);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} geometry={geo}>
          <meshPhysicalMaterial color="#ff3b5c" roughness={0.25} clearcoat={1} emissive="#ff1f4b" emissiveIntensity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

export default function CloudiSprite({ ctl, day }: { ctl: React.MutableRefObject<CloudiControls>; day: number }) {
  const texs = useLoader(THREE.TextureLoader, URLS);
  useMemo(() => texs.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }), [texs]);
  const blob = useMemo(blobTexture, []);

  const rig = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const front = useRef<THREE.MeshBasicMaterial>(null);
  const back = useRef<THREE.MeshBasicMaterial>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const hat = useRef<THREE.Group>(null);
  const prop = useRef<Prop>(null);

  const st = useRef({
    face: "hehe" as Face, fade: 1,
    yaw: 0, x: 0, y: 0, tilt: 0,
    gesture: null as Gesture, gT: 0,
    idle: null as null | "look" | "hop" | "face", idleT: 0, idleFace: "love" as Face, nextIdle: 5,
    spin: 0,
    emote: "hehe" as Face,
  });

  const tint = useMemo(() => new THREE.Color(), []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const t = state.clock.elapsedTime;
    const s = st.current;
    const c = ctl.current;
    const base = activityPose(c.activity);

    if (c.gesture !== s.gesture) { s.gesture = c.gesture; s.gT = 0; }
    s.gT += dt;

    // random idle moments while Cloudi is on its own
    if (!c.gesture && !c.interacting) {
      s.nextIdle -= dt;
      if (s.idle) {
        s.idleT += dt;
        if (s.idleT > 1.6) s.idle = null;
      } else if (s.nextIdle <= 0 && c.activity !== "sleep") {
        const pick = ["look", "hop", "face"][Math.floor(Math.random() * 3)] as "look" | "hop" | "face";
        s.idle = pick; s.idleT = 0;
        s.idleFace = (["love", "hehe", "hmph", "morning"] as Face[])[Math.floor(Math.random() * 4)];
        s.nextIdle = 6 + Math.random() * 7;
      }
    } else s.idle = null;

    // target pose
    let face = base.face;
    let yaw = c.interacting ? 0 : base.yaw;
    let x = c.interacting ? 0 : base.dx;
    let y = c.interacting ? 0.05 : base.dy;
    let tilt = c.interacting ? 0 : base.tilt;
    let hop = 0, wave = 0, squash = 0;
    prop.current = c.interacting || c.gesture ? null : base.prop;

    if (s.idle === "look") { yaw += Math.sin(s.idleT * 4) * 0.35; }
    if (s.idle === "hop") { hop = Math.sin(Math.min(1, s.idleT / 0.6) * Math.PI) * 0.22; }
    if (s.idle === "face" && c.activity !== "type") face = s.idleFace;

    const g = c.gesture;
    if (g === "notice") { face = "sorry"; yaw = 0; x = 0; tilt = 0.06; hop = Math.sin(Math.min(1, s.gT / 0.4) * Math.PI) * 0.15; y = 0.05; }
    if (g === "greet") { face = "morning"; yaw = 0; x = 0; y = 0.08; wave = Math.sin(s.gT * 9) * 0.09; hop = Math.max(0, Math.sin(s.gT * 4)) * 0.08; }
    if (g === "festive") { face = "love"; yaw = 0; x = 0; y = 0.1; hop = Math.sin(Math.min(1, s.gT / 1.2) * Math.PI) * 0.4; }
    if (g === "talk") { face = Math.floor(t * 3) % 3 === 0 ? "morning" : "hehe"; yaw = 0; x = 0; squash = Math.abs(Math.sin(t * 9)) * 0.03; }
    if (g === "listen") { face = "love"; yaw = 0; x = 0; tilt = Math.sin(t * 0.8) * 0.05; }
    if (g === "bye") { face = s.gT < 1.8 ? "morning" : "sorry"; yaw = 0; x = 0; wave = s.gT < 1.8 ? Math.sin(s.gT * 10) * 0.1 : 0; }

    // activity motion
    let actY = Math.sin(t * base.speed * 2) * base.bob;
    let actTilt = 0;
    let stretch = 0;
    if (!g && !c.interacting) {
      if (c.activity === "stretch") stretch = Math.max(0, Math.sin(t * 0.9)) * 0.12;
      if (c.activity === "relax") actTilt = Math.sin(t * 1.3) * 0.12;
      if (c.activity === "yoga") actTilt = Math.sin(t * 0.5) * 0.06;
      if (c.activity === "lift") squash = Math.abs(Math.sin(t * 2.2)) * 0.05;
      if (c.activity === "sleep") actY = Math.sin(t * 1.2) * 0.02;
    } else actY = Math.sin(t * 2) * 0.03;

    // festive spin
    if (g === "festive") s.spin = Math.min(1, s.gT / 1.2);
    else s.spin = s.spin > 0 && s.spin < 1 ? Math.min(1, s.spin + dt) : 0;
    const spinY = g === "festive" ? THREE.MathUtils.smootherstep(s.spin, 0, 1) * Math.PI * 2 : 0;

    s.yaw = THREE.MathUtils.damp(s.yaw, yaw, 4, dt);
    s.x = THREE.MathUtils.damp(s.x, x, 3, dt);
    s.y = THREE.MathUtils.damp(s.y, y, 3, dt);
    s.tilt = THREE.MathUtils.damp(s.tilt, tilt + actTilt, 4, dt);

    // per-expression motion, like the animated stickers
    let emY = 0, emTilt = 0, emNod = 0, emPulse = 0;
    const shown = s.face;
    if (shown === "hehe") { emY = Math.abs(Math.sin(t * 13)) * 0.035; emTilt = Math.sin(t * 6.5) * 0.045; squash += Math.abs(Math.sin(t * 13)) * 0.015; }
    if (shown === "love") { const b = (t * 1.25) % 1; emPulse = (Math.exp(-Math.pow((b - 0.1) * 22, 2)) + 0.7 * Math.exp(-Math.pow((b - 0.28) * 22, 2))) * 0.05; emTilt = Math.sin(t * 1.4) * 0.05; }
    if (shown === "sorry") { emTilt = Math.sin(t * 1.3) * 0.08; emY = -0.03 + Math.sin(t * 2.6) * 0.01; squash -= 0.015; }
    if (shown === "hmph") { emPulse = 0.025 + Math.sin(t * 1.6) * 0.012; emTilt = Math.sin(t * 22) * 0.012 * (Math.sin(t * 0.9) > 0.85 ? 1 : 0); }
    if (shown === "thanks") { emNod = Math.max(0, Math.sin(t * 1.8)) * 0.16; emY = -Math.max(0, Math.sin(t * 1.8)) * 0.025; }
    if (shown === "morning") { emTilt = Math.sin(t * 5.5) * 0.05; emY = Math.abs(Math.sin(t * 2.75)) * 0.03; }
    st.current.emote = shown;

    // expression cross-fade
    if (face !== s.face) {
      if (back.current && front.current && front.current.map) { back.current.map = front.current.map; back.current.opacity = 1; }
      s.face = face; s.fade = 0;
      if (front.current) front.current.map = texs[FACES.indexOf(face)];
    }
    s.fade = Math.min(1, s.fade + dt * 6);
    if (front.current) {
      if (!front.current.map) front.current.map = texs[FACES.indexOf(face)];
      front.current.opacity = s.fade;
      front.current.needsUpdate = true;
    }
    if (back.current) { back.current.opacity = 1 - s.fade; back.current.visible = s.fade < 1 && !!back.current.map; }

    // night tint so Cloudi sits in the room light
    tint.setRGB(1, 1, 1).lerp(new THREE.Color("#c9cdf5"), (1 - day) * 0.35);
    front.current?.color.copy(tint);
    back.current?.color.copy(tint);

    if (rig.current) rig.current.position.set(s.x, s.y + actY + hop + emY, 0);
    if (turn.current) {
      // billboard towards the camera, then turn by the pose yaw
      turn.current.quaternion.copy(state.camera.quaternion);
      turn.current.rotateY(s.yaw + spinY);
      turn.current.rotateZ(s.tilt + wave + emTilt);
      turn.current.rotateX(-emNod);
    }
    if (body.current) {
      const breath = Math.sin(t * 2.2) * 0.012;
      body.current.scale.set(1 + squash + breath + emPulse, 1 - squash - breath + stretch + emPulse, 1);
    }
    if (shadow.current) {
      const h = s.y + actY + hop;
      const k = 1 - Math.min(0.5, Math.max(0, h) * 0.6);
      shadow.current.scale.set(1.5 * k, 0.55 * k, 1);
      shadow.current.position.set(s.x, -H / 2 - 0.02 - Math.max(0, s.y) * 0.1, 0.1);
      ((shadow.current.material as THREE.MeshBasicMaterial).opacity) = 0.6 * k;
    }
    if (hat.current) hat.current.visible = c.festive;
  });

  return (
    <group>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} opacity={0.6} />
      </mesh>
      <group ref={rig}>
        <Aura state={st} />
        <Hearts state={st} />
        <group ref={turn}>
          <group ref={body}>
            <mesh renderOrder={2}>
              <planeGeometry args={[W, H]} />
              <meshBasicMaterial ref={back} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} opacity={0} />
            </mesh>
            <mesh renderOrder={3} position={[0, 0, 0.002]}>
              <planeGeometry args={[W, H]} />
              <meshBasicMaterial ref={front} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <group ref={hat}><SantaHat /></group>
            <Props which={prop} />
          </group>
        </group>
      </group>
    </group>
  );
}

useLoader.preload(THREE.TextureLoader, URLS);
