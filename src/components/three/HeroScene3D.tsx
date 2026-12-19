import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { BaubleRig } from "./Baubles3D";
import Cottage from "./Cottage3D";

/* Hero foreground in real 3D (one WebGL context for everything):
   - a fir tree built from ~900 alpha "branch cards" (procedural needle
     texture, snow-dusted tips), 150 twinkling lights, glossy ornaments and
     a glowing star, swaying in the wind
   - a snowman with a bumpy snow surface, coal face, carrot nose, top hat,
     twig arms and a knitted scarf whose tail flutters
   - wrapped presents with ribbons at the base, all on a soft snow mound
     with contact shadows
   - behind it, a lit-up village cottage with chimney smoke under the
     Star of Bethlehem (Cottage3D)
   The group is laid out over `zone` (an empty grid column in the hero), so
   it frames the copy and the voice demo instead of covering them. */

const rand = (() => { let s = 42; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

/* ---------- procedural textures ---------- */
function firTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 128);
  // stem from left (trunk side) to right tip
  g.strokeStyle = "#3b2a17"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 64); g.quadraticCurveTo(128, 58, 250, 66); g.stroke();
  const greens = ["#0b2a18", "#0f3a21", "#14492a", "#0a2414", "#1b5a33", "#24683b"];
  for (let i = 0; i < 900; i++) {
    const t = Math.pow(rand(), 0.8);
    const x = 6 + t * 240;
    const y = 64 - 6 * Math.sin(t * Math.PI) + (rand() - 0.5) * 4;
    const reach = (1 - t * 0.55) * (26 + rand() * 22);
    const side = rand() < 0.5 ? -1 : 1;
    const ang = side * (0.5 + rand() * 0.9) + 0.25;
    g.strokeStyle = greens[(rand() * greens.length) | 0];
    g.lineWidth = 1.2 + rand() * 1.4;
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * reach * 0.55 + 6, y + Math.sin(ang) * reach);
    g.stroke();
  }
  // snow dusting on the upper side
  for (let i = 0; i < 46; i++) {
    const t = 0.35 + rand() * 0.6;
    const x = 20 + t * 230, y = 44 + rand() * 16 - (1 - t) * 6;
    g.fillStyle = `rgba(235,242,255,${0.45 + rand() * 0.4})`;
    g.beginPath(); g.ellipse(x, y, 2 + rand() * 4, 1 + rand() * 2, 0, 0, 6.283); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function snowBump() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 90 + rand() * 120;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.arc(rand() * 256, rand() * 256, 0.6 + rand() * 2.4, 0, 6.283); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function knitTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#b3122e"; g.fillRect(0, 0, 128, 32);
  g.fillStyle = "#f3efe6";
  for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 10, 32);
  g.strokeStyle = "rgba(0,0,0,.18)";
  for (let x = 0; x < 128; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, 32); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function glowSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/* ---------- tree ---------- */
const TREE_H = 4.2;
const radiusAt = (h: number) => 1.36 * Math.pow(1 - h / TREE_H, 0.95) + 0.07;

