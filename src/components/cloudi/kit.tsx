import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/* Building blocks for Cloudi's little dioramas: procedural canvas textures,
   lathe-turned objects, foliage cards, glow sprites and small effects. */

export type V3 = [number, number, number];

const rng = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// ------------------------------------------------------------ textures
const cache = new Map<string, THREE.Texture>();
function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat?: [number, number], srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  draw(g, rng(key.length * 977 + w));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  cache.set(key, t);
  return t;
}

export const tex = {
  planks: (base = "#b98257") => canvasTex("planks" + base, 512, 512, (g, r) => {
    const col = new THREE.Color(base);
    for (let i = 0; i < 8; i++) {
      const c2 = col.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08);
      g.fillStyle = `#${c2.getHexString()}`;
      g.fillRect(0, i * 64, 512, 64);
      g.strokeStyle = "rgba(60,30,10,.18)";
      for (let k = 0; k < 14; k++) {
        g.lineWidth = 0.6 + r() * 1.2;
        g.beginPath();
        const y = i * 64 + 4 + r() * 56;
        g.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + k) * 2.5);
        g.stroke();
      }
      g.fillStyle = "rgba(40,20,5,.45)";
      g.fillRect(0, i * 64, 512, 2);
      const joint = (i * 173) % 512;
      g.fillRect(joint, i * 64, 2, 64);
    }
  }, [1.6, 1.6]),
  wood: (base = "#a86d43") => canvasTex("wood" + base, 256, 256, (g, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(50,25,8,.22)";
    for (let k = 0; k < 40; k++) {
      g.lineWidth = 0.5 + r() * 1.5;
      g.beginPath();
      const y = r() * 256;
      g.moveTo(0, y);
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + k * 1.7) * 4);
      g.stroke();
    }
  }, [1, 1]),
  fabric: (base: string) => canvasTex("fabric" + base, 128, 128, (g, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
      const v = (r() - 0.5) * 26;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
      g.fillRect(x, y, 2, 2);
    }
  }, [3, 3]),
  knit: (a: string, b: string) => canvasTex("knit" + a + b, 128, 64, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 128, 64);
    g.fillStyle = b;
    for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 128, 5);
    g.strokeStyle = "rgba(0,0,0,.16)";
    for (let x = 0; x < 128; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, 64); g.stroke(); }
  }, [3, 3]),
  wallpaper: (base: string, motif: "stripe" | "dot" | "diamond" | "plain") => canvasTex("wall" + base + motif, 256, 256, (g, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "rgba(255,255,255,.16)";
    if (motif === "stripe") for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 12, 256);
    if (motif === "dot") for (let y = 16; y < 256; y += 32) for (let x = 16 + (y % 64 ? 16 : 0); x < 256; x += 32) { g.beginPath(); g.arc(x, y, 3, 0, 6.3); g.fill(); }
    if (motif === "diamond") for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x + 16, y + 4); g.lineTo(x + 28, y + 16); g.lineTo(x + 16, y + 28); g.lineTo(x + 4, y + 16); g.fill(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.04})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
  }, [2, 1.2]),
  tiles: (a: string, b: string) => canvasTex("tiles" + a + b, 256, 256, (g) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
  }, [2, 2]),
  bricks: () => canvasTex("bricks", 256, 256, (g, r) => {
    g.fillStyle = "#e8d9c8"; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) {
      const c = new THREE.Color("#b5543a").offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.12);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(x * 64 + (y % 2 ? 32 : 0) + 2, y * 16 + 2, 60, 12);
    }
  }, [1, 1]),
  rug: (a: string, b: string, c: string) => canvasTex("rug" + a + b + c, 256, 256, (g, r) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = b; g.lineWidth = 14; g.strokeRect(18, 18, 220, 220);
    g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(40, 40, 176, 176);
    g.fillStyle = c;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(128, 128, 20 + i * 18, 0, 6.3); g.lineWidth = 3; g.strokeStyle = i % 2 ? b : c; g.stroke(); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.06})`; g.fillRect(r() * 256, r() * 256, 1, 1); }
  }),
  leaf: (hue: string) => canvasTex("leaf" + hue, 128, 128, (g, r) => {
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Color(hue).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.18);
      g.fillStyle = `#${c.getHexString()}`;
      const x = 24 + r() * 80, y = 24 + r() * 80, a = r() * 6.3;
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.ellipse(0, 0, 22, 9, 0, 0, 6.3); g.fill();
      g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-20, 0); g.lineTo(20, 0); g.stroke();
      g.restore();
    }
  }),
  glow: () => canvasTex("glow", 64, 64, (g) => {
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(255,255,255,1)");
    rg.addColorStop(0.3, "rgba(255,255,255,.45)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  }),
  beam: () => canvasTex("beam", 64, 256, (g) => {
    const lg = g.createLinearGradient(0, 0, 0, 256);
    lg.addColorStop(0, "rgba(255,240,200,.55)");
    lg.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = lg; g.fillRect(0, 0, 64, 256);
    const hg = g.createLinearGradient(0, 0, 64, 0);
    hg.addColorStop(0, "rgba(0,0,0,1)"); hg.addColorStop(0.5, "rgba(0,0,0,0)"); hg.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = hg; g.fillRect(0, 0, 64, 256);
  }),
  label: (text: string, bg: string, fg: string, w = 256, h = 128, font = "bold 40px system-ui, sans-serif") => canvasTex("label" + text + bg, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    text.split("\n").forEach((line, i, all) => g.fillText(line, w / 2, h / 2 + (i - (all.length - 1) / 2) * 44));
  }),
  screen: () => canvasTex("screen", 256, 160, (g, r) => {
    const bg = g.createLinearGradient(0, 0, 0, 160); bg.addColorStop(0, "#111a3a"); bg.addColorStop(1, "#0b1026");
    g.fillStyle = bg; g.fillRect(0, 0, 256, 160);
    g.fillStyle = "#1e293b"; g.fillRect(0, 0, 256, 14);
    ["#f87171", "#fbbf24", "#34d399"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(9 + i * 10, 7, 3, 0, 6.3); g.fill(); });
    const cols = ["#f472b6", "#60a5fa", "#fbbf24", "#34d399", "#c084fc", "#94a3b8"];
    for (let i = 0; i < 11; i++) { g.fillStyle = cols[(i * 7) % 6]; g.fillRect(12 + (i % 4) * 10, 22 + i * 12, 30 + r() * 110, 5); }
    g.fillStyle = "#ffb01f"; g.beginPath(); g.arc(214, 52, 22, 0, 6.3); g.fill();
    g.fillStyle = "#0b1026"; g.font = "bold 20px system-ui"; g.textAlign = "center"; g.fillText("☁", 214, 59);
  }),
};

