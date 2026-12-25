import { useEffect, useMemo, useRef } from "react";
import { tex } from "./kit";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import type { Activity } from "./schedule";

/* Cloudi is drawn from the original character art (cut out of the reference
   images), standing in the three.js rooms. A shader brings the art to life
   (blinks, winks, eyes that follow the visitor, a talking mouth, blushing
   cheeks, teary eyes, a pulsing circuit glow); the body squashes, bounces,
   nods and turns; each routine and mood has its own expressions and props. */

export type Face = "hmph" | "hehe" | "love" | "sorry" | "thanks" | "morning";
export type Gesture = "notice" | "greet" | "festive" | "talk" | "listen" | "bye" | "giggle" | "welcome" | "explain" | null;
/** Moods the team can switch on from /admin/cloudi. null = natural. */
export type Mood = "happy" | "stressed" | "sad" | "angry" | "quiet" | "engaged" | "mischievous";
export const MOODS: { id: Mood; label: string; emoji: string; hint: string }[] = [
  { id: "happy", label: "Happy & joyful", emoji: "😄", hint: "Bright eyes, big smile, bouncy and waving" },
  { id: "stressed", label: "Work stress / tired", emoji: "😮‍💨", hint: "Tense, sighing, sleepy eyes, holding coffee" },
  { id: "sad", label: "Sad / crying", emoji: "😢", hint: "Droopy, teary eyes, slow head tilt, cool light" },
  { id: "angry", label: "Angry / frustrated", emoji: "😤", hint: "Furrowed brows, puffed cheeks, steam — still cute" },
  { id: "quiet", label: "Isolated / quiet", emoji: "🌧️", hint: "Sits quietly in the corner by the window, dim light" },
  { id: "engaged", label: "Engaged & talkative", emoji: "🗣️", hint: "Alert, direct eye contact, lively lip-sync" },
  { id: "mischievous", label: "Mischievous", emoji: "😏", hint: "Playful smirk and a cheeky wink" },
];
export type CloudiControls = {
  activity: Activity; gesture: Gesture; festive: boolean; interacting: boolean;
  /** where the visitor's pointer is, relative to Cloudi (-1..1, y down) */
  look: [number, number];
  /** performance.now() of the last pointer move */
  lookAt: number;
  /** the visitor has been idle a while: sleepy eyelids */
  drowsy: boolean;
  /** mood set by the team, null = natural */
  mood: Mood | null;
  /** Cloudi has risen off its activity to face the visitor */
  risen: boolean;
};

const FACES: Face[] = ["hmph", "hehe", "love", "sorry", "thanks", "morning"];
const URLS = FACES.map((f) => `/cloudi/cut/${f}.webp`);
/** Starts loading Cloudi's six faces now, so the bot and the gift reveal can
 *  show Cloudi straight away when they mount (they share the cache). */
export const warmCloudi = () => useLoader.preload(THREE.TextureLoader, URLS);
const W = 2.05;
const H = W / 1.324;

/* Eyes in each open-eyed expression, in art pixels (384 x 290):
   centre x, centre y, radius x, radius y. Used for blinking and for pupils
   that follow the visitor. The mouth is animated while Cloudi talks. */
const EYES: Partial<Record<Face, [number, number, number, number][]>> = {
  hmph: [[166, 168, 31, 24], [276, 167, 27, 25]],
  sorry: [[161, 176, 31, 27], [275, 172, 25, 28]],
  morning: [[161, 173, 30, 27], [277, 169, 26, 27]],
};
const MOUTH: Partial<Record<Face, [number, number, number, number]>> = {
  morning: [227, 192, 18, 13], hehe: [229, 190, 17, 13], love: [229, 190, 17, 13], hmph: [222, 184, 15, 8], sorry: [223, 190, 15, 8],
};

type LiveUniforms = {
  uEye0: { value: THREE.Vector4 }; uEye1: { value: THREE.Vector4 }; uEyes: { value: number };
  uLids: { value: THREE.Vector2 }; uLook: { value: THREE.Vector2 }; uTime: { value: number };
  uMouth: { value: THREE.Vector4 }; uTalk: { value: number }; uTear: { value: number }; uBlush: { value: number };
};