function Tree() {
  const sway = useRef<THREE.Group>(null);
  const cards = useRef<THREE.InstancedMesh>(null);
  const balls = useRef<THREE.InstancedMesh>(null);
  const star = useRef<THREE.Group>(null);
  const lightMat = useRef<THREE.ShaderMaterial>(null);

  const fir = useMemo(firTexture, []);
  const glow = useMemo(glowSprite, []);
  const CARDS = 1500, BALLS = 34, LIGHTS = 150;

  const cardGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 0.5);
    g.translate(0.5, 0, 0); // pivot at the trunk
    return g;
  }, []);

  useEffect(() => {
    const m = cards.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < CARDS; i++) {
      const h = 0.45 + Math.pow(rand(), 0.85) * (TREE_H - 0.6);
      const tier = 0.86 + 0.14 * ((h * 2.6) % 1); // whorls: wider at the bottom of each tier
      const R = radiusAt(h) * tier * (0.72 + rand() * 0.34);
      const a = rand() * Math.PI * 2;
      o.position.set(0, h, 0);
      o.rotation.set(0, a, 0);
      o.rotateZ(-0.25 - rand() * 0.35); // droop
      o.rotateX((rand() - 0.5) * 1.6);  // roll for volume
      o.scale.set(R * 1.08, R * (0.7 + rand() * 0.4), 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      const shade = (0.55 + rand() * 0.4) * (0.75 + 0.25 * (R / 1.6)); // inner and upper cards darker
      m.setColorAt(i, col.setRGB(shade * 0.92, shade, shade * 0.9));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;

    const b = balls.current;
    if (b) {
      const pal = ["#c8102e", "#d9a441", "#e5e7eb", "#8b1d3a", "#2b6cb0", "#d9a441"];
      for (let i = 0; i < BALLS; i++) {
        const h = 0.6 + rand() * (TREE_H - 1.1);
        const a = rand() * Math.PI * 2;
        const R = radiusAt(h) * 0.86;
        o.position.set(Math.cos(a) * R, h - 0.08, Math.sin(a) * R);
        o.rotation.set(0, 0, 0);
        const s = 0.07 + rand() * 0.05;
        o.scale.set(s, s, s);
        o.updateMatrix();
        b.setMatrixAt(i, o.matrix);
        b.setColorAt(i, col.set(pal[i % pal.length]));
      }
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
    }
  }, [cardGeo]);

  const lightsGeo = useMemo(() => {
    const pos = new Float32Array(LIGHTS * 3), phase = new Float32Array(LIGHTS), hue = new Float32Array(LIGHTS * 3);
    const warm = [[1, 0.82, 0.45], [1, 0.35, 0.3], [0.45, 0.85, 1], [1, 0.9, 0.6], [0.55, 1, 0.55]];
    for (let i = 0; i < LIGHTS; i++) {
      const k = i / LIGHTS;
      const h = 0.5 + k * (TREE_H - 0.75);
      const a = k * Math.PI * 2 * 7.5 + rand() * 0.4;
      const R = radiusAt(h) * (0.92 + rand() * 0.1);
      pos.set([Math.cos(a) * R, h, Math.sin(a) * R], i * 3);
      phase[i] = rand() * 6.283;
      hue.set(warm[i % warm.length], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(hue, 3));
    return g;
  }, []);

  const starGeo = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.11 : 0.27, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2 });
    g.center();
    return g;
  }, []);

  useEffect(() => () => { fir.dispose(); glow.dispose(); cardGeo.dispose(); lightsGeo.dispose(); starGeo.dispose(); }, [fir, glow, cardGeo, lightsGeo, starGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (sway.current) {
      sway.current.rotation.z = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 1.9) * 0.004;
      sway.current.rotation.x = Math.sin(t * 0.55 + 1) * 0.008;
      sway.current.rotation.y = t * 0.05;
    }
    if (star.current) { star.current.rotation.y = t * 0.8; star.current.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04); }
    if (lightMat.current) lightMat.current.uniforms.uTime.value = t;
  });

  return (
    <group ref={sway}>
      {/* trunk */}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.07, 0.13, 0.9, 12]} />
        <meshStandardMaterial color="#4a2f1b" roughness={0.95} />
      </mesh>
      <instancedMesh ref={cards} args={[cardGeo, undefined, CARDS]}>
        <meshStandardMaterial map={fir} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.9} metalness={0} envMapIntensity={0.35} />
      </instancedMesh>
      {/* dense dark core so the tree never looks see-through */}
      <mesh position={[0, TREE_H * 0.47, 0]}>
        <coneGeometry args={[radiusAt(0.5) * 0.62, TREE_H * 0.88, 24, 1, true]} />
        <meshStandardMaterial color="#081d10" roughness={1} envMapIntensity={0.2} side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={balls} args={[undefined, undefined, BALLS]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshPhysicalMaterial metalness={0.85} roughness={0.15} clearcoat={1} envMapIntensity={1.5} />
      </instancedMesh>
      <points geometry={lightsGeo}>
        <shaderMaterial
          ref={lightMat}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{ uTime: { value: 0 }, uMap: { value: glow }, uScale: { value: 150 } }}
          vertexShader={`attribute float aPhase; attribute vec3 aColor; uniform float uTime; uniform float uScale; varying vec3 vC; varying float vA;
            void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
              float tw = 0.55 + 0.45*sin(uTime*2.6 + aPhase) * sin(uTime*1.3 + aPhase*1.7);
              vC = aColor; vA = tw; gl_PointSize = uScale * (0.5 + tw*0.6) / -mv.z; gl_Position = projectionMatrix*mv; }`}
          fragmentShader={`uniform sampler2D uMap; varying vec3 vC; varying float vA;
            void main(){ vec4 g = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(mix(vC, vec3(1.0), g.r*0.6) * g.a * (0.4+vA), g.a*vA); }`}
        />
      </points>
      <group ref={star} position={[0, TREE_H + 0.12, 0]}>
        <mesh geometry={starGeo}>
          <meshStandardMaterial color="#ffd36e" emissive="#ffb02e" emissiveIntensity={2.2} metalness={0.6} roughness={0.3} />
        </mesh>
        <sprite scale={[1.5, 1.5, 1]}>
          <spriteMaterial map={glow} color="#ffd36e" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
      <pointLight position={[0, 2, 0.8]} color="#ffcf7a" intensity={6} distance={6} decay={1.6} />
    </group>
  );
}

