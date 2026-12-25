import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { Activity } from "./schedule";

export type Gesture = "notice" | "greet" | "festive" | "talk" | "listen" | "bye" | null;

export type CloudiControls = {
  activity: Activity;
  gesture: Gesture;
  /** seconds since the gesture started (set by the model) */
  festive: boolean;
  interacting: boolean;
};

const MODEL = "/cloudi/cloudi.glb";
useGLTF.preload(MODEL, "/draco/");

// ---------------------------------------------------------------- fur shells
const FUR_VERT = /* glsl */ `
  uniform float uT;
  uniform float uLen;
  uniform float uTime;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vCol;
  void main() {
    vPos = position;
    // keep the face smooth and the fluff on the cheeks, edges, chin and crown
    float face = smoothstep(0.18, 0.42, position.z) * (1.0 - smoothstep(0.55, 0.85, abs(position.x)))
               * smoothstep(-0.62, -0.38, position.y) * (1.0 - smoothstep(0.62, 0.86, position.y));
    vec3 n = normalize(normal);
    // fluff lives on the silhouette (cheeks, sides, crown, chin), the front stays clean
    float edge = 1.0 - smoothstep(0.15, 0.7, n.z);
    float len = uLen * mix(1.0, 0.08, face) * mix(0.15, 1.0, edge);
    // a little gravity and a slow breeze bend the tips
    vec3 bend = vec3(sin(uTime * 1.3 + position.y * 4.0) * 0.012, -0.03, 0.0) * uT * uT;
    vec3 p = position + n * len * uT + bend * len * 12.0;
    #ifdef USE_COLOR
      vCol = color.rgb;
    #else
      vCol = vec3(1.0);
    #endif
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * n);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FUR_FRAG = /* glsl */ `
  uniform float uT;
  uniform vec3 uLight;
  uniform float uWarm;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vCol;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 cell = floor(vPos * 150.0);
    float strand = hash(cell);
    if (strand < uT * 0.95 + 0.04) discard;
    vec3 N = normalize(vN);
    float diff = 0.62 + 0.38 * max(dot(N, normalize(uLight)), 0.0);
    float ao = mix(0.62, 1.05, uT);
    float rim = pow(1.0 - max(dot(N, vView), 0.0), 2.2);
    // warm glow along the bottom edge, cool lavender on the crown (as in the art)
    float bottom = 1.0 - smoothstep(-0.7, -0.25, vPos.y);
    vec3 base = mix(vec3(1.0, 0.99, 0.985), vCol, 0.35);
    base = mix(base, vec3(0.9, 0.9, 1.0), smoothstep(0.5, 0.95, vPos.y) * 0.4);
    vec3 col = base * diff * ao;
    col += vec3(1.0, 0.62, 0.25) * bottom * (0.55 + 0.6 * uT) * uWarm;
    col += vec3(1.0, 0.8, 0.6) * rim * 0.35;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function makeFur(body: THREE.Mesh, shells = 10, len = 0.06) {
  const group = new THREE.Group();
  const mats: THREE.ShaderMaterial[] = [];
  for (let i = 1; i <= shells; i++) {
    const m = new THREE.ShaderMaterial({
      vertexShader: FUR_VERT,
      fragmentShader: FUR_FRAG,
      vertexColors: Boolean(body.geometry.getAttribute("color")),
      uniforms: {
        uT: { value: i / shells },
        uLen: { value: len },
        uTime: { value: 0 },
        uLight: { value: new THREE.Vector3(-0.4, 0.8, 0.6) },
        uWarm: { value: 1 },
      },
    });
    mats.push(m);
    const shell = new THREE.Mesh(body.geometry, m);
    shell.renderOrder = i;
    shell.frustumCulled = false;
    group.add(shell);
  }
  return { group, mats };
}