// ------------------------------------------------------------ primitives
type MatOpts = { color?: string; map?: THREE.Texture; rough?: number; metal?: number; emissive?: string; ei?: number; opacity?: number; clearcoat?: number; transmission?: number };
export function Mat({ color = "#ffffff", map, rough = 0.7, metal = 0, emissive, ei = 1, opacity, clearcoat, transmission }: MatOpts) {
  if (clearcoat !== undefined || transmission !== undefined)
    return (
      <meshPhysicalMaterial color={color} map={map} roughness={rough} metalness={metal} clearcoat={clearcoat ?? 0} transmission={transmission ?? 0} thickness={0.2}
        transparent={opacity !== undefined} opacity={opacity ?? 1} emissive={emissive ?? "#000"} emissiveIntensity={emissive ? ei : 0} />
    );
  return (
    <meshStandardMaterial color={color} map={map} roughness={rough} metalness={metal} transparent={opacity !== undefined} opacity={opacity ?? 1}
      emissive={emissive ?? "#000"} emissiveIntensity={emissive ? ei : 0} />
  );
}

/** Soft rounded box with shadows. */
export function RBox({ p, s, r = 0.04, rot, children, cast = true }: { p: V3; s: V3; r?: number; rot?: V3; children: React.ReactNode; cast?: boolean }) {
  return (
    <RoundedBox args={s} radius={Math.min(r, Math.min(...s) / 2.05)} smoothness={3} position={p} rotation={rot} castShadow={cast} receiveShadow>
      {children}
    </RoundedBox>
  );
}

/** Turned object (mugs, vases, lamps, plates, bottles) from a 2D profile. */
export function Lathe({ pts, p, rot, scale, seg = 32, children, cast = true }: { pts: [number, number][]; p?: V3; rot?: V3; scale?: number | V3; seg?: number; children: React.ReactNode; cast?: boolean }) {
  const geo = useMemo(() => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), [pts, seg]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} position={p} rotation={rot} scale={scale} castShadow={cast} receiveShadow>{children}</mesh>;
}

