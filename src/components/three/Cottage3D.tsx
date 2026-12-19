import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/* A snowed-in village cottage on the holy night: log walls, a snow-loaded
   gable roof with icicles, warm glowing windows, a wreathed door and lantern,
   strings of twinkling lights, smoke curling out of a brick chimney, and the
   Star of Bethlehem shining down on it. Units match the hero tree
   (tree height 4.2). */

const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const logTexture = () =>
  canvasTex(256, 256, (g) => {
    const rows = 12, rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const v = 0.85 + rand() * 0.3;
      const grad = g.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      grad.addColorStop(0, `rgb(${46 * v},${26 * v},${14 * v})`);
      grad.addColorStop(0.25, `rgb(${112 * v},${68 * v},${38 * v})`);
      grad.addColorStop(0.6, `rgb(${96 * v},${56 * v},${30 * v})`);
      grad.addColorStop(1, `rgb(${40 * v},${22 * v},${12 * v})`);
      g.fillStyle = grad;
      g.fillRect(0, r * rh, 256, rh);
      g.strokeStyle = "rgba(30,16,8,.35)";
      for (let i = 0; i < 8; i++) {
        const y = r * rh + 3 + rand() * (rh - 6);
        g.beginPath(); g.moveTo(rand() * 60, y); g.lineTo(80 + rand() * 176, y + (rand() - 0.5) * 2); g.stroke();
      }
    }
  });

const brickTexture = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = "#3a2622"; g.fillRect(0, 0, 128, 128);
    const bh = 16, bw = 32;
    for (let r = 0; r < 8; r++)
      for (let c = -1; c < 5; c++) {
        const v = 0.75 + rand() * 0.35;
        g.fillStyle = `rgb(${132 * v},${54 * v},${40 * v})`;
        g.fillRect(c * bw + (r % 2) * 16 + 2, r * bh + 2, bw - 4, bh - 4);
      }
  });

const smokeTexture = () =>
  canvasTex(128, 128, (g) => {
    for (let i = 0; i < 14; i++) {
      const x = 64 + (rand() - 0.5) * 50, y = 64 + (rand() - 0.5) * 50, r = 20 + rand() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,.22)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
  }, false);

const glowTexture = () =>
  canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,.5)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }, false);

/* star with long rays, brightest ray pointing down to the house */
const rayStarTexture = () =>
  canvasTex(256, 256, (g) => {
    const c = 128;
    const core = g.createRadialGradient(c, c, 0, c, c, 60);
    core.addColorStop(0, "rgba(255,255,255,1)");
    core.addColorStop(0.12, "rgba(255,246,214,.9)");
    core.addColorStop(1, "rgba(255,220,150,0)");
    g.fillStyle = core; g.fillRect(0, 0, 256, 256);
    const ray = (a: number, len: number, wid: number, alpha: number) => {
      g.save(); g.translate(c, c); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, `rgba(255,250,230,${alpha})`);
      gr.addColorStop(1, "rgba(255,230,170,0)");
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.closePath(); g.fill();
      g.restore();
    };
    ray(Math.PI / 2, 128, 5, 1);
    ray(-Math.PI / 2, 92, 4, 0.9);
    ray(0, 100, 4, 0.9);
    ray(Math.PI, 100, 4, 0.9);
    for (let i = 0; i < 4; i++) ray(Math.PI / 4 + (i * Math.PI) / 2, 46, 2.5, 0.7);
  }, false);

const beamTexture = () =>
  canvasTex(64, 256, (g) => {
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, "rgba(255,255,255,.9)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = v; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = "destination-in";
    const h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, "rgba(0,0,0,0)");
    h.addColorStop(0.5, "rgba(0,0,0,1)");
    h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h; g.fillRect(0, 0, 64, 256);
  }, false);

/* ---------- twinkling bulbs ---------- */
const WARM: [number, number, number][] = [[1, 0.8, 0.42], [1, 0.32, 0.26], [1, 0.9, 0.62], [0.5, 1, 0.55], [1, 0.72, 0.3]];