/** The art material, brought to life in the shader. */
function makeLiveMaterial(opacity: number) {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity });
  const u: LiveUniforms = {
    uEye0: { value: new THREE.Vector4() }, uEye1: { value: new THREE.Vector4() }, uEyes: { value: 0 },
    uLids: { value: new THREE.Vector2() }, uLook: { value: new THREE.Vector2() }, uTime: { value: 0 },
    uMouth: { value: new THREE.Vector4() }, uTalk: { value: 0 }, uTear: { value: 0 }, uBlush: { value: 0 },
  };
  m.userData.u = u;
  m.customProgramCacheKey = () => "cloudi-live-2";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = `uniform vec4 uEye0; uniform vec4 uEye1; uniform float uEyes; uniform vec2 uLids; uniform vec2 uLook; uniform float uTime; uniform vec4 uMouth; uniform float uTalk; uniform float uTear; uniform float uBlush;\n` +
      sh.fragmentShader.replace("#include <map_fragment>", `
#ifdef USE_MAP
  vec2 px = vec2(vMapUv.x * 384.0, (1.0 - vMapUv.y) * 290.0);
  vec2 sp = px;
  float lid = 0.0, lash = 0.0, wet = 0.0; vec3 skin = vec3(1.0); float crease = 0.0;
  // talking: the mouth opens and closes
  if (uTalk > 0.001 && uMouth.z > 0.0) {
    vec2 dm = (px - uMouth.xy) / uMouth.zw; float rm = length(dm);
    float k = (1.0 - smoothstep(0.5, 1.7, rm)) * uTalk;
    sp.y = uMouth.y + (px.y - uMouth.y) / (1.0 + k * 0.55);
  }
  if (uEyes > 0.5) {
    for (int i = 0; i < 2; i++) {
      vec4 e = i == 0 ? uEye0 : uEye1;
      float L = i == 0 ? uLids.x : uLids.y;
      vec2 d = (px - e.xy) / e.zw; float r = length(d);
      if (r < 1.25) {
        float w = 1.0 - smoothstep(0.5, 1.02, r);
        sp = px - uLook * vec2(e.z * 0.26, e.w * 0.2) * w;
        float top = e.y - e.w * 1.08;
        float lidY = top + L * e.w * 2.2 + d.x * d.x * e.w * 0.32 * L;
        float inside = 1.0 - smoothstep(1.06, 1.22, r);
        if (px.y < lidY) {
          lid = max(lid, inside);
          crease = clamp((px.y - top) / max(1.0, lidY - top), 0.0, 1.0);
          skin = mix(vec3(1.0, 0.96, 0.96), texture2D(map, vec2((e.x + d.x * e.z * 0.6) / 384.0, 1.0 - (e.y + e.w * 1.55) / 290.0)).rgb, 0.45);
        }
        lash = max(lash, (1.0 - smoothstep(0.6, 2.4, abs(px.y - lidY))) * step(r, 1.1) * step(0.04, L));
        // teary eyes: a wet line along the lower lid
        wet = max(wet, uTear * (1.0 - smoothstep(0.0, 0.2, abs(r - 0.92))) * smoothstep(0.1, 0.6, d.y));
      }
      // a tear track running down the cheek
      float tx = abs(px.x - (e.x + e.z * (i == 0 ? -0.35 : 0.35)));
      float ty = px.y - (e.y + e.w * 0.9);
      wet = max(wet, uTear * (1.0 - smoothstep(1.2, 3.0, tx)) * step(0.0, ty) * (1.0 - smoothstep(10.0, 34.0 * uTear, ty)) * 0.7);
    }
  }
  vec4 sampledDiffuseColor = texture2D(map, vec2(sp.x / 384.0, 1.0 - sp.y / 290.0));
  if (lid > 0.0) {
    vec3 lc = skin * (1.0 - crease * crease * 0.16) + vec3(0.03, 0.0, 0.01) * (1.0 - crease);
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, lc, lid);
    sampledDiffuseColor.a = max(sampledDiffuseColor.a, lid);
  }
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.16, 0.08, 0.05), lash * 0.9);
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.75, 0.9, 1.0), wet * 0.75);
  vec3 c0 = sampledDiffuseColor.rgb;
  // the headband circuit glows in waves, like the animated stickers
  float gold = smoothstep(0.55, 0.8, c0.r) * smoothstep(0.2, 0.45, c0.g) * (1.0 - smoothstep(0.25, 0.5, c0.b))
             * step(25.0, px.y) * step(px.y, 150.0) * step(95.0, px.x) * step(px.x, 295.0);
  float wave = 0.5 + 0.5 * sin(uTime * 2.6 - px.y * 0.09 + abs(px.x - 214.0) * 0.02);
  sampledDiffuseColor.rgb += c0 * gold * (0.15 + wave * 0.45);
  // blushing cheeks
  float pink = smoothstep(0.08, 0.2, c0.r - c0.g) * smoothstep(0.6, 0.85, c0.r) * step(185.0, px.y) * step(px.y, 245.0);
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(1.0, 0.45, 0.55), pink * uBlush * 0.45);
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  return m;
}

/** QA: ?cloudiLid=0.6 freezes the eyelids; ?cloudiMood=sad previews a mood. */
const QS = typeof location === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search);
const FORCE_LID = parseFloat(QS.get("cloudiLid") ?? "");

function applyFace(m: THREE.MeshBasicMaterial, face: Face) {
  const u = m.userData.u as LiveUniforms;
  const e = EYES[face];
  u.uEyes.value = e ? 1 : 0;
  if (e) { u.uEye0.value.set(...e[0]); u.uEye1.value.set(...e[1]); }
  const mo = MOUTH[face];
  if (mo) u.uMouth.value.set(...mo); else u.uMouth.value.set(0, 0, 0, 0);
  m.userData.face = face;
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

/** A painted plush Santa cap, drawn to match the art: velvet red with soft
 *  shading, a fluffy fur brim and a floppy tip with a pom-pom. It sits on the
 *  head, slouched to the right, and moves with Cloudi. */
let capTex: THREE.CanvasTexture | null = null;
function capTexture() {
  if (capTex) return capTex;
  const c = document.createElement("canvas");
  c.width = 512; c.height = 400;
  const g = c.getContext("2d")!;
  const rnd = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
  // body of the cap, with a tip that flops over to the right
  g.save();
  g.beginPath();
  g.moveTo(70, 300);
  g.bezierCurveTo(70, 170, 170, 70, 300, 62);
  g.bezierCurveTo(390, 58, 450, 100, 452, 168);
  g.bezierCurveTo(430, 150, 400, 128, 372, 132);
  g.bezierCurveTo(400, 190, 430, 250, 440, 300);
  g.closePath();
  const body = g.createRadialGradient(210, 140, 20, 250, 220, 280);
  body.addColorStop(0, "#ff5a63"); body.addColorStop(0.45, "#de2238"); body.addColorStop(1, "#8e0b1d");
  g.fillStyle = body; g.fill();
  g.clip();
  // velvet: soft highlights and folds
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * 512, y = rnd() * 400;
    g.fillStyle = `rgba(255,${120 + rnd() * 80},${130 + rnd() * 60},${rnd() * 0.06})`;
    g.fillRect(x, y, 2, 2);
  }
  g.strokeStyle = "rgba(90,0,15,0.28)"; g.lineWidth = 10; g.lineCap = "round";
  g.beginPath(); g.moveTo(300, 290); g.quadraticCurveTo(330, 190, 372, 132); g.stroke();
  g.strokeStyle = "rgba(255,190,200,0.25)"; g.lineWidth = 16;
  g.beginPath(); g.moveTo(150, 270); g.quadraticCurveTo(170, 150, 270, 90); g.stroke();
  g.restore();
  // fluffy fur brim and pom-pom
  const fluff = (cx: number, cy: number, rx: number, ry: number, n: number, r0: number) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      const r = r0 * (0.5 + rnd() * 0.7);
      const sh = 0.82 + 0.18 * (1 - (y - (cy - ry)) / (2 * ry));
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      gr.addColorStop(0, `rgba(255,255,255,${0.95})`);
      gr.addColorStop(1, `rgba(${Math.round(225 * sh)},${Math.round(225 * sh)},${Math.round(235 * sh)},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  };
  g.fillStyle = "rgba(120,20,40,0.25)";
  g.beginPath(); g.ellipse(258, 318, 210, 34, 0.04, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f3f0f6";
  g.beginPath(); g.ellipse(255, 304, 205, 38, 0.04, 0, Math.PI * 2); g.fill();
  fluff(255, 302, 200, 34, 520, 22);
  g.fillStyle = "#f6f3f8"; g.beginPath(); g.arc(450, 178, 40, 0, Math.PI * 2); g.fill();
  fluff(450, 178, 40, 40, 140, 18);
  capTex = new THREE.CanvasTexture(c);
  capTex.colorSpace = THREE.SRGBColorSpace;
  capTex.anisotropy = 4;
  return capTex;
}

function SantaHat() {
  const map = useMemo(capTexture, []);
  // art pixels -> plane units (the art is 384 px across W)
  const k = W / 384;
  const w = 230 * k, h = w * (400 / 512);
  return (
    <mesh position={[(226 - 192) * k, (145 - 52) * k + h * 0.2, 0.01]} rotation={[0, 0, -0.16]} renderOrder={4}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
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

// ------------------------------------------------------------------ props
type Prop = "plate" | "fork" | "bottle" | "juice" | "mug" | "spoon" | "dumbbell" | "book" | "phone" | "controller" | "tablet" | "newspaper" | "guitar" | "mic" | "watch" | "popcorn";
const PROPS: Prop[] = ["plate", "fork", "bottle", "juice", "mug", "spoon", "dumbbell", "book", "phone", "controller", "tablet", "newspaper", "guitar", "mic", "watch", "popcorn"];

let paperTex: THREE.CanvasTexture | null = null;
function newspaperTexture() {
  if (paperTex) return paperTex;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 176;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4efe4"; g.fillRect(0, 0, 256, 176);
  g.fillStyle = "#1f2937"; g.font = "bold 26px Georgia, serif"; g.textAlign = "center";
  g.fillText("The Daily Cloud", 128, 32);
  g.fillRect(14, 42, 228, 2);
  g.fillStyle = "#9ca3af"; g.fillRect(14, 54, 108, 64);
  g.fillStyle = "#6b7280";
  for (let i = 0; i < 9; i++) g.fillRect(134, 56 + i * 12, 108 - (i % 3) * 14, 5);
  for (let i = 0; i < 4; i++) g.fillRect(14, 128 + i * 11, 228 - (i % 2) * 40, 5);
  paperTex = new THREE.CanvasTexture(c);
  paperTex.colorSpace = THREE.SRGBColorSpace;
  return paperTex;
}
let sketchTex: THREE.CanvasTexture | null = null;
function sketchTexture() {
  if (sketchTex) return sketchTex;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 176;
  const g = c.getContext("2d")!;
  g.fillStyle = "#111827"; g.fillRect(0, 0, 256, 176);
  g.fillStyle = "#f9fafb"; g.fillRect(10, 10, 236, 156);
  g.strokeStyle = "#6366f1"; g.lineWidth = 4; g.lineCap = "round";
  g.strokeRect(30, 30, 90, 56);
  g.beginPath(); g.arc(180, 60, 28, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "#f59e0b";
  g.beginPath(); g.moveTo(30, 130); g.bezierCurveTo(80, 100, 140, 160, 220, 120); g.stroke();
  g.strokeStyle = "#10b981"; g.beginPath(); g.moveTo(120, 58); g.lineTo(152, 60); g.stroke();
  sketchTex = new THREE.CanvasTexture(c);
  sketchTex.colorSpace = THREE.SRGBColorSpace;
  return sketchTex;
}

/** One forkful every BITE seconds: scoop (0-.35), lift (.35-.55), bite
 *  (.55-.72), back down (.72-1). Shared by the fork and Cloudi's chewing. */
const BITE = 2.6;
const MOUTH_AT = new THREE.Vector3((229 - 192) * (W / 384), (145 - 196) * (W / 384), 0.16);
const PLATE_AT = new THREE.Vector3(0.02, -0.86, 0.42);
const JUICE_AT = new THREE.Vector3(0.56, -0.8, 0.44);
function biteAt(t: number) {
  const u = (t / BITE) % 1;
  const n = Math.floor(t / BITE);
  const up = u < 0.35 ? 0 : u < 0.55 ? THREE.MathUtils.smoothstep(u, 0.35, 0.55) : u < 0.72 ? 1 : 1 - THREE.MathUtils.smoothstep(u, 0.72, 1);
  const sip = n % 4 === 3; // every fourth time: a sip of juice instead of a bite
  return { u, n, up, sip, biting: !sip && u >= 0.5 && u < 0.72, chewing: !sip && (u >= 0.72 || u < 0.2), sipping: sip && u >= 0.45 && u < 0.78, food: u < 0.62 };
}

function Props({ which }: { which: React.MutableRefObject<Prop[]> }) {
  const morsel = useRef<THREE.Mesh>(null);
  const level = useRef<THREE.Group>(null);
  const refs = useRef<Partial<Record<Prop, THREE.Group | null>>>({});
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  const pen = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    for (const k of PROPS) {
      const g = refs.current[k];
      if (!g) continue;
      g.visible = which.current.includes(k);
      if (!g.visible) continue;
      if (k === "plate") { g.position.y = PLATE_AT.y + Math.sin(t * 1.6) * 0.02; g.rotation.z = Math.sin(t * 1.1) * 0.03; }
      if (k === "bottle") { g.position.y = -0.74 + Math.sin(t * 1.3 + 1) * 0.025; g.rotation.z = Math.sin(t * 0.9) * 0.05; }
      if (k === "juice") {
        const b = biteAt(t);
        const up = b.sip ? b.up : 0;
        // the glass glides up so the straw meets Cloudi's mouth
        g.position.set(
          THREE.MathUtils.lerp(JUICE_AT.x, MOUTH_AT.x + 0.13, up),
          THREE.MathUtils.lerp(JUICE_AT.y + Math.sin(t * 1.5) * 0.02, MOUTH_AT.y - 0.33, up),
          THREE.MathUtils.lerp(JUICE_AT.z, MOUTH_AT.z + 0.05, up),
        );
        g.rotation.z = THREE.MathUtils.lerp(0, 0.18, up);
        if (level.current) level.current.scale.y = 0.95 - ((b.n % 16) / 16) * 0.5; // the juice goes down sip by sip
      }
      if (k === "fork") {
        const b = biteAt(t);
        const scoop = b.u < 0.35 && !b.sip ? Math.sin((b.u / 0.35) * Math.PI * 2) * 0.05 : 0;
        if (b.sip) b.up = 0; // the fork rests on the plate while Cloudi sips
        // the tine tip goes from the plate to just in front of the mouth
        g.position.set(
          THREE.MathUtils.lerp(PLATE_AT.x + 0.1 + scoop, MOUTH_AT.x + 0.07, b.up),
          THREE.MathUtils.lerp(PLATE_AT.y + 0.16, MOUTH_AT.y - 0.09, b.up) + Math.sin(b.up * Math.PI) * 0.06,
          THREE.MathUtils.lerp(PLATE_AT.z + 0.06, MOUTH_AT.z + 0.06, b.up),
        );
        // tines point down into the food, then turn up towards the mouth
        g.rotation.set(0, 0, THREE.MathUtils.lerp(-0.35, -2.5, b.up));
        if (morsel.current) morsel.current.visible = b.food && !(b.u < 0.12);
      }
      if (k === "mug") g.rotation.z = Math.max(0, Math.sin(t * 0.9)) * 0.5;
      if (k === "spoon") g.position.y = -0.38 + Math.abs(Math.sin(t * 2)) * 0.22;
      if (k === "dumbbell") g.position.y = -0.5 + Math.abs(Math.sin(t * 2.2)) * 0.55;
      if (k === "book") g.rotation.x = -0.5 + Math.sin(t * 0.5) * 0.04;
      if (k === "phone") g.rotation.z = Math.sin(t * 1.3) * 0.06;
      if (k === "controller") { g.rotation.z = Math.sin(t * 3.1) * 0.12; g.position.y = -0.5 + Math.abs(Math.sin(t * 7)) * 0.02; }
      if (k === "guitar") g.rotation.z = -0.55 + Math.sin(t * 4) * 0.04;
      if (k === "watch") g.position.y = -0.35 + Math.max(0, Math.sin(t * 0.8)) * 0.3;
      if (k === "newspaper") g.rotation.y = Math.sin(t * 0.4) * 0.08;
    }
    if (screen.current) screen.current.color.setHSL(0.6 + Math.sin(t * 0.7) * 0.08, 0.7, 0.62 + Math.sin(t * 3) * 0.05);
    if (pen.current) pen.current.position.set(0.12 + Math.sin(t * 2.3) * 0.18, 0.05 + Math.sin(t * 3.7) * 0.1, 0.06);
  });
  const set = (k: Prop) => (g: THREE.Group | null) => { refs.current[k] = g; };
  const mat = (c: string, rough = 0.5, metal = 0) => <meshStandardMaterial color={c} roughness={rough} metalness={metal} />;
  const k = W / 384;
  return (
    <group>
      <group ref={set("plate")} position={PLATE_AT.toArray()} rotation={[0.95, 0, 0]} scale={0.8}>
        {/* a floating plate of food: rice, greens, a tomato and a drumstick */}
        <mesh castShadow><cylinderGeometry args={[0.34, 0.26, 0.04, 32]} />{mat("#f8fafc", 0.25)}</mesh>
        <mesh position={[0, 0.022, 0]}><cylinderGeometry args={[0.25, 0.25, 0.005, 32]} />{mat("#e2e8f0", 0.3)}</mesh>
        <mesh position={[0, 0.03, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.3, 0.012, 8, 40]} /><meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[-0.08, 0.06, 0.02]} scale={[1, 0.55, 0.9]}><sphereGeometry args={[0.12, 16, 12]} />{mat("#fffdf5", 0.9)}</mesh>
        {[[0.1, 0.07, -0.06], [0.15, 0.07, 0.03], [0.07, 0.08, 0.06]].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.045, 10, 8]} />{mat("#22a447", 0.8)}</mesh>
        ))}
        <mesh position={[0.02, 0.07, -0.13]}><sphereGeometry args={[0.05, 12, 10]} />{mat("#ef4444", 0.35)}</mesh>
        <mesh position={[-0.12, 0.06, 0.14]} rotation={[0, 0.6, Math.PI / 2]} scale={[1, 1, 0.8]}><capsuleGeometry args={[0.04, 0.1, 6, 10]} />{mat("#b45309", 0.6)}</mesh>
      </group>
      <group ref={set("bottle")} position={[-0.5, -0.74, 0.46]} rotation={[0, 0, 0]}>
        {/* a water bottle: clear body, water inside, label and a blue sports cap */}
        <mesh><cylinderGeometry args={[0.075, 0.075, 0.34, 20]} /><meshStandardMaterial color="#e0f2fe" transparent opacity={0.4} roughness={0.1} depthWrite={false} /></mesh>
        <mesh position={[0, -0.03, 0]}><cylinderGeometry args={[0.066, 0.066, 0.26, 20]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.55} roughness={0.1} /></mesh>
        <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[0.077, 0.077, 0.09, 20, 1, true]} /><meshStandardMaterial color="#ffffff" roughness={0.6} /></mesh>
        <mesh position={[0, 0.01, 0.078]}><circleGeometry args={[0.025, 14]} /><meshBasicMaterial color="#0ea5e9" /></mesh>
        <mesh position={[0, 0.19, 0]}><cylinderGeometry args={[0.05, 0.065, 0.04, 18]} /><meshStandardMaterial color="#0284c7" roughness={0.4} /></mesh>
        <mesh position={[0, 0.235, 0]}><cylinderGeometry args={[0.022, 0.03, 0.05, 12]} /><meshStandardMaterial color="#0369a1" roughness={0.4} /></mesh>
      </group>
      <group ref={set("juice")} position={JUICE_AT.toArray()}>
        {/* a glass of orange juice with a striped straw and an orange slice */}
        <mesh><cylinderGeometry args={[0.085, 0.07, 0.22, 22, 1, true]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh position={[0, -0.108, 0]}><cylinderGeometry args={[0.07, 0.07, 0.01, 22]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.5} /></mesh>
        <group ref={level} position={[0, -0.1, 0]}>
          <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.079, 0.068, 0.19, 22]} /><meshStandardMaterial color="#fb923c" roughness={0.3} emissive="#f97316" emissiveIntensity={0.15} /></mesh>
        </group>
        <mesh position={[-0.03, 0.12, 0]} rotation={[0, 0, 0.25]}><cylinderGeometry args={[0.011, 0.011, 0.36, 8]} /><meshStandardMaterial map={tex.wallpaper("#f472b6", "stripe")} roughness={0.5} /></mesh>
        <group position={[0.07, 0.1, 0.02]} rotation={[0, 0.3, 0]}>
          <mesh><circleGeometry args={[0.055, 18, 0, Math.PI]} /><meshStandardMaterial color="#fdba74" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 0, 0.001]}><ringGeometry args={[0.046, 0.055, 18, 1, 0, Math.PI]} /><meshStandardMaterial color="#f97316" side={THREE.DoubleSide} /></mesh>
        </group>
      </group>
      <group ref={set("fork")}>
        <group scale={1.5}>
          <mesh position={[0, 0.17, 0]}><boxGeometry args={[0.026, 0.26, 0.014]} /><meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.35} /></mesh>
          <mesh position={[0, 0.3, 0]} scale={[1, 1.6, 0.6]}><sphereGeometry args={[0.022, 10, 8]} /><meshStandardMaterial color="#f472b6" roughness={0.4} /></mesh>
          <mesh position={[0, 0.025, 0]}><boxGeometry args={[0.072, 0.032, 0.014]} /><meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.35} /></mesh>
          {[-0.027, -0.009, 0.009, 0.027].map((x) => (
            <mesh key={x} position={[x, -0.03, 0]}><boxGeometry args={[0.009, 0.08, 0.012]} /><meshStandardMaterial color="#f1f5f9" roughness={0.25} metalness={0.35} /></mesh>
          ))}
          <mesh ref={morsel} position={[0, -0.06, 0.018]} scale={[1, 0.75, 0.8]}><sphereGeometry args={[0.04, 12, 10]} /><meshStandardMaterial color="#f59e0b" roughness={0.6} /></mesh>
        </group>
      </group>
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
      <group ref={set("book")} position={[0, -0.48, 0.32]} rotation={[-0.5, 0, 0]}>
        <mesh castShadow><boxGeometry args={[0.62, 0.42, 0.06]} />{mat("#3b82f6", 0.6)}</mesh>
        <mesh position={[0, 0, 0.032]}><boxGeometry args={[0.56, 0.38, 0.005]} />{mat("#fff8e6", 0.9)}</mesh>
      </group>
      <group ref={set("phone")} position={[-0.58, -0.42, 0.3]} rotation={[-0.35, 0.25, 0]}>
        <mesh castShadow><boxGeometry args={[0.22, 0.4, 0.03]} />{mat("#111827", 0.3, 0.4)}</mesh>
        <mesh position={[0, 0, 0.017]}><planeGeometry args={[0.19, 0.36]} /><meshBasicMaterial ref={screen} color="#60a5fa" toneMapped={false} /></mesh>
      </group>
      <group ref={set("controller")} position={[0, -0.5, 0.36]} rotation={[-0.6, 0, 0]}>
        <mesh castShadow scale={[1, 0.55, 0.45]}><capsuleGeometry args={[0.12, 0.32, 6, 14]} />{mat("#374151", 0.45)}</mesh>
        {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, -0.06, 0]} scale={[1, 1.1, 0.8]}><sphereGeometry args={[0.1, 14, 10]} />{mat("#374151", 0.45)}</mesh>)}
        {([["#ef4444", 0.22, 0.04], ["#22c55e", 0.17, 0.08], ["#3b82f6", 0.27, 0.08], ["#facc15", 0.22, 0.12]] as const).map(([c, x, y]) => (
          <mesh key={c} position={[x, y - 0.05, 0.055]}><sphereGeometry args={[0.022, 8, 6]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} /></mesh>
        ))}
        <mesh position={[-0.2, 0.03, 0.06]}><cylinderGeometry args={[0.035, 0.035, 0.03, 12]} />{mat("#111827", 0.6)}</mesh>
      </group>
      <group ref={set("tablet")} position={[0.12, -0.45, 0.33]} rotation={[-0.65, -0.1, 0]}>
        <mesh castShadow><boxGeometry args={[0.72, 0.5, 0.03]} />{mat("#1f2937", 0.3, 0.5)}</mesh>
        <mesh position={[0, 0, 0.017]}><planeGeometry args={[0.66, 0.44]} /><meshBasicMaterial map={sketchTexture()} toneMapped={false} /></mesh>
        <mesh ref={pen} rotation={[0.4, 0, 0.6]}><cylinderGeometry args={[0.012, 0.008, 0.32, 8]} />{mat("#f9fafb", 0.3)}</mesh>
      </group>
      <group ref={set("newspaper")} position={[0, -0.32, 0.38]} rotation={[-0.25, 0, 0]}>
        <mesh castShadow><planeGeometry args={[0.95, 0.65]} /><meshStandardMaterial map={newspaperTexture()} roughness={1} side={THREE.DoubleSide} /></mesh>
      </group>
      <group ref={set("guitar")} position={[0.15, -0.48, 0.36]} rotation={[0, 0, -0.55]}>
        <mesh castShadow scale={[1, 1, 0.35]}><sphereGeometry args={[0.24, 20, 14]} />{mat("#d97706", 0.35)}</mesh>
        <mesh position={[0, 0.25, 0]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.18, 20, 14]} />{mat("#d97706", 0.35)}</mesh>
        <mesh position={[0, 0.05, 0.085]}><circleGeometry args={[0.07, 18]} /><meshBasicMaterial color="#1c1009" /></mesh>
        <mesh position={[0, 0.65, 0.02]}><boxGeometry args={[0.07, 0.62, 0.04]} />{mat("#5b3a22", 0.5)}</mesh>
        <mesh position={[0, 0.98, 0.02]}><boxGeometry args={[0.11, 0.13, 0.04]} />{mat("#3f2617", 0.5)}</mesh>
      </group>
      <group ref={set("mic")}>
        <mesh position={[(120 - 192) * k, (145 - 212) * k, 0.06]} rotation={[0, 0, 1.25]}><cylinderGeometry args={[0.012, 0.012, 0.55, 8]} />{mat("#1f2937", 0.4, 0.6)}</mesh>
        <mesh position={[(198 - 192) * k, (145 - 226) * k, 0.07]}><sphereGeometry args={[0.04, 12, 10]} />{mat("#111827", 0.6)}</mesh>
      </group>
      <group ref={set("watch")} position={[0.8, -0.35, 0.22]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.07, 0.02, 8, 18]} />{mat("#111827", 0.4)}</mesh>
        <mesh position={[0, 0, 0.03]}><circleGeometry args={[0.05, 18]} /><meshBasicMaterial color="#34d399" toneMapped={false} /></mesh>
      </group>
      <group ref={set("popcorn")} position={[0.66, -0.5, 0.25]}>
        <mesh castShadow><cylinderGeometry args={[0.17, 0.12, 0.3, 16, 1, true]} /><meshStandardMaterial map={tex.wallpaper("#ef4444", "stripe")} side={THREE.DoubleSide} roughness={0.7} /></mesh>
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[Math.sin(i * 2.1) * 0.1, 0.16 + (i % 3) * 0.03, Math.cos(i * 2.1) * 0.1]}><sphereGeometry args={[0.045, 8, 6]} />{mat("#fff7d6", 0.9)}</mesh>)}
      </group>
    </group>
  );
}