// ----------------------------------------------------------------- props
function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
}
function makeMug() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.2, 24), mat("#d8433c", { roughness: 0.35 }));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), cup.material);
  handle.position.set(0.12, 0, 0);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.095, 20), mat("#4a2612"));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.085;
  g.add(cup, handle, coffee);
  return g;
}
function makeDumbbell() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 10), mat("#9aa3ad", { metalness: 0.8, roughness: 0.3 }));
  bar.rotation.z = Math.PI / 2;
  const w = mat("#3b82f6", { roughness: 0.4 });
  for (const x of [-0.14, 0.14]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 16), w);
    plate.rotation.z = Math.PI / 2;
    plate.position.x = x;
    g.add(plate);
  }
  g.add(bar);
  return g;
}
function makeBook() {
  const g = new THREE.Group();
  const cover = mat("#7c3aed");
  const pages = mat("#fff7e6");
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.03), cover);
  l.position.set(-0.13, 0, 0);
  l.rotation.y = 0.35;
  const r = l.clone();
  r.position.x = 0.13;
  r.rotation.y = -0.35;
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.04), pages);
  p.position.z = 0.03;
  g.add(l, r, p);
  return g;
}
function makeCan() {
  const g = new THREE.Group();
  const m = mat("#22c55e", { metalness: 0.3, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.22, 20), m);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.32, 8), m);
  spout.position.set(0.2, 0.06, 0);
  spout.rotation.z = -1.0;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.04, 10), m);
  rose.position.set(0.33, 0.15, 0);
  rose.rotation.z = -1.0;
  g.add(body, spout, rose);
  return g;
}
function makeSpoon() {
  const g = new THREE.Group();
  const m = mat("#d1d5db", { metalness: 0.9, roughness: 0.2 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), m);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), m);
  bowl.scale.set(1, 0.4, 1.3);
  bowl.position.y = 0.14;
  g.add(stick, bowl);
  g.rotation.z = 0.5;
  return g;
}
function makeHat() {
  const g = new THREE.Group();
  const red = mat("#d61f36", { roughness: 0.75 });
  const white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.62, 28, 1, true), red);
  cone.position.y = 0.32;
  cone.rotation.z = -0.32;
  cone.position.x = 0.08;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.085, 12, 32), white);
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), white);
  pom.position.set(0.28, 0.6, 0);
  g.add(cone, brim, pom);
  return g;
}
function makeHolly() {
  const g = new THREE.Group();
  const leaf = mat("#15803d", { roughness: 0.5 });
  const berry = mat("#e11d48", { roughness: 0.3, emissive: "#7f1d1d", emissiveIntensity: 0.3 });
  for (const a of [-0.6, 0.6]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), leaf);
    l.scale.set(1, 0.4, 0.15);
    l.rotation.z = a;
    l.position.set(Math.sin(a) * 0.08, Math.cos(a) * 0.03, 0);
    g.add(l);
  }
  for (const x of [-0.025, 0.025]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), berry);
    b.position.set(x, -0.03, 0.03);
    g.add(b);
  }
  return g;
}

// ------------------------------------------------------------------ helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const damp = THREE.MathUtils.damp;
const REST_L = v3(-0.55, -0.3, 0.12);
const REST_R = v3(0.55, -0.3, 0.12);
// hand centres in Cloudi space (x right, y up, z towards the viewer)
const SIDE_L = v3(-0.86, -0.46, 0.3);
const SIDE_R = v3(0.86, -0.46, 0.3);

type Pose = {
  pos: THREE.Vector3; // body offset
  rot: THREE.Euler; // body rotation (y is added to facing)
  face: number; // yaw towards the activity
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  morph: Record<string, number>; // "eye:close", "mouth:open", "brows:angry", ...
  prop: "mug" | "dumbbells" | "book" | "can" | "spoon" | null;
  zzz?: boolean;
};

function basePose(): Pose {
  return {
    pos: v3(0, 0, 0),
    rot: new THREE.Euler(0, 0, 0),
    face: 0,
    handL: SIDE_L.clone(),
    handR: SIDE_R.clone(),
    morph: {},
    prop: null,
  };
}