/* ---------- snowman ---------- */
function Snowman() {
  const head = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const bump = useMemo(snowBump, []);
  const knit = useMemo(knitTexture, []);
  useEffect(() => () => { bump.dispose(); knit.dispose(); }, [bump, knit]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (head.current) { head.current.rotation.z = Math.sin(t * 0.9) * 0.06; head.current.rotation.y = Math.sin(t * 0.45) * 0.25; }
    if (arm.current) arm.current.rotation.z = -0.95 + Math.sin(t * 2.4) * 0.28;
    if (tail.current) { tail.current.rotation.x = Math.sin(t * 3.1) * 0.12; tail.current.rotation.z = -0.15 + Math.sin(t * 2.3) * 0.08; }
  });

  const snow = <meshStandardMaterial color="#f4f7ff" roughness={0.92} bumpMap={bump} bumpScale={0.6} />;
  const coal = <meshStandardMaterial color="#141414" roughness={0.6} />;
  const twig = <meshStandardMaterial color="#5a3a22" roughness={0.9} />;

  return (
    <group>
      <mesh position={[0, 0.42, 0]} scale={[1, 0.9, 1]}>{snow}<sphereGeometry args={[0.5, 48, 32]} /></mesh>
      <mesh position={[0, 1.03, 0]}>{snow}<sphereGeometry args={[0.36, 48, 32]} /></mesh>
      {[1.17, 1.03, 0.89].map((y) => (
        <mesh key={y} position={[0, y, 0.345 - (1.03 - y) * (1.03 - y) * 0.8]}>{coal}<sphereGeometry args={[0.032, 12, 12]} /></mesh>
      ))}
      {/* arms */}
      <group position={[-0.32, 1.08, 0]} rotation={[0, 0, 2.3]}>
        <mesh position={[0, 0.32, 0]}>{twig}<cylinderGeometry args={[0.014, 0.022, 0.64, 6]} /></mesh>
        <mesh position={[0.05, 0.55, 0]} rotation={[0, 0, -0.6]}>{twig}<cylinderGeometry args={[0.008, 0.012, 0.18, 5]} /></mesh>
      </group>
      <group ref={arm} position={[0.32, 1.08, 0]}>
        <mesh position={[0, 0.32, 0]}>{twig}<cylinderGeometry args={[0.014, 0.022, 0.64, 6]} /></mesh>
        <mesh position={[-0.05, 0.55, 0]} rotation={[0, 0, 0.6]}>{twig}<cylinderGeometry args={[0.008, 0.012, 0.18, 5]} /></mesh>
      </group>
      {/* scarf */}
      <mesh position={[0, 1.33, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.07, 14, 36]} />
        <meshStandardMaterial map={knit} roughness={0.95} />
      </mesh>
      <group ref={tail} position={[0.16, 1.3, 0.18]}>
        <mesh position={[0, -0.18, 0]} rotation={[0.2, 0, 0.1]}>
          <boxGeometry args={[0.12, 0.38, 0.035]} />
          <meshStandardMaterial map={knit} roughness={0.95} />
        </mesh>
      </group>
      {/* head */}
      <group ref={head} position={[0, 1.6, 0]}>
        <mesh>{snow}<sphereGeometry args={[0.27, 48, 32]} /></mesh>
        <mesh position={[-0.09, 0.06, 0.24]}>{coal}<sphereGeometry args={[0.03, 12, 12]} /></mesh>
        <mesh position={[0.09, 0.06, 0.24]}>{coal}<sphereGeometry args={[0.03, 12, 12]} /></mesh>
        {[-2, -1, 0, 1, 2].map((k) => (
          <mesh key={k} position={[k * 0.045, -0.1 + Math.abs(k) * 0.018, 0.245 - Math.abs(k) * 0.01]}>{coal}<sphereGeometry args={[0.016, 8, 8]} /></mesh>
        ))}
        <mesh position={[0, -0.01, 0.33]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.04, 0.22, 16]} />
          <meshStandardMaterial color="#ef7d1a" roughness={0.6} />
        </mesh>
        {/* top hat */}
        <group position={[0, 0.22, 0]} rotation={[0, 0, -0.12]}>
          <mesh><cylinderGeometry args={[0.3, 0.3, 0.025, 32]} /><meshStandardMaterial color="#151018" roughness={0.5} /></mesh>
          <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.18, 0.19, 0.33, 32]} /><meshStandardMaterial color="#151018" roughness={0.45} /></mesh>
          <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.192, 0.192, 0.06, 32]} /><meshStandardMaterial color="#b3122e" roughness={0.5} /></mesh>
          <mesh position={[0.12, 0.06, 0.13]}><sphereGeometry args={[0.035, 10, 10]} /><meshStandardMaterial color="#1f6f3a" roughness={0.6} /></mesh>
        </group>
      </group>
    </group>
  );
}