export function Glow({ p, size = 1, color = "#ffd59a", opacity = 0.8 }: { p: V3; size?: number; color?: string; opacity?: number }) {
  return (
    <sprite position={p} scale={[size, size, 1]}>
      <spriteMaterial map={tex.glow()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** Leafy clump made from instanced leaf cards on a sphere shell. */
export function Foliage({ p, radius = 0.4, count = 70, color = "#3f9c4f", squash = 1, seed = 3 }: { p: V3; radius?: number; count?: number; color?: string; squash?: number; seed?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const sway = useRef<THREE.Group>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(seed * 131 + count);
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - u * u);
      const rr = radius * (0.55 + r() * 0.5);
      o.position.set(Math.cos(a) * k * rr, u * rr * squash, Math.sin(a) * k * rr);
      o.lookAt(o.position.clone().multiplyScalar(2));
      o.rotateZ(r() * 6.3);
      const s = radius * (0.5 + r() * 0.35);
      o.scale.set(s, s, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.setScalar(0.7 + r() * 0.45 * (0.6 + 0.4 * (u + 1) / 2)));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count, radius, squash, seed]);
  useFrame((st) => {
    if (sway.current) sway.current.rotation.z = Math.sin(st.clock.elapsedTime * 1.1 + seed) * 0.03;
  });
  return (
    <group ref={sway} position={p}>
      <mesh scale={[radius * 0.62, radius * 0.62 * squash, radius * 0.62]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color={new THREE.Color(color).multiplyScalar(0.45)} roughness={1} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial map={tex.leaf(color)} alphaTest={0.4} side={THREE.DoubleSide} roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

/** Potted plant. */
export function Plant({ p, s = 1, pot = "#c8693d", leaf = "#3f9c4f", seed = 1 }: { p: V3; s?: number; pot?: string; leaf?: string; seed?: number }) {
  return (
    <group position={p} scale={s}>
      <Lathe pts={[[0, 0], [0.16, 0], [0.2, 0.05], [0.22, 0.32], [0.25, 0.34], [0.25, 0.38], [0.2, 0.38], [0.2, 0.33], [0, 0.33]]}>
        <Mat color={pot} rough={0.6} />
      </Lathe>
      <mesh position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.2, 20]} /><Mat color="#4a2f1b" rough={1} /></mesh>
      <Foliage p={[0, 0.66, 0]} radius={0.3} squash={1.15} count={46} color={leaf} seed={seed} />
    </group>
  );
}

/** Steam / smoke puffs rising from a point. */
export function Steam({ p, color = "#ffffff", rate = 0.5, rise = 0.55, size = 0.22, n = 4 }: { p: V3; color?: string; rate?: number; rise?: number; size?: number; n?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame((st) => {
    g.current?.children.forEach((c, i) => {
      const t = (st.clock.elapsedTime * rate + i / n) % 1;
      c.position.set(Math.sin(t * 7 + i) * 0.05, t * rise, 0);
      c.scale.setScalar(size * (0.4 + t));
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.45;
    });
  });
  return (
    <group ref={g} position={p}>
      {Array.from({ length: n }, (_, i) => (
        <sprite key={i}><spriteMaterial map={tex.glow()} color={color} transparent depthWrite={false} opacity={0} /></sprite>
      ))}
    </group>
  );
}

/** Drifting particles: dust in the light, snow, fireflies or embers. */
export function Particles({ box, count = 60, color = "#fff6dd", size = 0.05, velocity = [0, -0.03, 0], wobble = 0.05, additive = true, opacity = 0.7, twinkle = false }:
  { box: [number, number, number, number, number, number]; count?: number; color?: string; size?: number; velocity?: V3; wobble?: number; additive?: boolean; opacity?: number; twinkle?: boolean }) {
  const [x0, x1, y0, y1, z0, z1] = box;
  const geo = useMemo(() => {
    const r = rng(count * 31 + Math.round(x0 * 100));
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) a.set([x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0)], i * 3);
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count, x0, x1, y0, y1, z0, z1]);
  const mat = useRef<THREE.PointsMaterial>(null);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((st, dt) => {
    const a = geo.attributes.position.array as Float32Array;
    const t = st.clock.elapsedTime;
    const d = Math.min(dt, 0.1);
    for (let i = 0; i < count; i++) {
      let x = a[i * 3] + (velocity[0] + Math.sin(t * 0.7 + i) * wobble) * d;
      let y = a[i * 3 + 1] + (velocity[1] + Math.cos(t * 0.5 + i * 1.3) * wobble * 0.6) * d;
      const z = a[i * 3 + 2] + velocity[2] * d;
      if (y < y0) y = y1; if (y > y1) y = y0;
      if (x < x0) x = x1; if (x > x1) x = x0;
      a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
    if (twinkle && mat.current) mat.current.opacity = opacity * (0.6 + Math.sin(t * 3) * 0.4);
  });
  return (
    <points geometry={geo}>
      <pointsMaterial ref={mat} map={tex.glow()} color={color} size={size} sizeAttenuation transparent opacity={opacity} depthWrite={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending} toneMapped={false} />
    </points>
  );
}

/** Twinkling fairy-light string between two points with a gentle sag. */
export function FairyLights({ from, to, n = 18, sag = 0.18 }: { from: V3; to: V3; n?: number; sag?: number }) {
  const pts = useMemo(() => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return new THREE.Vector3(
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag,
      from[2] + (to[2] - from[2]) * t,
    );
  }), [from, to, n, sag]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts), [pts]);
  const bulbs = useRef<THREE.Group>(null);
  const cols = ["#ff4d6d", "#ffd166", "#06d6a0", "#4cc9f0", "#c77dff"];
  useFrame((st) => {
    bulbs.current?.children.forEach((c, i) => {
      const k = 0.55 + 0.45 * Math.sin(st.clock.elapsedTime * 2.4 + i * 1.9) * Math.sin(st.clock.elapsedTime * 1.1 + i);
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.35 + k * 0.65;
    });
  });
  return (
    <group>
      <mesh><tubeGeometry args={[curve, 48, 0.008, 4, false]} /><Mat color="#1f2937" /></mesh>
      {pts.map((q, i) => (
        <mesh key={i} position={[q.x, q.y - 0.03, q.z]}><sphereGeometry args={[0.022, 8, 6]} /><meshBasicMaterial color={cols[i % 5]} toneMapped={false} /></mesh>
      ))}
      <group ref={bulbs}>
        {pts.map((q, i) => (
          <sprite key={i} position={[q.x, q.y - 0.03, q.z + 0.01]} scale={[0.16, 0.16, 1]}>
            <spriteMaterial map={tex.glow()} color={cols[i % 5]} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        ))}
      </group>
    </group>
  );
}