// ------------------------------------------------------------- routines
type Motion = "sleep" | "stretch" | "sip" | "lift" | "ready" | "type" | "call" | "eat" | "sketch" | "nod" | "sway" | "game" | "read" | "strum" | "watch";
type Pose = {
  faces: [Face, number][]; // expressions cycled through while doing it (face, seconds)
  yaw: number; dx: number; dy: number; tilt: number;
  props: Prop[]; motion: Motion; bob: number; speed: number;
  notes?: boolean; lids?: number;
};
const P = (faces: [Face, number][], motion: Motion, o: Partial<Pose> = {}): Pose => ({ faces, motion, yaw: 0, dx: 0, dy: 0, tilt: 0, props: [], bob: 0.03, speed: 1, ...o });

/** How Cloudi looks and moves for each activity of the routine. yaw > 0 turns Cloudi to its left. */
const POSES: Record<Activity, Pose> = {
  sleep: P([["thanks", 1]], "sleep", { yaw: 0.35, dy: -0.18, tilt: -0.28, bob: 0.02, speed: 0.6 }),
  stretch: P([["morning", 2.6], ["hehe", 1.6], ["thanks", 1.3]], "stretch", { bob: 0.05, lids: 0.25 }),
  coffee: P([["morning", 3], ["love", 1.6]], "sip", { yaw: -0.3, tilt: 0.04, props: ["mug"], bob: 0.04 }),
  workout: P([["hmph", 2.4], ["hehe", 1.2]], "lift", { props: ["dumbbell"], bob: 0.06, speed: 2.2 }),
  ready: P([["morning", 2.5], ["hehe", 1.2], ["hmph", 1]], "ready", { props: ["watch"], bob: 0.04 }),
  type: P([["hmph", 4], ["morning", 2.2], ["hehe", 1]], "type", { yaw: 0.5, dx: 0.15, bob: 0.015, speed: 5 }),
  call: P([["morning", 2.5], ["hehe", 1.2], ["morning", 1.5]], "call", { yaw: -0.2, tilt: -0.05, props: ["mic"], speed: 2.4 }),
  lunch: P([["morning", 2.6], ["hehe", 1.6]], "eat", { dy: 0.02, props: ["phone", "plate", "fork", "bottle", "juice"], speed: 1.4 }),
  sketch: P([["hmph", 3], ["morning", 2], ["love", 1.2]], "sketch", { yaw: 0.3, props: ["tablet"], bob: 0.02 }),
  music: P([["love", 2.4], ["hehe", 2]], "nod", { yaw: -0.2, props: ["mug"], notes: true }),
  bench: P([["morning", 3], ["love", 1.8], ["thanks", 1.4]], "sway", { bob: 0.02, speed: 0.9 }),
  game: P([["hmph", 2.2], ["hehe", 1.2], ["sorry", 0.9]], "game", { yaw: -0.45, props: ["controller"], bob: 0.02 }),
  dinner: P([["morning", 2.6], ["hehe", 1.6]], "eat", { yaw: -0.35, dy: 0.02, props: ["plate", "fork", "juice", "bottle"], speed: 1.4 }),
  read: P([["morning", 4], ["love", 1]], "read", { yaw: 0.25, tilt: 0.06, props: ["book"], bob: 0.02, speed: 0.8, lids: 0.2 }),
  brunch: P([["morning", 3], ["hehe", 1.5]], "eat", { yaw: 0.15, dy: 0.02, props: ["plate", "fork", "juice"], speed: 1.2 }),
  guitar: P([["love", 2], ["hehe", 2]], "strum", { props: ["guitar"], notes: true }),
  nap: P([["thanks", 1]], "sleep", { yaw: 0.3, dy: -0.12, tilt: -0.35, bob: 0.02, speed: 0.6 }),
  movie: P([["morning", 2.5], ["sorry", 1], ["hehe", 1.5]], "watch", { yaw: -0.5, dy: -0.05, props: ["popcorn"] }),
  lofi: P([["love", 3], ["thanks", 2]], "nod", { yaw: 0.2, props: ["book"], notes: true, speed: 0.6, lids: 0.15 }),
};