const wave = (t: number, s = 1) => Math.sin(t * s);
const pulse = (t: number, period: number, dur: number) => {
  const x = (t % period) / dur;
  return x < 1 ? Math.sin(x * Math.PI) : 0;
};

/** What Cloudi's body does for each activity at time t (seconds). */
function activityPose(a: Activity, t: number): Pose {
  const p = basePose();
  const bob = wave(t, 1.8) * 0.04;
  p.pos.y = 0.12 + bob;
  switch (a) {
    case "sleep": {
      p.pos.set(0.05, -0.12 + wave(t, 0.9) * 0.015, 0);
      p.rot.set(-0.1, 0, 0.18);
      p.handL.set(-0.5, -0.4, 0.28);
      p.handR.set(0.5, -0.4, 0.28);
      p.morph = { "eye:close": 1, "eye:lid_closed": 1, "mouth:o": 0.25 + wave(t, 0.9) * 0.1 };
      p.zzz = true;
      break;
    }
    case "stretch": {
      const s = pulse(t, 7, 3.2);
      p.handL.lerpVectors(SIDE_L, v3(-0.98, 0.72, 0.15), s);
      p.handR.lerpVectors(SIDE_R, v3(0.98, 0.72, 0.15), s);
      p.pos.y += s * 0.08;
      p.rot.z = wave(t, 0.8) * 0.05;
      p.morph = { "eye:close": s, "eye:lid_closed": s, "mouth:o": s * 0.9, "eye:half": (1 - s) * 0.45 };
      break;
    }
    case "coffee": {
      const sip = pulse(t, 6, 2.2);
      p.handR.lerpVectors(v3(0.62, -0.5, 0.62), v3(0.22, -0.3, 0.86), sip);
      p.morph = { "eye:close": sip, "eye:lid_happy": sip, "mouth:o": sip * 0.4 };
      p.prop = "mug";
      p.face = -0.15;
      break;
    }
    case "type": {
      p.face = -0.35;
      p.pos.y = 0.08 + bob * 0.4;
      p.handL.set(-0.34, -0.6 + Math.max(0, wave(t, 14)) * 0.05, 0.78);
      p.handR.set(0.34, -0.6 + Math.max(0, wave(t + 0.6, 13)) * 0.05, 0.78);
      p.rot.x = 0.08;
      p.morph = { "eye:look_l": 0.35, "eye:half": 0.15, "brows:raise": 0.2 + pulse(t, 9, 1.5) * 0.4 };
      break;
    }
    case "call": {
      p.face = -0.2;
      p.handR.set(0.82, -0.02, 0.42);
      const talk = (Math.sin(t * 9) * 0.5 + 0.5) * (Math.sin(t * 0.9) > -0.2 ? 1 : 0);
      p.morph = { "mouth:open": talk * 0.7, "brows:raise": 0.3, "eye:lid_happy": pulse(t, 8, 1.2) };
      p.rot.z = wave(t, 1.1) * 0.04;
      break;
    }
    case "eat": {
      const bite = pulse(t, 3.4, 1.4);
      p.handR.lerpVectors(v3(0.48, -0.6, 0.72), v3(0.18, -0.36, 0.88), bite);
      p.handL.set(-0.5, -0.6, 0.62);
      p.morph = { "mouth:open": bite * 0.9, "eye:close": bite * 0.8, "eye:lid_happy": bite };
      p.prop = "spoon";
      break;
    }
    case "lift": {
      const c = Math.sin(t * 2.4) * 0.5 + 0.5;
      p.handL.set(-0.98, -0.45 + c * 0.55, 0.32);
      p.handR.set(0.98, -0.45 + (1 - c) * 0.55, 0.32);
      p.pos.y += c * 0.03;
      p.morph = { "brows:angry": 0.35, "mouth:pout": 0.4, "eye:half": 0.25 };
      p.prop = "dumbbells";
      break;
    }
    case "yoga": {
      const s = Math.sin(t * 0.7);
      p.rot.z = s * 0.22;
      p.handL.set(-0.82, 0.62, 0.1);
      p.handR.set(0.82, 0.62, 0.1);
      p.morph = { "eye:close": 1, "eye:lid_happy": 1 };
      break;
    }
    case "water": {
      const tip = pulse(t, 5, 3);
      p.face = 0.45;
      p.handR.set(0.95, -0.25 - tip * 0.05, 0.55);
      p.morph = { "eye:close": 0.9, "eye:lid_happy": 1, "mouth:open": 0.4 };
      p.prop = "can";
      p.rot.z = -tip * 0.08;
      break;
    }
    case "relax": {
      p.rot.z = wave(t, 0.9) * 0.12;
      p.pos.x = wave(t, 0.9) * 0.1;
      p.morph = { "eye:half": 0.55, "mouth:open": 0.2 };
      p.handL.set(-0.82, -0.2, 0.25);
      p.handR.set(0.82, -0.2, 0.25);
      break;
    }
    case "tv": {
      p.pos.y = -0.02 + bob * 0.3;
      const laugh = pulse(t, 11, 1.6);
      p.morph = { "eye:look_r": 0.25 * (1 - laugh), "eye:close": laugh, "eye:lid_happy": laugh, "mouth:open": laugh };
      p.pos.y += laugh * 0.05 * Math.abs(Math.sin(t * 18));
      p.face = 0.15;
      break;
    }
    case "read": {
      p.handL.set(-0.27, -0.38, 0.82);
      p.handR.set(0.27, -0.38, 0.82);
      p.rot.x = 0.12;
      p.morph = { "eye:half": 0.35, "brows:raise": pulse(t, 10, 1.5) * 0.5 };
      p.prop = "book";
      break;
    }
  }
  return p;
}