export function Bulbs({ points, size = 120 }: { points: [number, number, number][]; size?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const glow = useMemo(glowTexture, []);
  const geo = useMemo(() => {
    const n = points.length;
    const pos = new Float32Array(n * 3), ph = new Float32Array(n), col = new Float32Array(n * 3);
    points.forEach((p, i) => { pos.set(p, i * 3); ph[i] = rand() * 6.283; col.set(WARM[i % WARM.length], i * 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    return g;
  }, [points]);
  useEffect(() => () => { geo.dispose(); glow.dispose(); }, [geo, glow]);
  useFrame((s) => { if (mat.current) mat.current.uniforms.uTime.value = s.clock.elapsedTime; });
  return (
    <points geometry={geo}>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 }, uMap: { value: glow }, uScale: { value: size } }}
        vertexShader={`attribute float aPhase; attribute vec3 aColor; uniform float uTime; uniform float uScale; varying vec3 vC; varying float vA;
          void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
            float tw = 0.6 + 0.4*sin(uTime*2.1 + aPhase);
            vC = aColor; vA = tw; gl_PointSize = uScale*(0.55 + tw*0.5) / -mv.z; gl_Position = projectionMatrix*mv; }`}
        fragmentShader={`uniform sampler2D uMap; varying vec3 vC; varying float vA;
          void main(){ vec4 g = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(mix(vC, vec3(1.0), g.r*0.55)*g.a*(0.45+vA), g.a*vA); }`}
      />
    </points>
  );
}

const line = (a: [number, number, number], b: [number, number, number], n: number, sag = 0) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t] as [number, number, number];
  });