type MoodPose = { faces: [Face, number][]; props?: Prop[]; lids: number; tear?: number; blush: number; talk?: number; dx?: number; yaw?: number };
const MOOD_POSES: Record<Mood, MoodPose> = {
  happy: { faces: [["hehe", 1.2], ["morning", 1.4], ["love", 1]], lids: 0, blush: 0.8 },
  stressed: { faces: [["hmph", 3], ["sorry", 2]], props: ["mug"], lids: 0.35, blush: 0 },
  sad: { faces: [["sorry", 1]], lids: 0.22, tear: 1, blush: 0 },
  angry: { faces: [["hmph", 1]], lids: 0.18, blush: 0.6 },
  quiet: { faces: [["sorry", 3.5], ["thanks", 1.5]], lids: 0.32, blush: 0, dx: -0.5, yaw: 0.85 },
  engaged: { faces: [["morning", 2.2], ["hehe", 1]], lids: 0, blush: 0.3, talk: 0.7 },
  mischievous: { faces: [["hmph", 2], ["morning", 2], ["hehe", 0.8]], lids: 0.12, blush: 0.4 },
};

const cycle = (faces: [Face, number][], t: number): Face => {
  const total = faces.reduce((a, f) => a + f[1], 0);
  let x = t % total;
  for (const [f, d] of faces) { if (x < d) return f; x -= d; }
  return faces[0][0];
};