/** Interaction gestures layered over the activity. */
function gesturePose(g: Gesture, t: number, base: Pose): Pose {
  if (!g) return base;
  const p = basePose();
  p.pos.y = 0.14 + wave(t, 2.2) * 0.04;
  switch (g) {
    case "notice":
      p.morph = { "eye:wide": Math.min(1, t * 3), "brows:raise": 0.8, "mouth:o": 0.35 };
      p.pos.y += Math.min(1, t * 4) * 0.06;
      break;
    case "greet":
    case "bye": {
      const w = Math.sin(t * 9);
      p.handR.set(1.18 + w * 0.06, 0.22 + Math.abs(w) * 0.05, 0.38);
      p.pos.y += Math.abs(Math.sin(t * 4.5)) * 0.07;
      p.rot.z = -0.06 + w * 0.03;
      p.morph = g === "greet"
        ? { "eye:close": 1, "eye:lid_happy": 1, "mouth:open": 0.9, "brows:raise": 0.5 }
        : { "eye:close": 0.9, "eye:lid_happy": 1, "mouth:open": 0.55, "brows:worried": 0.35 };
      break;
    }
    case "festive": {
      const s = Math.min(1, t / 1.4);
      p.rot.y = s * Math.PI * 2;
      p.pos.y += Math.sin(s * Math.PI) * 0.35;
      p.handL.set(-1.05, 0.35, 0.3);
      p.handR.set(1.05, 0.35, 0.3);
      p.morph = { "eye:close": 1, "eye:lid_happy": 1, "mouth:open": 1 };
      break;
    }
    case "talk": {
      const talk = Math.sin(t * 10) * 0.5 + 0.5;
      p.handR.set(0.9, -0.15 + Math.sin(t * 3) * 0.08, 0.42);
      p.morph = { "mouth:open": talk * 0.75, "brows:raise": 0.35, "eye:lid_happy": 0.2 };
      p.rot.z = Math.sin(t * 2) * 0.04;
      break;
    }
    case "listen":
      p.morph = { "brows:raise": 0.35, "eye:wide": 0.2, "mouth:open": 0.15 };
      p.rot.z = Math.sin(t * 0.8) * 0.06;
      break;
  }
  return p;
}