/* ---------- gifts ---------- */
function Gift({ size, paper, ribbon, position, rot = 0 }: { size: [number, number, number]; paper: string; ribbon: string; position: [number, number, number]; rot?: number }) {
  const [w, h, d] = size;
  const rib = <meshPhysicalMaterial color={ribbon} metalness={0.6} roughness={0.3} clearcoat={0.8} />;
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <RoundedBox args={size} radius={0.03} smoothness={3} position={[0, h / 2, 0]}>
        <meshPhysicalMaterial color={paper} roughness={0.45} clearcoat={0.6} clearcoatRoughness={0.3} sheen={0.4} />
      </RoundedBox>
      <mesh position={[0, h / 2, 0]}><boxGeometry args={[w * 0.16, h + 0.01, d + 0.012]} />{rib}</mesh>
      <mesh position={[0, h / 2, 0]}><boxGeometry args={[w + 0.012, h + 0.01, d * 0.16]} />{rib}</mesh>
      <group position={[0, h + 0.04, 0]}>
        <mesh rotation={[0, 0.5, 0.5]} position={[-0.06, 0, 0]}><torusGeometry args={[0.07, 0.022, 10, 24]} />{rib}</mesh>
        <mesh rotation={[0, -0.5, -0.5]} position={[0.06, 0, 0]}><torusGeometry args={[0.07, 0.022, 10, 24]} />{rib}</mesh>
      </group>
    </group>
  );
}

/* ---------- layout over the hero's empty column ---------- */
type Box = { W: number; H: number; cx: number; base: number; zoneW: number };