// -------------------------------------------------------------- effects
type FxState = { emote: Face; mood: Mood | null; notes: boolean; tear: number; steam: boolean };

/** Warm glow behind Cloudi, like the art's halo; its colour follows the mood. */
function Aura({ state }: { state: React.MutableRefObject<FxState> }) {
  const m = useRef<THREE.SpriteMaterial>(null);
  const sp = useRef<THREE.Sprite>(null);
  const col = useMemo(() => new THREE.Color("#ffb347"), []);
  const target = useMemo(() => new THREE.Color(), []);
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    const s = state.current;
    const bright = s.emote === "morning" || s.mood === "happy";
    const dim = s.mood === "quiet" || s.mood === "sad" || s.mood === "stressed";
    target.set(s.mood === "sad" ? "#7aa7ff" : s.mood === "angry" ? "#ff5a4a" : s.mood === "quiet" ? "#8b7bd8" : s.mood === "stressed" ? "#c9b48a" : "#ffb347");
    col.lerp(target, 1 - Math.exp(-dt * 3));
    if (m.current) {
      m.current.color.copy(col);
      m.current.opacity = THREE.MathUtils.lerp(m.current.opacity, (bright ? 0.55 : dim ? 0.16 : 0.28) + Math.sin(t * (s.mood === "angry" ? 6 : 2)) * 0.05, 0.08);
    }
    if (sp.current) { const k = (bright ? 3.6 : 3.0) + Math.sin(t * 1.5) * 0.1; sp.current.scale.set(k, k * 0.8, 1); }
  });
  return (
    <sprite ref={sp} position={[0, 0, -0.15]} scale={[3, 2.4, 1]}>
      <spriteMaterial ref={m} map={tex.glow()} color="#ffb347" transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

let noteTex: THREE.CanvasTexture | null = null;
function noteTexture() {
  if (noteTex) return noteTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.font = "bold 52px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 4;
  g.fillText("♪", 32, 34);
  noteTex = new THREE.CanvasTexture(c);
  return noteTex;
}

/** Music notes drifting up while Cloudi listens to music or plays guitar. */
function Notes({ state }: { state: React.MutableRefObject<FxState> }) {
  const g = useRef<THREE.Group>(null);
  const amt = useRef(0);
  useFrame((st, dt) => {
    amt.current = THREE.MathUtils.damp(amt.current, state.current.notes ? 1 : 0, 3, dt);
    const grp = g.current;
    if (!grp) return;
    grp.visible = amt.current > 0.02;
    if (!grp.visible) return;
    grp.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.35 + i / 4) % 1;
      c.position.set((i % 2 ? 1 : -1) * (0.8 + Math.sin(t * 5 + i) * 0.15), 0.1 + t * 1.2, 0.2);
      const sc = 0.28 * Math.sin(t * Math.PI) * amt.current;
      c.scale.set(sc, sc, 1);
    });
  });
  return (
    <group ref={g}>
      {["#fde68a", "#c4b5fd", "#f9a8d4", "#93c5fd"].map((c) => (
        <sprite key={c}><spriteMaterial map={noteTexture()} color={c} transparent depthWrite={false} toneMapped={false} /></sprite>
      ))}
    </group>
  );
}