// -------------------------------------------------------------------- model
export default function CloudiModel({ ctl }: { ctl: React.MutableRefObject<CloudiControls> }) {
  const { scene } = useGLTF(MODEL, "/draco/");
  const root = useRef<THREE.Group>(null);

  const rig = useMemo(() => {
    const bones: Record<string, THREE.Object3D> = {};
    const morphs: Record<string, THREE.Mesh[]> = { eye: [], mouth: [], brows: [] };
    let body = null as THREE.Mesh | null;
    let heart = null as THREE.Object3D | null;
    scene.traverse((o) => {
      const b = o as THREE.Bone;
      if (b.isBone) bones[o.name.replace(/_\d+$/, "")] = o;
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        let n: THREE.Object3D | null = m;
        let owner = "";
        while (n) {
          if (["eyeL", "eyeR"].includes(n.name)) { owner = "eye"; break; }
          if (n.name === "mouth" || n.name === "brows") { owner = n.name; break; }
          n = n.parent;
        }
        if (owner && m.morphTargetDictionary) morphs[owner].push(m);
        if (/^body/.test(m.name) && (m.geometry.getAttribute("position")?.count ?? 0) > 3000) body = m;
        const mm = m.material as THREE.MeshStandardMaterial;
        if (mm && mm.name === "blush") { mm.depthWrite = false; }
      }
      if (/^heart/.test(o.name) && !(o as THREE.Bone).isBone && (o as THREE.Mesh).isMesh) heart = o;
    });
    const rest: Record<string, THREE.Vector3> = {};
    for (const k of Object.keys(bones)) rest[k] = bones[k].position.clone();

    let fur: ReturnType<typeof makeFur> | null = null;
    if (body) {
      fur = makeFur(body);
      (body as THREE.Mesh).add(fur.group);
    }
    // held props (children of the hand bones; the bone origin is the paw centre)
    const props = {
      mug: makeMug(),
      dumbbells: [makeDumbbell(), makeDumbbell()],
      book: makeBook(),
      can: makeCan(),
      spoon: makeSpoon(),
    };
    props.mug.position.set(0.04, 0.07, 0.1);
    props.spoon.position.set(-0.05, 0.12, 0.1);
    props.can.position.set(0.05, -0.05, 0.12);
    props.book.position.set(0.27, 0.05, 0.12);
    bones.handR?.add(props.mug, props.spoon, props.can);
    bones.handL?.add(props.book);
    bones.handL?.add(props.dumbbells[0]);
    bones.handR?.add(props.dumbbells[1]);
    const hat = makeHat();
    hat.position.set(0.18, 0.9, -0.12);
    hat.rotation.set(-0.15, 0, -0.32);
    bones.headset?.add(hat);
    const holly = makeHolly();
    holly.position.set(-1.33, 0.32, 0.34);
    holly.rotation.y = -0.6;
    bones.headset?.add(holly);
    return { bones, rest, morphs, fur, props, hat, holly, heart };
  }, [scene]);

  const st = useRef({ t: 0, gT: 0, lastG: null as Gesture, lastA: "" as string, aT: 0, blink: 2, idleAt: 6, idle: 0, idleKind: 0, yaw: 0 });
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), e: new THREE.Euler() }), []);
  const cur = useRef<Record<string, number>>({});

  useEffect(() => () => { rig.fur?.mats.forEach((m) => m.dispose()); }, [rig]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = st.current;
    const c = ctl.current;
    s.t += dt;
    if (c.gesture !== s.lastG) { s.lastG = c.gesture; s.gT = 0; }
    if (c.activity !== s.lastA) { s.lastA = c.activity; s.aT = 0; }
    s.gT += dt;
    s.aT += dt;

    const act = activityPose(c.activity, s.aT);
    const p = c.gesture ? gesturePose(c.gesture, s.gT, act) : act;
    if (!c.gesture && act.prop === null && c.activity !== "sleep") {
      // random idle moments: look around, a happy wiggle, a yawn, a little hop
      if (s.t > s.idleAt) { s.idleKind = Math.floor(Math.random() * 4); s.idle = 0; s.idleAt = s.t + 7 + Math.random() * 9; }
      if (s.idle < 1.6) {
        const k = Math.sin((s.idle / 1.6) * Math.PI);
        if (s.idleKind === 0) p.morph["eye:look_l"] = (p.morph["eye:look_l"] ?? 0) + k * 0.8;
        if (s.idleKind === 1) { p.rot.z += Math.sin(s.idle * 12) * 0.06 * k; p.morph["eye:lid_happy"] = k; p.morph["eye:close"] = k; }
        if (s.idleKind === 2) p.morph["mouth:o"] = k * 0.8;
        if (s.idleKind === 3) p.pos.y += k * 0.12;
      }
      s.idle += dt;
    }

    // blinking (not while eyes are already shut)
    s.blink -= dt;
    if (s.blink < 0) s.blink = 2.5 + Math.random() * 3;
    const blinkK = s.blink < 0.14 ? Math.sin((s.blink / 0.14) * Math.PI) : 0;
    if ((p.morph["eye:close"] ?? 0) < 0.5 && !p.zzz) p.morph["eye:close"] = Math.max(p.morph["eye:close"] ?? 0, blinkK);

    // ---- apply body
    const b = rig.bones;
    const k = 6;
    const body = b.body;
    if (body) {
      const r = rig.rest.body;
      body.position.x = damp(body.position.x, r.x + p.pos.x, k, dt);
      body.position.y = damp(body.position.y, r.y + p.pos.y, k, dt);
      body.position.z = damp(body.position.z, r.z + p.pos.z, k, dt);
      const yawTarget = (c.interacting || c.gesture ? 0 : act.face) + p.rot.y;
      s.yaw = c.gesture === "festive" ? yawTarget : damp(s.yaw, yawTarget, 4, dt);
      tmp.e.set(damp(body.rotation.x, p.rot.x, k, dt), s.yaw, damp(body.rotation.z, p.rot.z, k, dt));
      body.rotation.copy(tmp.e);
    }
    const hk = 8;
    for (const [name, target, restC] of [["handL", p.handL, REST_L], ["handR", p.handR, REST_R]] as const) {
      const bone = b[name];
      if (!bone) continue;
      const r = rig.rest[name];
      bone.position.x = damp(bone.position.x, r.x + target.x - restC.x, hk, dt);
      bone.position.y = damp(bone.position.y, r.y + target.y - restC.y, hk, dt);
      bone.position.z = damp(bone.position.z, r.z + target.z - restC.z, hk, dt);
    }
    if (b.headset) b.headset.rotation.z = Math.sin(s.t * 1.8 + 0.6) * 0.015;

    // ---- face morphs (eased)
    const want: Record<string, number> = p.morph;
    const keys = new Set([...Object.keys(want), ...Object.keys(cur.current)]);
    for (const key of keys) {
      const v = damp(cur.current[key] ?? 0, Math.min(1, want[key] ?? 0), key.endsWith("close") ? 22 : 9, dt);
      cur.current[key] = v;
      const [owner, name] = key.split(":");
      for (const m of rig.morphs[owner] ?? []) {
        const i = m.morphTargetDictionary?.[name];
        if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = v;
      }
    }

    // ---- props, outfit, fur
    const pr = c.gesture ? null : act.prop;
    rig.props.mug.visible = pr === "mug";
    rig.props.spoon.visible = pr === "spoon";
    rig.props.can.visible = pr === "can";
    rig.props.book.visible = pr === "book";
    rig.props.dumbbells.forEach((d) => (d.visible = pr === "dumbbells"));
    rig.hat.visible = c.festive;
    rig.holly.visible = c.festive;
    if (rig.heart) rig.heart.visible = false;
    if (rig.fur) for (const m of rig.fur.mats) m.uniforms.uTime.value = s.t;
    if (root.current) root.current.userData.zzz = Boolean(act.zzz && !c.gesture);
  });

  return (
    <group ref={root}>
      <primitive object={scene} />
    </group>
  );
}