/** Little wrapped present. */
export function Present({ p, s, paper, ribbon, rot = 0 }: { p: V3; s: V3; paper: string; ribbon: string; rot?: number }) {
  return (
    <group position={[p[0], p[1] + s[1] / 2, p[2]]} rotation={[0, rot, 0]}>
      <RBox p={[0, 0, 0]} s={s} r={0.02}><Mat color={paper} rough={0.45} clearcoat={0.4} /></RBox>
      <mesh><boxGeometry args={[s[0] * 0.16, s[1] + 0.004, s[2] + 0.004]} /><Mat color={ribbon} rough={0.3} metal={0.3} /></mesh>
      <mesh><boxGeometry args={[s[0] + 0.004, s[1] + 0.004, s[2] * 0.16]} /><Mat color={ribbon} rough={0.3} metal={0.3} /></mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * s[0] * 0.12, s[1] / 2 + 0.03, 0]} rotation={[0, 0, k * 0.6]} scale={[1, 0.7, 0.5]}>
          <torusGeometry args={[s[0] * 0.11, s[0] * 0.035, 8, 16]} /><Mat color={ribbon} rough={0.3} metal={0.3} />
        </mesh>
      ))}
    </group>
  );
}

/** Small festive fir in a pot: tiered needle cones, glossy baubles, twinkling lights, a star. */
export function MiniFir({ p, s = 1 }: { p: V3; s?: number }) {
  const needle = canvasTex("needles", 128, 128, (g, r) => {
    g.fillStyle = "#14492a"; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 700; i++) {
      g.strokeStyle = ["#0b2a18", "#1b5a33", "#24683b", "#0f3a21"][(r() * 4) | 0];
      g.lineWidth = 1 + r();
      const x = r() * 128, y = r() * 128;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 6 + r() * 6); g.stroke();
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(235,242,255,.7)"; g.beginPath(); g.ellipse(r() * 128, r() * 128, 3, 1.4, 0, 0, 6.3); g.fill(); }
  }, [3, 2]);
  const star = useRef<THREE.Group>(null);
  const lights = useRef<THREE.Group>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (star.current) { star.current.rotation.y = t; star.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.06); }
    lights.current?.children.forEach((c, i) => {
      ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i * 1.3));
    });
  });
  const tiers = [[0.62, 0.62, 0.5], [0.5, 0.55, 0.88], [0.36, 0.5, 1.22], [0.22, 0.42, 1.5]];
  const baubles = [[0.42, 0.58, 0.3, "#c8102e"], [-0.35, 0.62, 0.32, "#d9a441"], [0.1, 0.92, 0.42, "#2b6cb0"], [-0.25, 1.0, 0.25, "#c8102e"], [0.28, 1.24, 0.12, "#d9a441"], [-0.05, 1.32, 0.24, "#e5e7eb"]] as const;
  const lightPts = Array.from({ length: 22 }, (_, i) => {
    const k = i / 22, h = 0.45 + k * 1.2, a = k * Math.PI * 9, R = 0.6 * (1 - k * 0.78);
    return [Math.cos(a) * R, h, Math.sin(a) * R] as V3;
  });
  const cols = ["#ffd166", "#ff6b6b", "#7bdff2", "#b9fbc0"];
  return (
    <group position={p} scale={s}>
      <Lathe pts={[[0, 0], [0.2, 0], [0.24, 0.24], [0.27, 0.26], [0.27, 0.3], [0, 0.3]]}><Mat color="#b91c1c" rough={0.5} clearcoat={0.5} /></Lathe>
      <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.04, 0.05, 0.2, 8]} /><Mat color="#4a2f1b" /></mesh>
      {tiers.map(([r, h, y], i) => (
        <mesh key={i} position={[0, y, 0]} castShadow>
          <coneGeometry args={[r, h, 28, 1]} />
          <Mat map={needle} color="#ffffff" rough={0.9} />
        </mesh>
      ))}
      {baubles.map(([x, y, z, c], i) => (
        <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.055, 16, 12]} /><Mat color={c} metal={0.85} rough={0.15} clearcoat={1} /></mesh>
      ))}
      <group ref={lights}>
        {lightPts.map((q, i) => (
          <sprite key={i} position={q} scale={[0.12, 0.12, 1]}>
            <spriteMaterial map={tex.glow()} color={cols[i % 4]} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        ))}
      </group>
      <group ref={star} position={[0, 1.78, 0]}>
        <mesh rotation={[0, 0, Math.PI / 10]}><octahedronGeometry args={[0.09, 0]} /><Mat color="#ffd36e" emissive="#ffb02e" ei={2.4} metal={0.6} rough={0.3} /></mesh>
        <Glow p={[0, 0, 0]} size={0.6} color="#ffd36e" />
      </group>
      <pointLight position={[0, 1, 0.4]} color="#ffcf7a" intensity={1.6} distance={2.4} decay={1.6} />
    </group>
  );
}