/** Tear drops that fall from Cloudi's eyes when it's sad. */
function Tears({ state }: { state: React.MutableRefObject<FxState> }) {
  const g = useRef<THREE.Group>(null);
  const k = W / 384;
  const eyes = useMemo(() => [[(150 - 192) * k, (145 - 196) * k], [(288 - 192) * k, (145 - 192) * k]], [k]);
  useFrame((st) => {
    const grp = g.current;
    if (!grp) return;
    grp.visible = state.current.tear > 0.4;
    if (!grp.visible) return;
    grp.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.7 + i * 0.37) % 1;
      const [ex, ey] = eyes[i % 2];
      c.position.set(ex + (i % 2 ? 0.02 : -0.02) * t, ey - t * 0.55, 0.06);
      const sc = t < 0.85 ? 1 : (1 - t) / 0.15;
      c.scale.set(0.035 * sc, 0.05 * sc, 0.035 * sc);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}><sphereGeometry args={[1, 12, 10]} /><meshPhysicalMaterial color="#bfe3ff" roughness={0.05} transmission={0.4} transparent opacity={0.85} emissive="#7cc4ff" emissiveIntensity={0.25} /></mesh>
      ))}
    </group>
  );
}

/** Little steam puffs over Cloudi's head when it's (cutely) angry. */
function Steam({ state }: { state: React.MutableRefObject<FxState> }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    const grp = g.current;
    if (!grp) return;
    grp.visible = state.current.steam;
    if (!grp.visible) return;
    grp.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * 0.9 + i / 4) % 1;
      const side = i % 2 ? 1 : -1;
      c.position.set(side * (0.62 + t * 0.25), 0.55 + t * 0.45, 0.1);
      const sc = 0.18 + t * 0.35;
      c.scale.set(sc, sc, 1);
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.7 * (1 - t);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map((i) => <sprite key={i}><spriteMaterial map={tex.glow()} color="#ffffff" transparent depthWrite={false} toneMapped={false} /></sprite>)}
    </group>
  );
}