function Scene({ box, wind }: { box: Box; wind: React.MutableRefObject<number> }) {
  const { viewport, size } = useThree();
  const root = useRef<THREE.Group>(null);
  const k = viewport.width / size.width; // world units per CSS px at z = 0
  const x = (box.cx - box.W / 2) * k;
  const y = (box.H / 2 - box.base) * k;
  // tree height in CSS px: sized to the column so it reads as a light accent, not a wall
  const treeScale = Math.min(box.H * 0.47, box.zoneW * 1.55, 450) * k / (TREE_H + 0.4);

  useFrame((state) => {
    if (!root.current) return;
    root.current.rotation.y += (state.pointer.x * 0.18 - 0.25 - root.current.rotation.y) * 0.04;
  });

  return (
    <group position={[x, y, 0]}>
      <group ref={root} rotation={[0.06, -0.25, 0]} scale={treeScale}>
        {/* the village cottage sits behind and to the right of the tree */}
        <group position={[0.78, 0, -2.5]} rotation={[0, -0.32, 0]} scale={1.02}><Cottage wind={wind} /></group>
        <group position={[-0.25, 0, 0.1]}><Tree /></group>
        <group position={[-1.3, 0, 1.2]} scale={0.62} rotation={[0, 0.5, 0]}><Snowman /></group>
        <Gift size={[0.5, 0.38, 0.5]} paper="#c8102e" ribbon="#f2c14e" position={[0.4, 0, 0.75]} rot={0.4} />
        <Gift size={[0.36, 0.3, 0.36]} paper="#1f6f3a" ribbon="#f4f0e6" position={[-0.75, 0, 0.95]} rot={-0.3} />
        <Gift size={[0.62, 0.26, 0.42]} paper="#6d28d9" ribbon="#f2c14e" position={[-0.2, 0, 1.2]} rot={0.15} />
        <Gift size={[0.3, 0.42, 0.3]} paper="#f2c14e" ribbon="#c8102e" position={[0.85, 0, 0.35]} rot={0.7} />
        <Gift size={[0.28, 0.22, 0.28]} paper="#e5e7eb" ribbon="#c8102e" position={[-1.05, 0, 1.35]} rot={0.9} />
        {/* snow mound */}
        <mesh position={[-0.35, -0.02, 0.45]} scale={[2.0, 0.12, 1.3]}>
          <sphereGeometry args={[1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e9eefc" roughness={0.95} />
        </mesh>
        <ContactShadows position={[-0.3, 0.11, 0.45]} scale={[5, 3.4]} opacity={0.55} blur={2.4} far={2} frames={1} resolution={512} color="#0b0830" />
      </group>
    </group>
  );
}

export default function HeroScene3D({
  onFail,
  allowSoftware,
  zone,
}: {
  onFail: () => void;
  allowSoftware: boolean;
  zone: React.RefObject<HTMLElement>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const wind = useRef(0);
  const [visible, setVisible] = useState(true);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => {
      const z = zone.current, h = el.getBoundingClientRect();
      if (!z) return;
      const r = z.getBoundingClientRect();
      const ticker = (el.closest(".xm-hero")?.querySelector(".xm-ticker") as HTMLElement | null)?.offsetHeight ?? 60;
      setBox({ W: h.width, H: h.height, cx: r.left - h.left + r.width * 0.34, base: h.height - ticker - 26, zoneW: r.width });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (zone.current) ro.observe(zone.current);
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
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    };
  }, [zone]);

  return (
    <div ref={host} className="xm-scene3d">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 12], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: "default", failIfMajorPerformanceCaveat: !allowSoftware }}
        frameloop={visible ? "always" : "never"}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onFail(); }, { once: true });
        }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <hemisphereLight args={["#b9c6ff", "#2a1d4a", 0.9]} />
        <directionalLight position={[-5, 6, 6]} intensity={1.6} color="#dfe6ff" />
        <pointLight position={[6, 1, 5]} intensity={28} color="#ffb76b" />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2.6} color="#fff1d6" position={[0, 5, -6]} scale={[12, 3, 1]} />
          <Lightformer form="rect" intensity={2.2} color="#ffb347" position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={1.8} color="#8b5cf6" position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="ring" intensity={3} color="#ffffff" position={[2, 3, 6]} scale={2} />
        </Environment>
        <BaubleRig wind={wind} />
        {box && <Scene box={box} wind={wind} />}
      </Canvas>
    </div>
  );
}