/** Christmas wreath for a wall. */
export function Wreath({ p, s = 1 }: { p: V3; s?: number }) {
  const leaves = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2;
    return [Math.cos(a) * 0.22, Math.sin(a) * 0.22, a] as const;
  });
  return (
    <group position={p} scale={s}>
      <mesh><torusGeometry args={[0.22, 0.06, 10, 32]} /><Mat color="#14532d" rough={0.9} /></mesh>
      {leaves.map(([x, y, a], i) => (
        <mesh key={i} position={[x, y, 0.04]} rotation={[0, 0, a + (i % 2 ? 0.8 : -0.8)]} scale={[1, 0.42, 0.3]}>
          <sphereGeometry args={[0.07, 8, 6]} /><Mat color={i % 3 ? "#166534" : "#22803f"} rough={0.7} />
        </mesh>
      ))}
      {[0.6, 2.2, 3.6, 5.1].map((a) => <mesh key={a} position={[Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.08]}><sphereGeometry args={[0.025, 8, 6]} /><Mat color="#dc2626" rough={0.3} clearcoat={1} /></mesh>)}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.06, -0.24, 0.08]} rotation={[0, 0, k * 0.5]} scale={[1, 0.6, 0.5]}><torusGeometry args={[0.055, 0.02, 8, 14]} /><Mat color="#dc2626" rough={0.4} /></mesh>
      ))}
    </group>
  );
}

/** Christmas stocking hanging on a wall or mantel. */
export function Stocking({ p, color = "#c8102e", rot = 0 }: { p: V3; color?: string; rot?: number }) {
  const geo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.08, 0.16); sh.lineTo(0.08, 0.16); sh.lineTo(0.08, -0.06);
    sh.quadraticCurveTo(0.2, -0.08, 0.2, -0.16); sh.quadraticCurveTo(0.2, -0.24, 0.06, -0.24);
    sh.lineTo(-0.04, -0.24); sh.quadraticCurveTo(-0.08, -0.24, -0.08, -0.16); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
    return g;
  }, []);
  return (
    <group position={p} rotation={[0, 0, rot]}>
      <mesh geometry={geo} castShadow><Mat map={tex.knit(color, "#f4f0e6")} color="#ffffff" rough={0.9} /></mesh>
      <RBox p={[0, 0.17, 0.02]} s={[0.2, 0.07, 0.08]} r={0.03}><Mat color="#f8fafc" rough={1} /></RBox>
    </group>
  );
}