// ------------------------------------------------------------- Cloudi
export default function CloudiSprite({ ctl, day, shadow: showShadow = true }: { ctl: React.MutableRefObject<CloudiControls>; day: number; shadow?: boolean }) {
  const texs = useLoader(THREE.TextureLoader, URLS);
  useMemo(() => texs.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }), [texs]);
  const blob = useMemo(blobTexture, []);

  const rig = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const frontMat = useMemo(() => makeLiveMaterial(1), []);
  const backMat = useMemo(() => makeLiveMaterial(0), []);
  useEffect(() => () => { frontMat.dispose(); backMat.dispose(); }, [frontMat, backMat]);
  const front = useRef<THREE.MeshBasicMaterial>(frontMat);
  const back = useRef<THREE.MeshBasicMaterial>(backMat);
  const shadow = useRef<THREE.Mesh>(null);
  const hat = useRef<THREE.Group>(null);
  const props = useRef<Prop[]>([]);
  const fx = useRef<FxState>({ emote: "hehe", mood: null, notes: false, tear: 0, steam: false });

  const st = useRef({
    face: "hehe" as Face, fade: 1,
    yaw: 0, x: 0, y: 0, tilt: 0,
    gesture: null as Gesture, gT: 0,
    idle: null as null | "look" | "hop" | "face", idleT: 0, idleFace: "love" as Face, nextIdle: 5,
    spin: 0,
    blinkIn: 2, blinkT: -1, pending: 0, lid: 0, lidR: 0, lean: 0, tear: 0, blush: 0,
    look: new THREE.Vector2(), saccade: new THREE.Vector2(), saccadeIn: 1,
  });

  const tint = useMemo(() => new THREE.Color(), []);
  const night = useMemo(() => new THREE.Color("#c9cdf5"), []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const t = state.clock.elapsedTime;
    const s = st.current;
    const c = ctl.current;
    const base = POSES[c.activity];
    const mood = c.mood ? MOOD_POSES[c.mood] : null;

    if (c.gesture !== s.gesture) { s.gesture = c.gesture; s.gT = 0; }
    s.gT += dt;
    const g = c.gesture;
    const facing = c.interacting || c.risen || !!g; // up and facing the visitor
    const moodOn = !!mood && (!g || g === "listen");

    // random idle moments while Cloudi is on its own
    if (!g && !c.interacting && !c.risen && !mood) {
      s.nextIdle -= dt;
      if (s.idle) {
        s.idleT += dt;
        if (s.idleT > 1.6) s.idle = null;
      } else if (s.nextIdle <= 0 && base.motion !== "sleep") {
        s.idle = (["look", "hop", "face"] as const)[Math.floor(Math.random() * 3)];
        s.idleT = 0;
        s.idleFace = (["love", "hehe", "hehe", "sorry"] as Face[])[Math.floor(Math.random() * 4)];
        s.nextIdle = 6 + Math.random() * 7;
      }
    } else s.idle = null;

    // ---- expression and pose
    let face: Face = cycle(base.faces, t);
    let yaw = base.yaw, x = base.dx, y = base.dy, tilt = base.tilt;
    let hop = 0, wave = 0, squash = 0, talk = 0, nod = 0, pulse = 0;
    let lids = base.lids ?? 0;
    let blush = face === "love" ? 0.6 : face === "hehe" ? 0.3 : 0;
    let tear = 0, steam = false;
    let showProps: Prop[] = base.props;
    let notes = !!base.notes;
    let motion: Motion | null = base.motion;

    if (facing) {
      yaw = 0; x = 0; y = c.interacting ? 0.05 : 0.04; tilt = 0; motion = null; showProps = []; notes = false;
      face = c.interacting ? ((t % 7) > 5.6 ? "love" : "morning") : "morning";
      lids = 0;
    }
    if (s.idle === "look") yaw += Math.sin(s.idleT * 4) * 0.35;
    if (s.idle === "hop") hop = Math.sin(Math.min(1, s.idleT / 0.6) * Math.PI) * 0.22;
    if (s.idle === "face" && base.motion !== "type") face = s.idleFace;

    if (moodOn && mood) {
      face = cycle(mood.faces, t);
      lids = mood.lids; blush = mood.blush; tear = mood.tear ?? 0;
      if (mood.props) showProps = mood.props;
      if (!facing) {
        if (mood.dx !== undefined) x = mood.dx;
        if (mood.yaw !== undefined) yaw = mood.yaw;
        if (c.mood !== "stressed") { showProps = mood.props ?? []; motion = c.mood === "quiet" ? null : motion; }
        notes = false;
      }
      const m = c.mood;
      if (m === "happy") { hop += Math.abs(Math.sin(t * 5)) * 0.1; wave = (t % 4) < 1.4 ? Math.sin(t * 10) * 0.09 : 0; tilt += Math.sin(t * 2.5) * 0.06; }
      if (m === "stressed") {
        squash -= Math.max(0, Math.sin(t * 0.8)) * 0.05; // slow sighs
        tilt += Math.sin(t * 0.6) * 0.05;
        if ((t % 6) < 1.2) lids = Math.max(lids, 0.55 + Math.sin(t * 14) * 0.25); // rubbing tired eyes
      }
      if (m === "sad") { tilt += Math.sin(t * 0.7) * 0.12; y -= 0.05; squash -= 0.02; }
      if (m === "angry") { pulse = 0.05 + Math.sin(t * 2.2) * 0.02; tilt += Math.sin(t * 28) * 0.02; steam = true; }
      if (m === "quiet") { y -= 0.04; tilt += Math.sin(t * 0.4) * 0.04; }
      if (m === "engaged") { yaw = 0; x = 0; wave = Math.sin(t * 3.2) * 0.05; hop += Math.abs(Math.sin(t * 2.6)) * 0.04; talk = Math.sin(t * 0.8) > -0.3 ? Math.abs(Math.sin(t * 10)) * 0.85 : 0; }
      if (m === "mischievous") { tilt += 0.1 + Math.sin(t * 1.5) * 0.05; }
    }

    if (g === "notice") { face = "sorry"; tilt = 0.06; hop = Math.sin(Math.min(1, s.gT / 0.4) * Math.PI) * 0.15; lids = 0; }
    if (g === "greet") { face = "morning"; y = 0.08; wave = Math.sin(s.gT * 9) * 0.09; hop = Math.max(0, Math.sin(s.gT * 4)) * 0.08; blush = 0.5; }
    if (g === "festive") { face = "love"; y = 0.1; hop = Math.sin(Math.min(1, s.gT / 1.2) * Math.PI) * 0.4; blush = 0.7; }
    if (g === "talk") { face = Math.floor(t * 3) % 3 === 0 ? "morning" : "hehe"; squash = Math.abs(Math.sin(t * 9)) * 0.03; talk = Math.abs(Math.sin(t * 11)) * 0.9; }
    if (g === "explain") { face = (s.gT % 5) < 3.8 ? "morning" : "hehe"; talk = Math.sin(s.gT * 0.9) > -0.5 ? Math.abs(Math.sin(t * 10)) * 0.85 : 0; nod = Math.max(0, Math.sin(s.gT * 2.4)) * 0.06; wave = Math.sin(s.gT * 2.1) * 0.04; }
    if (g === "listen" && !moodOn) { tilt = Math.sin(t * 0.8) * 0.05; nod = (t % 5) < 0.6 ? Math.sin((t % 5) / 0.6 * Math.PI) * 0.1 : 0; }
    if (g === "giggle") { face = "hehe"; hop = Math.abs(Math.sin(s.gT * 7)) * 0.1 * Math.max(0, 1 - s.gT / 1.4); blush = 0.8; }
    if (g === "welcome") { face = "morning"; y = 0.06; wave = Math.sin(s.gT * 9) * 0.08; hop = Math.sin(Math.min(1, s.gT / 0.45) * Math.PI) * 0.18; }
    if (g === "bye") { face = s.gT < 2.2 ? "morning" : "love"; wave = s.gT < 2.2 ? Math.sin(s.gT * 10) * 0.1 : 0; blush = 0.5; }

    // ---- routine motion
    let actY = Math.sin(t * base.speed * 2) * base.bob;
    let actTilt = 0, stretch = 0;
    if (motion && !g) {
      if (motion === "stretch") stretch = Math.max(0, Math.sin(t * 0.9)) * 0.12;
      if (motion === "sway") actTilt = Math.sin(t * 1.1) * 0.08;
      if (motion === "lift") squash += Math.abs(Math.sin(t * 2.2)) * 0.05;
      if (motion === "sleep") { actY = Math.sin(t * 1.2) * 0.02; stretch = Math.sin(t * 1.2) * 0.025; }
      if (motion === "nod") nod = Math.max(0, Math.sin(t * Math.PI * 2 * (base.speed < 1 ? 0.7 : 1.1))) * 0.1;
      if (motion === "call") { talk = Math.sin(t * 0.9) > -0.2 ? Math.abs(Math.sin(t * 10)) * 0.8 : 0; actTilt = Math.sin(t * 1.7) * 0.05; }
      if (motion === "game") { actTilt = Math.sin(t * 3.1) * 0.1; squash += Math.abs(Math.sin(t * 7)) * 0.012; }
      if (motion === "eat") {
        const b = biteAt(t);
        if (b.sipping) { talk = 0.25; face = "love"; blush = Math.max(blush, 0.5); } // slurp through the straw
        else if (b.sip) { talk = 0; face = "morning"; }
        else if (b.biting) { talk = 0.95; face = "morning"; } // mouth wide open for the bite
        else if (b.chewing) {
          talk = Math.abs(Math.sin(t * 9)) * 0.35; // munch munch
          nod = Math.abs(Math.sin(t * 9)) * 0.03;
          if (b.n % 3 === 2) { face = "love"; blush = Math.max(blush, 0.6); } // yum!
          else if (b.n % 3 === 1) face = "hehe";
        } else { talk = 0; face = "morning"; } // eyes on the plate while scooping
      }
      if (motion === "strum") { squash += Math.abs(Math.sin(t * 8)) * 0.02; actTilt = Math.sin(t * 2) * 0.06; }
      if (motion === "read" || motion === "sketch") nod = 0.12 + Math.sin(t * 0.5) * 0.03;
      if (motion === "ready") nod = Math.max(0, Math.sin(t * 0.8)) * 0.12;
      if (motion === "type") actTilt = Math.sin(t * 9) * 0.01;
    } else if (facing) actY = Math.sin(t * 2) * 0.03;
    if (face === "sorry" && motion === "watch") tilt += Math.sin(t * 1.3) * 0.05; // a sad scene in the movie

    // festive spin
    if (g === "festive") s.spin = Math.min(1, s.gT / 1.2);
    else s.spin = s.spin > 0 && s.spin < 1 ? Math.min(1, s.spin + dt) : 0;
    const spinY = g === "festive" ? THREE.MathUtils.smootherstep(s.spin, 0, 1) * Math.PI * 2 : 0;

    s.yaw = THREE.MathUtils.damp(s.yaw, yaw, 4, dt);
    s.x = THREE.MathUtils.damp(s.x, x, 2.5, dt);
    s.y = THREE.MathUtils.damp(s.y, y, 3, dt);
    s.tilt = THREE.MathUtils.damp(s.tilt, tilt + actTilt, 4, dt);
    s.tear = THREE.MathUtils.damp(s.tear, tear, 1.5, dt);
    s.blush = THREE.MathUtils.damp(s.blush, blush, 3, dt);

    // per-expression motion, like the animated stickers
    let emY = 0, emTilt = 0;
    const shown = s.face;
    if (shown === "hehe") { emY = Math.abs(Math.sin(t * 13)) * 0.035; emTilt = Math.sin(t * 6.5) * 0.045; squash += Math.abs(Math.sin(t * 13)) * 0.015; }
    if (shown === "love") { const b = (t * 1.25) % 1; pulse += (Math.exp(-Math.pow((b - 0.1) * 22, 2)) + 0.7 * Math.exp(-Math.pow((b - 0.28) * 22, 2))) * 0.05; emTilt = Math.sin(t * 1.4) * 0.05; }
    if (shown === "sorry") { emTilt = Math.sin(t * 1.3) * 0.06; emY = -0.02 + Math.sin(t * 2.6) * 0.01; squash -= 0.015; }
    if (shown === "hmph") { pulse += 0.02 + Math.sin(t * 1.6) * 0.01; }
    if (shown === "thanks" && motion !== "sleep") { nod += Math.max(0, Math.sin(t * 1.8)) * 0.16; emY = -Math.max(0, Math.sin(t * 1.8)) * 0.025; }
    if (shown === "morning" && !motion) { emTilt = Math.sin(t * 2.2) * 0.03; emY = Math.abs(Math.sin(t * 2.2)) * 0.02; }

    // expression cross-fade: the old face stays solid underneath while the new one fades in
    if (face !== s.face) {
      if (front.current.map) { back.current.map = front.current.map; applyFace(back.current, s.face); back.current.needsUpdate = true; }
      s.face = face; s.fade = 0;
      front.current.map = texs[FACES.indexOf(face)];
      applyFace(front.current, face);
    }
    s.fade = Math.min(1, s.fade + dt * 6);
    if (!front.current.map) { front.current.map = texs[FACES.indexOf(face)]; applyFace(front.current, face); }
    front.current.opacity = s.fade;
    front.current.needsUpdate = true;
    back.current.opacity = 1;
    back.current.visible = s.fade < 1 && !!back.current.map;

    // ---- blinking (with the odd double blink), eyes that follow the visitor
    const dur = 0.17;
    let blink = 0;
    if (s.blinkT < 0) {
      s.blinkIn -= dt;
      if (s.blinkIn <= 0) s.blinkT = 0;
    } else {
      s.blinkT += dt;
      blink = Math.sin(Math.min(1, s.blinkT / dur) * Math.PI);
      if (s.blinkT >= dur) {
        s.blinkT = -1;
        if (s.pending > 0) { s.pending--; s.blinkIn = 0.09; }
        else { s.blinkIn = (c.mood === "sad" || c.mood === "stressed" ? 1.6 : 2.2) + Math.random() * 3.5; s.pending = Math.random() < 0.2 ? 1 : 0; }
      }
    }
    const faceLid = face === "hmph" ? 0.16 : face === "sorry" ? 0.06 : 0;
    const drowsy = c.drowsy && !g && !c.interacting ? 0.42 + Math.sin(t * 0.7) * 0.08 : 0;
    s.lid = Math.max(blink, THREE.MathUtils.damp(s.lid, Math.max(faceLid, drowsy, lids), 3, dt));
    // a cheeky wink: mischievous mood, and now and then while greeting
    const winkOn = (moodOn && c.mood === "mischievous" && (t % 3.2) < 0.45) || (g === "greet" && s.gT > 1.2 && s.gT < 1.6);
    s.lidR = winkOn ? Math.min(1, s.lidR + dt * 12) : Math.max(s.lid, s.lidR - dt * 8);
    if (!Number.isNaN(FORCE_LID)) s.lid = s.lidR = FORCE_LID;

    const recent = performance.now() - c.lookAt < 4000;
    s.saccadeIn -= dt;
    if (s.saccadeIn <= 0) { s.saccade.set((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.7); s.saccadeIn = 0.8 + Math.random() * 2; }
    let tx = recent || facing ? c.look[0] : s.saccade.x, ty = recent || facing ? c.look[1] : s.saccade.y;
    if (!facing && !recent) {
      if (motion === "read" || motion === "sketch" || motion === "eat" || motion === "game") ty = 0.7;
      if (c.mood === "quiet" && moodOn) { tx = -0.9; ty = -0.2; } // gazing out of the window
    }
    if (facing && !recent) { tx = 0; ty = 0.1; } // direct eye contact
    s.look.x = THREE.MathUtils.damp(s.look.x, tx, recent ? 9 : 14, dt);
    s.look.y = THREE.MathUtils.damp(s.look.y, ty, recent ? 9 : 14, dt);
    for (const mat of [front.current, back.current]) {
      const u = mat.userData.u as LiveUniforms;
      u.uLids.value.set(s.lid, s.lidR);
      u.uLook.value.copy(s.look);
      u.uTime.value = t;
      u.uTalk.value = talk;
      u.uTear.value = s.tear;
      u.uBlush.value = s.blush;
    }
    s.lean = THREE.MathUtils.damp(s.lean, recent && facing ? s.look.x * 0.14 : 0, 4, dt);

    const f = fx.current;
    f.emote = shown; f.mood = moodOn ? c.mood : null; f.notes = notes; f.tear = s.tear; f.steam = steam;
    props.current = showProps;

    // night tint so Cloudi sits in the room light; moods tint it a little too
    tint.setRGB(1, 1, 1).lerp(night, (1 - day) * 0.35);
    if (moodOn && (c.mood === "sad" || c.mood === "quiet")) tint.multiplyScalar(0.9);
    front.current.color.copy(tint);
    back.current.color.copy(tint);

    if (rig.current) rig.current.position.set(s.x, s.y + actY + hop + emY, 0);
    if (turn.current) {
      // billboard towards the camera, then turn by the pose yaw
      turn.current.quaternion.copy(state.camera.quaternion);
      turn.current.rotateY(s.yaw + spinY + s.lean);
      turn.current.rotateZ(s.tilt + wave + emTilt);
      turn.current.rotateX(-nod);
    }
    if (body.current) {
      const breath = Math.sin(t * 2.2) * 0.012;
      body.current.scale.set(1 + squash + breath + pulse, 1 - squash - breath + stretch + pulse, 1);
    }
    if (shadow.current) {
      const h = s.y + actY + hop;
      const k = 1 - Math.min(0.5, Math.max(0, h) * 0.6);
      shadow.current.scale.set(1.5 * k, 0.55 * k, 1);
      shadow.current.position.set(s.x, -H / 2 - 0.02 - Math.max(0, s.y) * 0.1, 0.1);
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * k;
    }
    if (hat.current) hat.current.visible = c.festive;
  });

  return (
    <group>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1} visible={showShadow}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} opacity={0.6} />
      </mesh>
      <group ref={rig}>
        <Aura state={fx} />
        <Hearts state={fx} />
        <Notes state={fx} />
        <group ref={turn}>
          <group ref={body}>
            <mesh renderOrder={2}>
              <planeGeometry args={[W, H]} />
              <primitive object={backMat} attach="material" />
            </mesh>
            <mesh renderOrder={3} position={[0, 0, 0.002]}>
              <planeGeometry args={[W, H]} />
              <primitive object={frontMat} attach="material" />
            </mesh>
            <group ref={hat}><SantaHat /></group>
            <Tears state={fx} />
            <Steam state={fx} />
            <Props which={props} />
          </group>
        </group>
      </group>
    </group>
  );
}