/* ---------- window ---------- */
function Window({ w = 0.42, h = 0.5, glow }: { w?: number; h?: number; glow: THREE.Texture }) {
  const frame = <meshStandardMaterial color="#efe2c8" roughness={0.7} />;
  const t = 0.04;
  return (
    <group>
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#ffbf62" toneMapped={false} />
      </mesh>
      {/* frame + muntins */}
      <mesh position={[0, h / 2 + t / 2, 0.02]}><boxGeometry args={[w + t * 2, t, 0.05]} />{frame}</mesh>
      <mesh position={[0, -h / 2 - t / 2, 0.02]}><boxGeometry args={[w + t * 2, t, 0.05]} />{frame}</mesh>
      <mesh position={[-w / 2 - t / 2, 0, 0.02]}><boxGeometry args={[t, h, 0.05]} />{frame}</mesh>
      <mesh position={[w / 2 + t / 2, 0, 0.02]}><boxGeometry args={[t, h, 0.05]} />{frame}</mesh>
      <mesh position={[0, 0, 0.02]}><boxGeometry args={[0.022, h, 0.03]} />{frame}</mesh>
      <mesh position={[0, 0, 0.02]}><boxGeometry args={[w, 0.022, 0.03]} />{frame}</mesh>
      {/* snow on the sill */}
      <RoundedBox args={[w + 0.16, 0.06, 0.14]} radius={0.025} smoothness={2} position={[0, -h / 2 - 0.06, 0.06]}>
        <meshStandardMaterial color="#f3f6ff" roughness={0.95} />
      </RoundedBox>
      <sprite position={[0, 0, 0.12]} scale={[w * 3.2, h * 2.8, 1]}>
        <spriteMaterial map={glow} color="#ffae4f" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

/* ---------- chimney smoke ---------- */
const PUFFS = 22, LIFE = 7;
function Smoke({ wind }: { wind: React.MutableRefObject<number> }) {
  const tex = useMemo(smokeTexture, []);
  const mats = useMemo(
    () => Array.from({ length: PUFFS }, () => new THREE.SpriteMaterial({ map: tex, color: "#cfc8e4", transparent: true, depthWrite: false, opacity: 0 })),
    [tex],
  );
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const drift = useRef(0);
  useEffect(() => () => { tex.dispose(); mats.forEach((m) => m.dispose()); }, [tex, mats]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    drift.current += (Math.max(-1, Math.min(1, wind.current * 0.15)) - drift.current) * 0.02;
    for (let i = 0; i < PUFFS; i++) {
      const sp = refs.current[i];
      if (!sp) continue;
      const u = ((t + (i * LIFE) / PUFFS) % LIFE) / LIFE;
      const lean = 0.55 + drift.current;
      sp.position.set(Math.pow(u, 1.4) * 1.5 * lean + Math.sin(t * 0.8 + i) * 0.06 * u, u * 2.4, Math.sin(i * 1.7) * 0.08 * u);
      const sc = 0.22 + u * 1.15;
      sp.scale.set(sc, sc, 1);
      sp.material.rotation = i + u * 1.2;
      mats[i].opacity = Math.min(u * 7, 1) * Math.pow(1 - u, 1.6) * 0.75;
    }
  });
  return (
    <group>
      {mats.map((m, i) => (
        <sprite key={i} ref={(el) => (refs.current[i] = el)} material={m} />
      ))}
    </group>
  );
}

/* ---------- the cottage ---------- */
export default function Cottage({ wind }: { wind: React.MutableRefObject<number> }) {
  const W = 2.3, D = 1.6, WALL = 1.25, RISE = 0.85, OH = 0.2;
  const HD = D / 2 + OH, SLOPE = Math.hypot(HD, RISE), ANG = Math.atan2(RISE, HD);

  const logs = useMemo(() => { const t = logTexture(); t.repeat.set(2, 1.2); return t; }, []);
  const gableLogs = useMemo(() => { const t = logTexture(); t.repeat.set(1.2, 0.8); return t; }, []);
  const bricks = useMemo(() => { const t = brickTexture(); t.repeat.set(1, 2.2); return t; }, []);
  const glow = useMemo(glowTexture, []);
  const rays = useMemo(rayStarTexture, []);
  const beam = useMemo(beamTexture, []);
  useEffect(() => () => { [logs, gableLogs, bricks, glow, rays, beam].forEach((t) => t.dispose()); }, [logs, gableLogs, bricks, glow, rays, beam]);

  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, RISE * (D / 2) / HD); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
    // ExtrudeGeometry UVs are in shape units: scale them so the log texture repeats sensibly
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.9);
    return g;
  }, [D, HD, RISE]);
  useEffect(() => () => gable.dispose(), [gable]);

  const lightsPts = useMemo(() => {
    const eF = WALL + 0.02, zF = HD + 0.02, xL = -W / 2 - OH, xR = W / 2 + OH;
    return [
      ...line([xL, eF, zF], [xR, eF, zF], 26, 0.05),                               // front eave
      ...line([xR + 0.02, eF, zF], [xR + 0.02, WALL + RISE + 0.06, 0], 11),          // right rake
      ...line([xR + 0.02, WALL + RISE + 0.06, 0], [xR + 0.02, eF, -zF], 11),
      ...line([xL - 0.02, eF, zF], [xL - 0.02, WALL + RISE + 0.06, 0], 11),          // left rake
      ...line([xL, WALL + RISE + 0.1, 0], [xR, WALL + RISE + 0.1, 0], 20),           // ridge
      ...line([-0.32, 0.05, D / 2 + 0.06], [-0.32, 0.95, D / 2 + 0.06], 8),          // door garland
      ...line([0.32, 0.05, D / 2 + 0.06], [0.32, 0.95, D / 2 + 0.06], 8),
      ...line([-0.32, 0.95, D / 2 + 0.06], [0.32, 0.95, D / 2 + 0.06], 6, -0.06),
    ];
  }, [HD, D, W]);

  const icicles = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({ x: -W / 2 - OH + 0.08 + (i / 21) * (W + OH * 2 - 0.16) + (rand() - 0.5) * 0.04, l: 0.06 + rand() * 0.16 })),
    [W],
  );

  const star = useRef<THREE.Group>(null);
  const beamMat = useRef<THREE.MeshBasicMaterial>(null);
  const lamp = useRef<THREE.PointLight>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (star.current) { const p = 1 + Math.sin(t * 1.6) * 0.06 + Math.sin(t * 4.3) * 0.02; star.current.scale.setScalar(p); }
    if (beamMat.current) beamMat.current.opacity = 0.16 + Math.sin(t * 1.6) * 0.04;
    if (lamp.current) lamp.current.intensity = 5 + Math.sin(t * 9) * 0.25 + Math.sin(t * 13.7) * 0.2; // hearth flicker
  });

  const snow = <meshStandardMaterial color="#f2f5ff" roughness={0.93} />;
  const CH_X = W / 2 - 0.45, CH_Z = -0.32;

  return (
    <group>
      {/* stone footing + log walls */}
      <mesh position={[0, 0.09, 0]}><boxGeometry args={[W + 0.06, 0.18, D + 0.06]} /><meshStandardMaterial color="#5d5668" roughness={0.95} /></mesh>
      <mesh position={[0, WALL / 2 + 0.09, 0]}><boxGeometry args={[W, WALL - 0.18, D]} /><meshStandardMaterial map={logs} roughness={0.88} /></mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} position={[sx * W / 2, WALL / 2 + 0.05, sz * D / 2]}>
          <cylinderGeometry args={[0.06, 0.06, WALL - 0.08, 10]} /><meshStandardMaterial color="#4b2c17" roughness={0.9} />
        </mesh>
      )))}

      {/* gable ends */}
      <mesh geometry={gable} position={[W / 2 - 0.05, WALL, 0]} rotation={[0, Math.PI / 2, 0]}><meshStandardMaterial map={gableLogs} roughness={0.88} /></mesh>
      <mesh geometry={gable} position={[-W / 2, WALL, 0]} rotation={[0, Math.PI / 2, 0]}><meshStandardMaterial map={gableLogs} roughness={0.88} /></mesh>

      {/* roof panels with a thick blanket of snow */}
      {[1, -1].map((side) => (
        <group key={side} position={[0, WALL + RISE / 2, (side * HD) / 2]} rotation={[side * ANG, 0, 0]}>
          <mesh><boxGeometry args={[W + OH * 2, 0.07, SLOPE + 0.04]} /><meshStandardMaterial color="#3b2418" roughness={0.9} /></mesh>
          <RoundedBox args={[W + OH * 2 + 0.06, 0.13, SLOPE + 0.06]} radius={0.06} smoothness={3} position={[0, 0.09, 0]}>{snow}</RoundedBox>
        </group>
      ))}
      <mesh position={[0, WALL + RISE + 0.08, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.08, W + OH * 2 - 0.1, 6, 12]} />{snow}</mesh>
      {/* icicles along the front eave */}
      {icicles.map((c, i) => (
        <mesh key={i} position={[c.x, WALL - 0.02 - c.l / 2, HD + 0.02]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.018, c.l, 6]} />
          <meshStandardMaterial color="#e6efff" roughness={0.15} metalness={0.1} transparent opacity={0.85} />
        </mesh>
      ))}

      {/* chimney + smoke */}
      <group position={[CH_X, WALL + RISE * 0.55, CH_Z]}>
        <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.32, 0.95, 0.32]} /><meshStandardMaterial map={bricks} roughness={0.9} /></mesh>
        <mesh position={[0, 0.92, 0]}><boxGeometry args={[0.4, 0.07, 0.4]} /><meshStandardMaterial color="#4a3330" roughness={0.9} /></mesh>
        <RoundedBox args={[0.42, 0.07, 0.42]} radius={0.03} smoothness={2} position={[0, 0.97, 0]}>{snow}</RoundedBox>
        <sprite position={[0, 1.02, 0]} scale={[0.45, 0.3, 1]}>
          <spriteMaterial map={glow} color="#ff8a3d" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <group position={[0, 1.05, 0]}><Smoke wind={wind} /></group>
      </group>

      {/* front: two windows, the door with its wreath, a lantern */}
      <group position={[0, 0, D / 2 + 0.005]}>
        <group position={[-0.72, 0.68, 0]}><Window glow={glow} /></group>
        <group position={[0.72, 0.68, 0]}><Window glow={glow} /></group>
        <mesh position={[0, 0.5, 0.02]}><boxGeometry args={[0.44, 0.86, 0.05]} /><meshStandardMaterial color="#6b1d17" roughness={0.6} /></mesh>
        <mesh position={[0, 0.82, 0.05]}><planeGeometry args={[0.26, 0.12]} /><meshBasicMaterial color="#ffc26a" toneMapped={false} /></mesh>
        <mesh position={[0.15, 0.48, 0.06]}><sphereGeometry args={[0.022, 10, 10]} /><meshStandardMaterial color="#d9a441" metalness={0.9} roughness={0.25} /></mesh>
        <group position={[0, 0.6, 0.07]}>
          <mesh><torusGeometry args={[0.11, 0.04, 10, 28]} /><meshStandardMaterial color="#1d5a32" roughness={0.8} /></mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh key={i} position={[Math.cos(i * 0.9) * 0.11, Math.sin(i * 0.9) * 0.11, 0.035]}>
              <sphereGeometry args={[0.016, 8, 8]} /><meshStandardMaterial color="#c8102e" roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, -0.1, 0.04]}><boxGeometry args={[0.08, 0.05, 0.02]} /><meshStandardMaterial color="#c8102e" roughness={0.5} /></mesh>
        </group>
        {/* lantern on its post */}
        <group position={[0.42, 0, 0.35]}>
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.015, 0.02, 0.6, 8]} /><meshStandardMaterial color="#1c1a22" metalness={0.6} roughness={0.4} /></mesh>
          <mesh position={[0, 0.64, 0]}><boxGeometry args={[0.09, 0.12, 0.09]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
          <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.08, 0.06, 4]} /><meshStandardMaterial color="#1c1a22" metalness={0.6} roughness={0.4} /></mesh>
          <sprite position={[0, 0.64, 0.02]} scale={[0.5, 0.5, 1]}>
            <spriteMaterial map={glow} color="#ffb453" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
        {/* warm light spilling out onto the snow and the tree */}
        <pointLight ref={lamp} position={[0, 0.7, 0.7]} color="#ffa24a" intensity={5} distance={4.5} decay={1.4} />
      </group>
      {/* side window on the right gable end */}
      <group position={[W / 2 + 0.005, 0.68, 0]} rotation={[0, Math.PI / 2, 0]}><Window w={0.36} h={0.44} glow={glow} /></group>

      <Bulbs points={lightsPts} size={200} />

      {/* drift of snow banked against the house */}
      <mesh position={[0, -0.02, 0.15]} scale={[W * 0.78, 0.17, D * 0.95]}>
        <sphereGeometry args={[1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {snow}
      </mesh>

      {/* the Star of Bethlehem, its light falling on the roof */}
      <group position={[0.15, WALL + RISE + 2.05, 0.2]}>
        <group ref={star}>
          <sprite scale={[1.25, 1.25, 1]}>
            <spriteMaterial map={rays} color="#fff2cf" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          <sprite scale={[2.4, 2.4, 1]}>
            <spriteMaterial map={glow} color="#ffd98a" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
        <mesh position={[0, -1.05, -0.05]}>
          <planeGeometry args={[0.9, 2.1]} />
          <meshBasicMaterial ref={beamMat} map={beam} color="#ffe3a6" transparent opacity={0.18} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
        </mesh>
        <pointLight color="#ffe8b8" intensity={3} distance={4} decay={1.5} position={[0, -0.6, 0.4]} />
      </group>
    </group>
  );
}
