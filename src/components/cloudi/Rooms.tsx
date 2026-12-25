import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Activity, Room } from "./schedule";
import { FairyLights, Foliage, Glow, Lathe, Mat, MiniFir, Particles, Plant, Present, RBox, Steam, Stocking, Wreath, tex, type V3 } from "./kit";

/* Cloudi's home: seven small floating dioramas (a room corner on a thick
   slab, or a garden island) with detailed props, practical lights, soft
   shadows and little effects. Cloudi floats at the origin; the floor top is
   y = -1, the back wall at z = -1.84 and the left wall at x = -2.63. */

const FLOOR = -1;
const BACK = -1.77; // front face of the back wall
const LEFT = -2.56; // front face of the left wall
type P = { day: number; festive: boolean; activity: Activity };

// ------------------------------------------------------------- the corner
function Corner({ floor, wall, side, trim = "#f4efe6", children }: { floor: THREE.Texture; wall: THREE.Texture; side?: THREE.Texture; trim?: string; children?: React.ReactNode }) {
  return (
    <group>
      <RBox p={[0, -1.14, 0]} s={[5.4, 0.28, 3.8]} r={0.1}><Mat color="#6b4428" rough={0.8} /></RBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.001, 0]} receiveShadow>
        <planeGeometry args={[5.3, 3.7]} />
        <Mat map={floor} rough={0.55} />
      </mesh>
      <RBox p={[0, 0.2, -1.84]} s={[5.4, 2.4, 0.14]} r={0.05}><Mat map={wall} rough={0.95} /></RBox>
      <RBox p={[-2.63, 0.2, 0]} s={[0.14, 2.4, 3.8]} r={0.05}><Mat map={side ?? wall} rough={0.95} /></RBox>
      <RBox p={[0, -0.93, BACK + 0.02]} s={[5.3, 0.14, 0.05]} r={0.015}><Mat color={trim} rough={0.4} /></RBox>
      <RBox p={[LEFT + 0.02, -0.93, 0.05]} s={[0.05, 0.14, 3.7]} r={0.015}><Mat color={trim} rough={0.4} /></RBox>
      <RBox p={[0, 1.42, -1.84]} s={[5.5, 0.07, 0.2]} r={0.02}><Mat color={trim} rough={0.4} /></RBox>
      <RBox p={[-2.63, 1.42, 0]} s={[0.2, 0.07, 3.9]} r={0.02}><Mat color={trim} rough={0.4} /></RBox>
      <LedStrips />
      {children}
    </group>
  );
}


// ------------------------------------------------------------- tech decor
/* A techy touch for every room: RGB LED strips with a soft wall wash,
   hexagon light panels, neon signs, a smart speaker, a gaming PC. All the
   colours share one slowly cycling rainbow clock. */
const LED_T = { value: 0 };
const ledVert = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
const rainbow = "vec3 rgb(float h){ return 0.5 + 0.5*cos(6.2832*(vec3(0.0,0.33,0.67) + h)); }";
function LedMat({ wash = false, scale = 1.6, off = 0 }: { wash?: boolean; scale?: number; off?: number }) {
  const u = useMemo(() => ({ uTime: LED_T }), []);
  return (
    <shaderMaterial
      uniforms={u}
      vertexShader={ledVert}
      transparent={wash}
      depthWrite={!wash}
      blending={wash ? THREE.AdditiveBlending : THREE.NormalBlending}
      toneMapped={false}
      fragmentShader={`varying vec2 vUv; uniform float uTime; ${rainbow}
        void main(){ vec3 c = rgb(vUv.x*${scale.toFixed(2)} - uTime*0.12 + ${off.toFixed(2)});
          ${wash ? "float a = pow(vUv.y, 2.2) * 0.6; gl_FragColor = vec4(c*a, a);" : "gl_FragColor = vec4(c*1.5 + 0.15, 1.0);"} }`}
    />
  );
}
/** An LED strip under the ceiling trim of the back and left walls. */
function LedStrips() {
  useFrame((st) => { LED_T.value = st.clock.elapsedTime; });
  return (
    <group>
      <mesh position={[0, 1.365, BACK + 0.035]}><planeGeometry args={[5.25, 0.028]} /><LedMat /></mesh>
      <mesh position={[0, 0.98, BACK + 0.02]}><planeGeometry args={[5.25, 0.78]} /><LedMat wash /></mesh>
      <mesh position={[LEFT + 0.035, 1.365, 0.05]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.7, 0.028]} /><LedMat scale={1.1} off={0.6} /></mesh>
      <mesh position={[LEFT + 0.02, 0.98, 0.05]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.7, 0.78]} /><LedMat wash scale={1.1} off={0.6} /></mesh>
    </group>
  );
}
/** Glowing hexagon wall panels, each lighting up in turn. */
function HexPanels({ p, rot, s = 1 }: { p: V3; rot?: V3; s?: number }) {
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const cells: [number, number][] = [[0, 0], [0.26, 0.15], [0.26, -0.15], [0.52, 0], [0.78, 0.15], [-0.26, -0.15]];
  const c = useMemo(() => new THREE.Color(), []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    mats.current.forEach((m, i) => {
      if (!m) return;
      const h = (t * 0.05 + i * 0.12) % 1;
      const lit = 0.55 + 0.45 * Math.max(0, Math.sin(t * 0.9 - i * 0.8));
      m.color.copy(c.setHSL(h, 0.85, 0.35 + lit * 0.3));
    });
  });
  return (
    <group position={p} rotation={rot} scale={s}>
      {cells.map(([x, y], i) => (
        <group key={i} position={[x, y, 0]}>
          <mesh rotation={[0, 0, Math.PI / 6]}><circleGeometry args={[0.15, 6]} /><meshStandardMaterial color="#e5e7eb" roughness={0.6} /></mesh>
          <mesh position={[0, 0, 0.006]} rotation={[0, 0, Math.PI / 6]}><circleGeometry args={[0.13, 6]} /><meshBasicMaterial ref={(m) => { mats.current[i] = m; }} toneMapped={false} /></mesh>
        </group>
      ))}
      <Glow p={[0.26, 0, 0.1]} size={1.5} color="#c084fc" opacity={0.35} />
    </group>
  );
}
function neonTexture(text: string, color: string, font = 64) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  g.font = `800 ${font}px "Segoe UI", system-ui, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + 60;
  c.width = w; c.height = font + 50;
  g.font = `800 ${font}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  // a coloured glow, the tube in its colour, then a bright white core
  g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color;
  g.fillText(text, w / 2, c.height / 2); g.fillText(text, w / 2, c.height / 2);
  g.shadowBlur = 6; g.lineWidth = 3; g.strokeStyle = "#ffffffcc";
  g.strokeText(text, w / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { t, aspect: w / c.height };
}
/** A neon sign with a faint, lifelike flicker. */
function Neon({ p, rot, text, color, h = 0.22, hang = 0 }: { p: V3; rot?: V3; text: string; color: string; h?: number; hang?: number }) {
  const { t, aspect } = useMemo(() => neonTexture(text, color), [text, color]);
  useEffect(() => () => t.dispose(), [t]);
  const m = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((st) => {
    const k = st.clock.elapsedTime;
    if (m.current) m.current.opacity = (k % 9) > 8.7 ? 0.45 + Math.random() * 0.4 : 0.95 + Math.sin(k * 40) * 0.03;
  });
  return (
    <group position={p} rotation={rot}>
      {/* mounted on a dark acrylic board so it reads on any wall */}
      <RBox p={[0, 0, -0.012]} s={[h * aspect * 0.92, h * 1.25, 0.012]} r={0.02} cast={false}><Mat color="#140f2b" rough={0.25} clearcoat={1} /></RBox>
      {hang > 0 && [-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * h * aspect * 0.36, h * 0.62 + hang / 2, -0.012]}><cylinderGeometry args={[0.004, 0.004, hang, 4]} /><Mat color="#9ca3af" metal={0.8} /></mesh>
      ))}
      <mesh position={[0, 0, 0.002]}><planeGeometry args={[h * aspect, h]} /><meshBasicMaterial ref={m} map={t} transparent toneMapped={false} depthWrite={false} /></mesh>
      <Glow p={[0, 0, 0.08]} size={h * aspect * 1.4} color={color} opacity={0.3} />
    </group>
  );
}
/** A smart speaker with a breathing light ring. */
function SmartSpeaker({ p }: { p: V3 }) {
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((st) => { if (ring.current) ring.current.color.setHSL(0.55 + Math.sin(st.clock.elapsedTime * 0.4) * 0.08, 0.9, 0.45 + Math.sin(st.clock.elapsedTime * 1.6) * 0.15); });
  return (
    <group position={p}>
      <mesh castShadow position={[0, 0.07, 0]}><cylinderGeometry args={[0.075, 0.08, 0.14, 24]} /><Mat map={tex.fabric("#374151")} rough={1} /></mesh>
      <mesh position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.05, 0.068, 28]} /><meshBasicMaterial ref={ring} toneMapped={false} /></mesh>
    </group>
  );
}
/** A gaming PC: glass side panel, three RGB fans and a glowing strip. */
function GamingPC({ p, rot }: { p: V3; rot?: V3 }) {
  const fans = useRef<THREE.Group>(null);
  useFrame((st, dt) => { fans.current?.children.forEach((f) => { f.rotation.z -= dt * 6; }); });
  return (
    <group position={p} rotation={rot}>
      <RBox p={[0, 0.4, 0]} s={[0.42, 0.8, 0.78]} r={0.02}><Mat color="#0f172a" metal={0.6} rough={0.3} /></RBox>
      <mesh position={[0.213, 0.4, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.7, 0.72]} /><meshStandardMaterial color="#1e293b" transparent opacity={0.5} metalness={0.2} roughness={0.05} /></mesh>
      <group ref={fans} position={[0.205, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        {[0.62, 0.4, 0.18].map((y) => (
          <group key={y} position={[0.2, y, 0]}>
            <mesh><torusGeometry args={[0.085, 0.012, 8, 28]} /><LedMat scale={3} off={y} /></mesh>
            {[0, 1, 2, 3, 4].map((b) => <mesh key={b} rotation={[0, 0, (b * Math.PI * 2) / 5]} position={[0, 0, -0.005]}><boxGeometry args={[0.02, 0.14, 0.004]} /><meshStandardMaterial color="#334155" /></mesh>)}
          </group>
        ))}
      </group>
      <mesh position={[0.214, 0.4, -0.3]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.03, 0.68]} /><LedMat /></mesh>
      <Glow p={[0.4, 0.4, 0]} size={1.4} color="#a78bfa" opacity={0.3} />
      <pointLight position={[0.6, 0.45, 0]} color="#a78bfa" intensity={1.2} distance={1.8} />
    </group>
  );
}

// ---------------------------------------------------------------- window
function SkyPane({ w, h, day, festive }: { w: number; h: number; day: number; festive: boolean }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uDay: { value: day }, uTime: { value: 0 }, uSnow: { value: festive ? 1 : 0 } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st) => {
    if (!mat.current) return;
    mat.current.uniforms.uDay.value = day;
    mat.current.uniforms.uSnow.value = festive ? 1 : 0;
    mat.current.uniforms.uTime.value = st.clock.elapsedTime;
  });
  return (
    <mesh>
      <planeGeometry args={[w, h]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        toneMapped={false}
        vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }"
        fragmentShader={`varying vec2 vUv; uniform float uDay; uniform float uTime; uniform float uSnow;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          void main(){
            vec3 nightTop = vec3(0.03,0.05,0.18), nightLow = vec3(0.12,0.1,0.32);
            vec3 dayTop = vec3(0.35,0.62,0.98), dayLow = vec3(0.86,0.93,1.0);
            float dusk = smoothstep(0.15,0.45,uDay)*(1.0-smoothstep(0.45,0.8,uDay));
            vec3 top = mix(nightTop, dayTop, uDay), low = mix(nightLow, dayLow, uDay);
            low = mix(low, vec3(1.0,0.62,0.42), dusk*0.6);
            vec3 c = mix(low, top, vUv.y);
            vec2 g = floor(vUv*vec2(60.0,50.0));
            c += step(0.985, h(g)) * (0.6+0.4*sin(uTime*2.0+h(g)*20.0)) * (1.0-uDay);
            vec2 mp = uDay < 0.4 ? vec2(0.72,0.72) : vec2(0.28,0.74);
            float d = length((vUv-mp)*vec2(1.0,0.9));
            c += (uDay < 0.4 ? vec3(1.0,0.97,0.85) : vec3(1.0,0.9,0.55)) * (smoothstep(0.1,0.085,d) + 0.25*smoothstep(0.35,0.0,d));
            float hill = 0.22 + 0.06*sin(vUv.x*6.0+1.0) + 0.03*sin(vUv.x*15.0);
            vec3 hc = mix(mix(vec3(0.06,0.12,0.12), vec3(0.42,0.66,0.38), uDay), mix(vec3(0.55,0.6,0.78), vec3(0.94,0.96,1.0), uDay), uSnow);
            c = mix(c, hc, smoothstep(hill+0.005, hill-0.005, vUv.y));
            float hx = fract(vUv.x*3.0);
            float house = step(0.35, hx)*step(hx,0.6)*step(vUv.y, hill+0.07)*step(hill-0.02, vUv.y);
            c = mix(c, mix(vec3(0.15,0.1,0.2), vec3(0.75,0.5,0.4), uDay), house);
            c += house*step(0.45,hx)*step(hx,0.5)*step(hill+0.02,vUv.y)*step(vUv.y,hill+0.045)*vec3(1.0,0.75,0.3)*(1.0-uDay);
            gl_FragColor = vec4(c,1.0);
          }`}
      />
    </mesh>
  );
}

function Curtain({ x, h, color }: { x: number; h: number; color: string }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.42, h, 24, 4);
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 38) * 0.03 + 0.04);
    g.computeVertexNormals();
    return g;
  }, [h]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} position={[x, -0.05, 0.12]} castShadow><Mat map={tex.fabric(color)} color="#ffffff" rough={0.95} /></mesh>;
}

/** A window set into a wall: sky (day/night), panes, sill, curtains, a light
 *  beam with dust motes in daytime, and snow when festive. */
function Window({ p, rot, w = 1.3, h = 1.1, day, festive, curtain = "#5865c7" }: { p: V3; rot?: V3; w?: number; h?: number; day: number; festive: boolean; curtain?: string }) {
  const beam = Math.max(0, day - 0.25) * 0.5;
  return (
    <group position={p} rotation={rot}>
      <SkyPane w={w} h={h} day={day} festive={festive} />
      {festive && <Particles box={[-w / 2, w / 2, -h / 2, h / 2, 0.01, 0.02]} count={45} color="#ffffff" size={0.04} velocity={[0, -0.18, 0]} wobble={0.06} additive={false} opacity={0.95} />}
      <mesh position={[0, 0, 0.03]}><planeGeometry args={[w, h]} /><Mat color="#dbeafe" rough={0.05} metal={0.1} opacity={0.12} /></mesh>
      {[[0, h / 2 + 0.04, w + 0.16, 0.08], [0, -h / 2 - 0.04, w + 0.16, 0.08], [-w / 2 - 0.04, 0, 0.08, h + 0.16], [w / 2 + 0.04, 0, 0.08, h + 0.16], [0, 0, 0.04, h], [0, h * 0.12, w, 0.035]].map(([x, y, sw, sh], i) => (
        <RBox key={i} p={[x, y, 0.04]} s={[sw, sh, 0.07]} r={0.012}><Mat color="#f7f3ec" rough={0.35} /></RBox>
      ))}
      <RBox p={[0, -h / 2 - 0.1, 0.1]} s={[w + 0.34, 0.05, 0.22]} r={0.015}><Mat color="#f7f3ec" rough={0.35} /></RBox>
      <mesh position={[0, h / 2 + 0.2, 0.14]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.014, 0.014, w + 0.9, 8]} /><Mat color="#c9a24a" metal={0.8} rough={0.3} /></mesh>
      <Curtain x={-w / 2 - 0.2} h={h + 0.45} color={curtain} />
      <Curtain x={w / 2 + 0.2} h={h + 0.45} color={curtain} />
      {beam > 0.01 && (
        <>
          <mesh position={[0, -0.75, 0.95]} rotation={[-1.05, 0, 0]}>
            <planeGeometry args={[w * 1.1, 2.2]} />
            <meshBasicMaterial map={tex.beam()} transparent opacity={beam} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <Particles box={[-w / 2, w / 2, -1.4, 0.2, 0.3, 1.6]} count={26} color="#fff3d1" size={0.03} velocity={[0, 0.01, 0]} wobble={0.04} opacity={beam * 1.6} />
        </>
      )}
    </group>
  );
}

// ------------------------------------------------------------- furniture
function Lamp({ p, day, shade = "#fff1d6", s = 1 }: { p: V3; day: number; shade?: string; s?: number }) {
  const on = 0.35 + (1 - day) * 0.65;
  return (
    <group position={p} scale={s}>
      <Lathe pts={[[0, 0], [0.13, 0], [0.14, 0.03], [0.07, 0.1], [0.1, 0.2], [0.05, 0.3], [0.02, 0.32], [0, 0.32]]}><Mat color="#d6b98c" rough={0.35} clearcoat={0.6} /></Lathe>
      <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.012, 0.012, 0.18, 6]} /><Mat color="#b08d57" metal={0.8} rough={0.3} /></mesh>
      <Lathe pts={[[0.14, 0], [0.2, 0], [0.1, 0.22], [0.09, 0.22]]} p={[0, 0.42, 0]}>
        <meshStandardMaterial color={shade} emissive="#ffcf86" emissiveIntensity={on * 1.3} side={THREE.DoubleSide} roughness={0.9} />
      </Lathe>
      <Glow p={[0, 0.5, 0]} size={1.1} color="#ffcf86" opacity={on * 0.7} />
      <pointLight position={[0, 0.48, 0.1]} color="#ffcf86" intensity={on * 3.2} distance={3.2} decay={1.6} />
    </group>
  );
}

function Pendant({ p, day, len = 0.6, color = "#2f3a4f" }: { p: V3; day: number; len?: number; color?: string }) {
  const on = 0.45 + (1 - day) * 0.55;
  return (
    <group position={p}>
      <mesh position={[0, len / 2, 0]}><cylinderGeometry args={[0.006, 0.006, len, 4]} /><Mat color="#111" /></mesh>
      <Lathe pts={[[0.02, 0.1], [0.06, 0.08], [0.18, -0.06], [0.2, -0.1], [0.19, -0.1]]}>
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} side={THREE.DoubleSide} />
      </Lathe>
      <mesh position={[0, -0.06, 0]}><sphereGeometry args={[0.06, 12, 8]} /><meshBasicMaterial color="#fff3cf" toneMapped={false} /></mesh>
      <Glow p={[0, -0.1, 0]} size={0.9} color="#ffd38a" opacity={on * 0.8} />
      <pointLight position={[0, -0.2, 0]} color="#ffd38a" intensity={on * 3} distance={3.5} decay={1.5} />
    </group>
  );
}

function WallClock({ p, rot }: { p: V3; rot?: V3 }) {
  const h = useRef<THREE.Group>(null);
  const m = useRef<THREE.Group>(null);
  const sc = useRef<THREE.Group>(null);
  useFrame(() => {
    const d = new Date();
    const s = d.getSeconds() + d.getMilliseconds() / 1000;
    const mm = d.getMinutes() + s / 60;
    if (sc.current) sc.current.rotation.z = -(s / 60) * Math.PI * 2;
    if (m.current) m.current.rotation.z = -(mm / 60) * Math.PI * 2;
    if (h.current) h.current.rotation.z = -(((d.getHours() % 12) + mm / 60) / 12) * Math.PI * 2;
  });
  const hand = (len: number, wdt: number, c: string) => <mesh position={[0, len / 2 - 0.02, 0]}><boxGeometry args={[wdt, len, 0.008]} /><Mat color={c} /></mesh>;
  return (
    <group position={p} rotation={rot}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.05, 40]} /><Mat color="#c08a3e" metal={0.7} rough={0.3} /></mesh>
      <mesh position={[0, 0, 0.027]}><circleGeometry args={[0.21, 40]} /><Mat color="#fbf7ef" rough={0.6} /></mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <mesh key={i} position={[Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.03]}><boxGeometry args={[0.012, i % 3 ? 0.025 : 0.045, 0.004]} /><Mat color="#334155" /></mesh>;
      })}
      <group position={[0, 0, 0.034]}>
        <group ref={h}>{hand(0.1, 0.018, "#1f2937")}</group>
        <group ref={m}>{hand(0.15, 0.011, "#1f2937")}</group>
        <group ref={sc}>{hand(0.16, 0.004, "#dc2626")}</group>
      </group>
    </group>
  );
}

function Frame({ p, rot, w = 0.6, h = 0.45, art }: { p: V3; rot?: V3; w?: number; h?: number; art: "sun" | "cloud" | "mount" | "heart" }) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 160; c.height = 120;
    const g = c.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 120);
    bg.addColorStop(0, art === "heart" ? "#ffe3ec" : "#bfe3ff"); bg.addColorStop(1, art === "heart" ? "#ffc2d4" : "#fff4dc");
    g.fillStyle = bg; g.fillRect(0, 0, 160, 120);
    if (art === "sun") { g.fillStyle = "#ffb703"; g.beginPath(); g.arc(110, 40, 20, 0, 6.3); g.fill(); g.fillStyle = "#7cc46b"; g.beginPath(); g.ellipse(60, 125, 110, 40, 0, 0, 6.3); g.fill(); }
    if (art === "mount") { g.fillStyle = "#6a7fd0"; g.beginPath(); g.moveTo(0, 120); g.lineTo(60, 40); g.lineTo(110, 120); g.fill(); g.fillStyle = "#8ea0e6"; g.beginPath(); g.moveTo(60, 120); g.lineTo(115, 55); g.lineTo(170, 120); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(60, 40); g.lineTo(72, 56); g.lineTo(48, 56); g.fill(); }
    if (art === "cloud") { g.fillStyle = "#ffffff"; [[60, 64, 24], [85, 56, 30], [110, 66, 22]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }); g.fillStyle = "#ffb01f"; g.fillRect(70, 52, 30, 4); }
    if (art === "heart") { g.fillStyle = "#ef476f"; g.beginPath(); g.moveTo(80, 92); g.bezierCurveTo(20, 50, 50, 15, 80, 42); g.bezierCurveTo(110, 15, 140, 50, 80, 92); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [art]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={p} rotation={rot}>
      <RBox p={[0, 0, 0]} s={[w + 0.08, h + 0.08, 0.04]} r={0.01}><Mat color="#c9a24a" metal={0.6} rough={0.35} /></RBox>
      <mesh position={[0, 0, 0.022]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={map} roughness={0.8} /></mesh>
    </group>
  );
}

function Books({ p, n = 6, rot }: { p: V3; n?: number; rot?: V3 }) {
  const cols = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#f97316"];
  let x = 0;
  return (
    <group position={p} rotation={rot}>
      {Array.from({ length: n }, (_, i) => {
        const w = 0.05 + ((i * 37) % 5) * 0.012, h = 0.24 + ((i * 53) % 4) * 0.035;
        const el = (
          <group key={i} position={[x + w / 2, h / 2, 0]} rotation={[0, 0, i === n - 1 ? -0.25 : 0]}>
            <RBox p={[0, 0, 0]} s={[w, h, 0.17]} r={0.008}><Mat color={cols[i % cols.length]} rough={0.6} /></RBox>
            <mesh position={[0, h * 0.25, 0.086]}><planeGeometry args={[w * 0.7, 0.015]} /><Mat color="#f8e7b0" metal={0.5} /></mesh>
          </group>
        );
        x += w + 0.008;
        return el;
      })}
    </group>
  );
}

function Mug({ p, color = "#ffffff", s = 1, steam = false, rot }: { p: V3; color?: string; s?: number; steam?: boolean; rot?: V3 }) {
  return (
    <group position={p} scale={s} rotation={rot}>
      <Lathe pts={[[0, 0], [0.075, 0], [0.08, 0.01], [0.08, 0.15], [0.072, 0.15], [0.072, 0.02], [0, 0.02]]}><Mat color={color} rough={0.25} clearcoat={0.6} /></Lathe>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.072, 20]} /><Mat color="#6b3a1f" rough={0.2} /></mesh>
      <mesh position={[0.085, 0.08, 0]}><torusGeometry args={[0.035, 0.011, 8, 16, Math.PI]} /><Mat color={color} rough={0.25} /></mesh>
      {steam && <Steam p={[0, 0.18, 0]} size={0.14} rise={0.35} />}
    </group>
  );
}

// ------------------------------------------------------------------ rooms
function Bedroom({ day, festive }: P) {
  const tufts = useMemo(() => { const a: V3[] = []; for (let y = 0; y < 2; y++) for (let x = 0; x < 6; x++) a.push([-1.15 + x * 0.46 + (y % 2) * 0.23, -0.05 + y * 0.34, -1.57]); return a; }, []);
  return (
    <Corner floor={tex.planks("#c08b5c")} wall={tex.wallpaper("#cbb6ea", "dot")} side={tex.wallpaper("#bea6df", "dot")}>
      <Window p={[LEFT + 0.01, 0.35, -0.35]} rot={[0, Math.PI / 2, 0]} day={day} festive={festive} curtain="#6c5ce7" />
      <RBox p={[0, -0.8, -0.5]} s={[3.0, 0.36, 2.3]} r={0.06}><Mat map={tex.wood("#a8774f")} rough={0.5} /></RBox>
      <RBox p={[0, -0.5, -0.5]} s={[2.86, 0.26, 2.16]} r={0.1}><Mat map={tex.fabric("#fbf8f2")} rough={0.9} /></RBox>
      <RBox p={[0, -0.35, 0.05]} s={[2.98, 0.1, 1.25]} r={0.05}><Mat map={tex.knit("#8e9cf5", "#f3f0ff")} rough={0.95} /></RBox>
      <RBox p={[0, -0.1, -1.66]} s={[3.05, 1.25, 0.16]} r={0.08}><Mat map={tex.fabric("#7d6bd6")} rough={0.9} /></RBox>
      {tufts.map((q, i) => <mesh key={i} position={q}><sphereGeometry args={[0.025, 8, 6]} /><Mat color="#f2d27a" metal={0.6} rough={0.3} /></mesh>)}
      <RBox p={[-0.72, -0.24, -1.3]} s={[1.05, 0.24, 0.52]} r={0.11}><Mat map={tex.fabric("#ffffff")} rough={1} /></RBox>
      <RBox p={[0.72, -0.24, -1.3]} s={[1.05, 0.24, 0.52]} r={0.11}><Mat map={tex.fabric("#ffe1ec")} rough={1} /></RBox>
      <RBox p={[2.05, -0.62, -1.3]} s={[0.78, 0.76, 0.62]} r={0.04}><Mat map={tex.wood("#9b6b48")} rough={0.5} /></RBox>
      {[-0.78, -0.48].map((y) => (
        <group key={y}>
          <RBox p={[2.05, y, -0.98]} s={[0.66, 0.26, 0.03]} r={0.01}><Mat map={tex.wood("#ad7c56")} rough={0.45} /></RBox>
          <mesh position={[2.05, y, -0.95]}><sphereGeometry args={[0.025, 10, 8]} /><Mat color="#d4af37" metal={0.9} rough={0.2} /></mesh>
        </group>
      ))}
      <Lamp p={[2.2, -0.24, -1.38]} day={day} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.004, -0.5]}><planeGeometry args={[3.35, 2.6]} /><LedMat scale={0.8} /></mesh>
      <Neon p={[-1.95, 0.32, BACK + 0.04]} text="dream big ✦" color="#f472b6" h={0.17} />
      <SmartSpeaker p={[2.32, -0.24, -1.05]} />
      <RBox p={[1.85, -0.17, -1.12]} s={[0.22, 0.14, 0.1]} r={0.04}><Mat color="#ff7a8a" rough={0.4} clearcoat={0.6} /></RBox>
      <mesh position={[1.85, -0.17, -1.065]}><planeGeometry args={[0.15, 0.06]} /><meshBasicMaterial color="#9ef0c2" toneMapped={false} /></mesh>
      <Books p={[1.75, -0.24, -1.42]} n={3} rot={[0, 0.2, Math.PI / 2]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.006, 1.25]} receiveShadow><circleGeometry args={[1.15, 48]} /><Mat map={tex.rug("#f5c6d6", "#b388eb", "#ffffff")} rough={1} /></mesh>
      {[-0.18, 0.18].map((x) => <RBox key={x} p={[1.3 + x, -0.97, 1.05]} s={[0.15, 0.06, 0.3]} r={0.03} rot={[0, 0.3, 0]}><Mat map={tex.fabric("#ff9fb7")} rough={1} /></RBox>)}
      <RBox p={[1.65, 0.75, -1.65]} s={[1.2, 0.05, 0.28]} r={0.015}><Mat color="#f4efe6" rough={0.4} /></RBox>
      <Books p={[1.15, 0.775, -1.65]} n={5} />
      <Plant p={[1.95, 0.775, -1.65]} s={0.45} seed={4} />
      <Frame p={[-1.6, 0.85, BACK + 0.03]} art="cloud" />
      <Frame p={[-0.95, 0.95, BACK + 0.03]} w={0.35} h={0.45} art="heart" />
      <Plant p={[-2.15, FLOOR, 1.35]} s={1.1} seed={9} />
      {festive && (
        <>
          <MiniFir p={[2.0, FLOOR, 0.95]} s={0.72} />
          <Present p={[1.5, FLOOR, 1.5]} s={[0.32, 0.26, 0.32]} paper="#c8102e" ribbon="#f2c14e" rot={0.4} />
          <Present p={[2.4, FLOOR, 1.5]} s={[0.24, 0.2, 0.24]} paper="#1f6f3a" ribbon="#ffffff" rot={-0.3} />
          <Wreath p={[0, 0.95, BACK + 0.06]} s={0.85} />
          <FairyLights from={[-2.5, 1.32, BACK + 0.06]} to={[2.5, 1.32, BACK + 0.06]} n={22} />
          <Stocking p={[-1.2, 0.42, -1.56]} />
          <Stocking p={[1.2, 0.42, -1.56]} color="#1f6f3a" />
        </>
      )}
    </Corner>
  );
}

function Keyboard({ p }: { p: V3 }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) {
      o.position.set(-0.39 + c * 0.06, 0.02, -0.09 + r * 0.06);
      o.updateMatrix();
      m.setMatrixAt(i++, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group position={p}>
      <RBox p={[0, 0, 0]} s={[0.9, 0.03, 0.27]} r={0.012}><Mat color="#e5e7eb" metal={0.6} rough={0.3} /></RBox>
      <instancedMesh ref={ref} args={[undefined, undefined, 56]} castShadow>
        <boxGeometry args={[0.05, 0.018, 0.05]} />
        <Mat color="#f8fafc" rough={0.5} />
      </instancedMesh>
    </group>
  );
}

function Office({ day, festive }: P) {
  return (
    <Corner floor={tex.planks("#a77a52")} wall={tex.wallpaper("#cfe3f5", "stripe")} side={tex.wallpaper("#bcd6ee", "stripe")}>
      <Window p={[1.25, 0.45, BACK + 0.005]} day={day} festive={festive} curtain="#3b82f6" />
      <RBox p={[0, -0.6, 0.95]} s={[3.3, 0.07, 1.0]} r={0.025}><Mat map={tex.wood("#e1c39b")} rough={0.4} clearcoat={0.3} /></RBox>
      {[[-1.55, 0.55], [1.55, 0.55], [-1.55, 1.35], [1.55, 1.35]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, -0.82, z]} castShadow><cylinderGeometry args={[0.025, 0.025, 0.38, 10]} /><Mat color="#374151" metal={0.8} rough={0.3} /></mesh>
      ))}
      <group position={[-1.0, -0.565, 0.85]} rotation={[0, 0.55, 0]}>
        <RBox p={[0, 0.42, 0]} s={[1.05, 0.66, 0.05]} r={0.025}><Mat color="#111827" metal={0.5} rough={0.3} /></RBox>
        <mesh position={[0, 0.43, 0.027]}><planeGeometry args={[0.97, 0.58]} /><meshBasicMaterial map={tex.screen()} toneMapped={false} /></mesh>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.025, 0.035, 0.14, 10]} /><Mat color="#9ca3af" metal={0.8} rough={0.3} /></mesh>
        <RBox p={[0, 0, 0]} s={[0.34, 0.02, 0.2]} r={0.01}><Mat color="#9ca3af" metal={0.8} rough={0.3} /></RBox>
        <Glow p={[0, 0.43, 0.15]} size={1.4} color="#7aa7ff" opacity={0.35} />
        <pointLight position={[0, 0.45, 0.4]} color="#8ab4ff" intensity={1.6} distance={2.2} />
      </group>
      <Keyboard p={[0.05, -0.55, 0.78]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, -0.5645, 0.8]}><planeGeometry args={[1.66, 0.5]} /><LedMat scale={1.2} /></mesh>
      <RBox p={[0.2, -0.562, 0.8]} s={[1.6, 0.006, 0.44]} r={0.003} cast={false}><Mat color="#111827" rough={0.9} /></RBox>
      <group position={[-1.62, -0.565, 0.55]} rotation={[0, 1.05, 0]}>
        <RBox p={[0, 0.5, 0]} s={[0.42, 0.72, 0.04]} r={0.02}><Mat color="#111827" metal={0.5} rough={0.3} /></RBox>
        <mesh position={[0, 0.5, 0.022]}><planeGeometry args={[0.37, 0.66]} /><meshBasicMaterial map={tex.screen()} toneMapped={false} /></mesh>
        <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.02, 0.03, 0.15, 10]} /><Mat color="#9ca3af" metal={0.8} rough={0.3} /></mesh>
        <RBox p={[0, 0, 0]} s={[0.24, 0.02, 0.16]} r={0.01}><Mat color="#9ca3af" metal={0.8} rough={0.3} /></RBox>
      </group>
      <GamingPC p={[2.05, FLOOR, 0.25]} rot={[0, -0.35, 0]} />
      <Neon p={[-1.95, 0.92, -0.45]} text="</> code" color="#22d3ee" h={0.2} hang={0.32} />
      <RBox p={[0.72, -0.555, 0.82]} s={[0.09, 0.03, 0.14]} r={0.03}><Mat color="#f8fafc" rough={0.4} /></RBox>
      <Mug p={[1.15, -0.565, 1.15]} color="#ffb01f" steam />
      <group position={[1.42, -0.565, 0.7]}>
        <Lathe pts={[[0, 0], [0.06, 0], [0.06, 0.15], [0, 0.15]]}><Mat color="#334155" rough={0.4} /></Lathe>
        {["#ef4444", "#3b82f6", "#22c55e"].map((c, i) => <mesh key={c} position={[(i - 1) * 0.025, 0.2, 0]} rotation={[0, 0, (i - 1) * 0.15]}><cylinderGeometry args={[0.008, 0.008, 0.2, 6]} /><Mat color={c} /></mesh>)}
      </group>
      <group position={[1.45, -0.565, 1.15]} rotation={[0, -0.6, 0]}>
        <mesh><cylinderGeometry args={[0.1, 0.11, 0.03, 20]} /><Mat color="#f97316" rough={0.4} clearcoat={0.6} /></mesh>
        <mesh position={[0, 0.2, -0.05]} rotation={[-0.3, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 0.42, 6]} /><Mat color="#e5e7eb" metal={0.8} /></mesh>
        <mesh position={[0, 0.42, 0.06]} rotation={[0.9, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 0.3, 6]} /><Mat color="#e5e7eb" metal={0.8} /></mesh>
        <mesh position={[0, 0.5, 0.2]} rotation={[2.2, 0, 0]}><coneGeometry args={[0.09, 0.14, 20, 1, true]} /><meshStandardMaterial color="#f97316" side={THREE.DoubleSide} roughness={0.4} /></mesh>
        <Glow p={[0, 0.45, 0.24]} size={0.5} color="#fff2c6" opacity={0.6} />
        <pointLight position={[0, 0.4, 0.3]} color="#fff2c6" intensity={1.4} distance={1.6} />
      </group>
      <Plant p={[0.65, -0.565, 1.25]} s={0.42} seed={2} />
      {[0.55, 1.05].map((y, i) => (
        <group key={y}>
          <RBox p={[-1.55, y, -1.66]} s={[1.5, 0.05, 0.26]} r={0.015}><Mat color="#f4efe6" rough={0.4} /></RBox>
          <Books p={[-2.2 + i * 0.25, y + 0.025, -1.66]} n={6 - i * 2} />
        </group>
      ))}
      <Lathe p={[-0.95, 1.075, -1.66]} pts={[[0, 0], [0.06, 0], [0.04, 0.06], [0.02, 0.1], [0.07, 0.2], [0.075, 0.24], [0, 0.24]]}><Mat color="#f2c14e" metal={0.9} rough={0.2} /></Lathe>
      <group position={[0.05, 1.0, BACK + 0.02]}>
        <RBox p={[0, 0, 0]} s={[0.9, 0.55, 0.04]} r={0.015}><Mat color="#c9925a" rough={0.9} /></RBox>
        {([["#fde047", -0.25, 0.08, 0.1], ["#f9a8d4", 0.05, 0.1, -0.08], ["#86efac", 0.28, -0.08, 0.12], ["#93c5fd", -0.1, -0.12, -0.05]] as const).map(([c, x, y, r]) => (
          <mesh key={c} position={[x, y, 0.025]} rotation={[0, 0, r]}><planeGeometry args={[0.18, 0.18]} /><Mat color={c} rough={0.9} /></mesh>
        ))}
      </group>
      <WallClock p={[LEFT + 0.03, 0.8, 0.2]} rot={[0, Math.PI / 2, 0]} />
      <Plant p={[-2.15, FLOOR, -1.3]} s={1.3} seed={7} />
      {festive && (
        <>
          <MiniFir p={[2.15, FLOOR, -0.9]} s={0.8} />
          <Present p={[2.35, FLOOR, -0.2]} s={[0.3, 0.24, 0.3]} paper="#6d28d9" ribbon="#f2c14e" rot={0.4} />
          <Wreath p={[LEFT + 0.05, 0.85, 1.0]} s={0.8} />
          <FairyLights from={[-2.5, 1.33, BACK + 0.06]} to={[2.5, 1.33, BACK + 0.06]} n={22} />
        </>
      )}
    </Corner>
  );
}

function Coffee({ day, festive }: P) {
  return (
    <Corner floor={tex.tiles("#e9dcc8", "#5b4636")} wall={tex.wallpaper("#f4d7b5", "diamond")} side={tex.wallpaper("#ecc89f", "diamond")}>
      <Window p={[LEFT + 0.01, 0.4, 0.2]} rot={[0, Math.PI / 2, 0]} day={day} festive={festive} curtain="#b45309" />
      <RBox p={[0.9, -0.48, -1.42]} s={[3.4, 1.04, 0.66]} r={0.03}><Mat map={tex.wood("#6b3f26")} rough={0.5} /></RBox>
      {[-0.4, 0.45, 1.3, 2.15].map((x) => <RBox key={x} p={[x, -0.48, -1.08]} s={[0.78, 0.84, 0.03]} r={0.01}><Mat map={tex.wood("#7a4a2d")} rough={0.45} /></RBox>)}
      <RBox p={[0.9, 0.07, -1.42]} s={[3.5, 0.07, 0.74]} r={0.02}><Mat color="#f5f0ea" rough={0.15} clearcoat={1} /></RBox>
      <group position={[1.75, 0.105, -1.5]}>
        <RBox p={[0, 0.3, 0]} s={[0.8, 0.6, 0.5]} r={0.05}><Mat color="#d1d5db" metal={0.95} rough={0.18} /></RBox>
        <RBox p={[0, 0.62, 0]} s={[0.82, 0.04, 0.52]} r={0.015}><Mat color="#111827" rough={0.4} /></RBox>
        <mesh position={[0, 0.42, 0.26]}><planeGeometry args={[0.36, 0.1]} /><meshBasicMaterial color="#38d996" toneMapped={false} /></mesh>
        {[-0.2, 0.2].map((x) => (
          <group key={x} position={[x, 0.2, 0.3]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.08, 16]} /><Mat color="#111827" metal={0.6} rough={0.3} /></mesh>
            <mesh position={[0, -0.02, 0.14]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.014, 0.014, 0.2, 8]} /><Mat color="#111827" /></mesh>
          </group>
        ))}
        <RBox p={[0, 0.02, 0.2]} s={[0.66, 0.03, 0.2]} r={0.01}><Mat color="#9ca3af" metal={0.9} rough={0.25} /></RBox>
        <Mug p={[-0.2, 0.035, 0.28]} s={0.7} steam />
        {[0, 1, 2].map((i) => <Mug key={i} p={[0.25 - i * 0.02, 0.64 + i * 0.1, -0.05]} s={0.6} color={["#fde68a", "#fecaca", "#bfdbfe"][i]} />)}
      </group>
      <group position={[0.75, 0.105, -1.52]}>
        <RBox p={[0, 0.2, 0]} s={[0.26, 0.4, 0.3]} r={0.04}><Mat color="#1f2937" metal={0.4} rough={0.3} /></RBox>
        <Lathe p={[0, 0.4, 0]} pts={[[0.04, 0], [0.13, 0.22], [0.13, 0.24], [0, 0.24]]}><Mat color="#c7a17a" rough={0.1} transmission={0.6} opacity={0.6} /></Lathe>
        <mesh position={[0, 0.48, 0]}><sphereGeometry args={[0.08, 12, 8]} /><Mat color="#5b3418" rough={0.7} /></mesh>
      </group>
      {[-0.25, 0.1, 0.45].map((x, i) => (
        <group key={x} position={[x, 0.105, -1.55]}>
          <Lathe pts={[[0, 0], [0.09, 0], [0.09, 0.22], [0.06, 0.25], [0, 0.25]]}><Mat color="#ffffff" rough={0.05} transmission={0.8} opacity={0.5} /></Lathe>
          <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.08, 0.08, 0.15, 16]} /><Mat color={["#5b3418", "#a16207", "#fbbf24"][i]} rough={0.9} /></mesh>
          <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.065, 0.065, 0.04, 16]} /><Mat map={tex.wood("#a86d43")} rough={0.5} /></mesh>
        </group>
      ))}
      <Neon p={[-1.35, 0.2, BACK + 0.04]} text="coffee & code" color="#fb923c" h={0.16} />
      <group position={[-1.35, 0.72, BACK + 0.03]}>
        <RBox p={[0, 0, 0]} s={[1.1, 0.8, 0.05]} r={0.02}><Mat map={tex.wood("#8a5a35")} rough={0.6} /></RBox>
        <mesh position={[0, 0, 0.028]}><planeGeometry args={[0.98, 0.68]} /><meshStandardMaterial map={tex.label("Cloudi Café\nLatte · Mocha\nCocoa ☁", "#1f2b24", "#f7f1e1", 256, 180, "bold 26px system-ui, sans-serif")} roughness={0.95} /></mesh>
      </group>
      <Pendant p={[0.35, 0.85, -1.2]} day={day} />
      <Pendant p={[1.75, 0.95, -1.2]} day={day} len={0.5} color="#b45309" />
      <group position={[1.85, FLOOR, 0.85]}>
        <Lathe pts={[[0, 0], [0.28, 0], [0.28, 0.03], [0.04, 0.06], [0.03, 0.55], [0.4, 0.56], [0.4, 0.6], [0, 0.6]]}><Mat color="#f7f2ea" rough={0.25} clearcoat={0.8} /></Lathe>
        <Lathe p={[-0.12, 0.6, 0.05]} pts={[[0, 0], [0.14, 0], [0.16, 0.02], [0.14, 0.02], [0, 0.015]]}><Mat color="#ffffff" rough={0.2} /></Lathe>
        <mesh position={[-0.12, 0.66, 0.05]} rotation={[Math.PI / 2, 0, 0.4]}><torusGeometry args={[0.07, 0.035, 10, 20, Math.PI * 1.2]} /><Mat color="#d18b3c" rough={0.6} /></mesh>
        <Mug p={[0.15, 0.6, -0.05]} s={0.9} color="#fef3c7" steam />
      </group>
      <Plant p={[-2.15, FLOOR, -1.3]} s={1.2} seed={5} />
      {festive && (
        <>
          <MiniFir p={[-2.05, FLOOR, 1.25]} s={0.75} />
          <Present p={[-1.55, FLOOR, 1.5]} s={[0.3, 0.24, 0.3]} paper="#c8102e" ribbon="#f2c14e" rot={0.3} />
          <FairyLights from={[-0.6, 1.33, BACK + 0.06]} to={[2.6, 1.33, BACK + 0.06]} n={18} />
          <Wreath p={[LEFT + 0.05, 1.05, 1.2]} s={0.6} />
        </>
      )}
    </Corner>
  );
}

function Kettlebell({ p, c, s = 1 }: { p: V3; c: string; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.15, 0]} castShadow><sphereGeometry args={[0.16, 20, 14]} /><Mat color={c} rough={0.5} clearcoat={0.4} /></mesh>
      <mesh position={[0, 0.32, 0]}><torusGeometry args={[0.08, 0.025, 8, 18, Math.PI]} /><Mat color={c} rough={0.5} /></mesh>
    </group>
  );
}

function Fitness({ day, festive }: P) {
  return (
    <Corner floor={tex.tiles("#3b3f4a", "#33363f")} wall={tex.wallpaper("#c9f0e0", "stripe")} side={tex.wallpaper("#b4e6d0", "stripe")} trim="#e6fff5">
      <Window p={[LEFT + 0.01, 0.4, -0.2]} rot={[0, Math.PI / 2, 0]} day={day} festive={festive} curtain="#0d9488" />
      <RBox p={[0, -0.985, 0.25]} s={[1.6, 0.025, 2.6]} r={0.01}><Mat map={tex.fabric("#a78bfa")} rough={0.9} /></RBox>
      <mesh position={[-1.75, -0.86, 1.2]} rotation={[0, 0.3, Math.PI / 2]} castShadow><cylinderGeometry args={[0.13, 0.13, 0.9, 24]} /><Mat map={tex.fabric("#f472b6")} rough={0.9} /></mesh>
      <group position={[-1.1, 0.25, BACK + 0.03]}>
        <RBox p={[0, 0, 0]} s={[1.35, 1.9, 0.05]} r={0.03}><Mat color="#e5e7eb" metal={0.7} rough={0.3} /></RBox>
        <mesh position={[0, 0, 0.028]}><planeGeometry args={[1.25, 1.8]} /><Mat color="#dbeafe" metal={1} rough={0.04} /></mesh>
      </group>
      <group position={[1.6, FLOOR, -1.35]}>
        {[-0.62, 0.62].map((x) => <RBox key={x} p={[x, 0.4, 0]} s={[0.06, 0.8, 0.5]} r={0.01}><Mat color="#111827" metal={0.6} rough={0.4} /></RBox>)}
        {[0.25, 0.6].map((y, row) => (
          <group key={y}>
            <RBox p={[0, y - 0.05, 0]} s={[1.3, 0.04, 0.42]} r={0.01}><Mat color="#1f2937" metal={0.6} rough={0.4} /></RBox>
            {[-0.42, -0.14, 0.14, 0.42].map((x, i) => (
              <group key={x} position={[x, y + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh><cylinderGeometry args={[0.018, 0.018, 0.32, 8]} /><Mat color="#d1d5db" metal={0.9} rough={0.2} /></mesh>
                {[-0.12, 0.12].map((z) => <mesh key={z} position={[0, z, 0]} castShadow><cylinderGeometry args={[0.07 - row * 0.012, 0.07 - row * 0.012, 0.07, 6]} /><Mat color={["#ef4444", "#3b82f6", "#22c55e", "#f59e0b"][i]} rough={0.5} /></mesh>)}
              </group>
            ))}
          </group>
        ))}
      </group>
      <Kettlebell p={[1.6, FLOOR, 0.6]} c="#ef4444" />
      <Kettlebell p={[1.95, FLOOR, 0.85]} c="#111827" s={0.8} />
      <mesh position={[2.0, -0.55, -0.35]} castShadow><sphereGeometry args={[0.45, 32, 24]} /><Mat color="#2dd4bf" rough={0.25} clearcoat={1} /></mesh>
      <Lathe p={[1.25, FLOOR, 1.25]} pts={[[0, 0], [0.07, 0], [0.075, 0.25], [0.05, 0.3], [0.03, 0.33], [0.03, 0.36], [0, 0.36]]}><Mat color="#7dd3fc" rough={0.05} transmission={0.7} opacity={0.6} /></Lathe>
      <RBox p={[LEFT + 0.08, -0.3, -0.95]} s={[0.04, 0.6, 0.4]} r={0.01}><Mat map={tex.fabric("#fde68a")} rough={1} /></RBox>
      <group position={[1.4, 0.75, BACK + 0.02]}>
        <mesh><planeGeometry args={[0.8, 0.55]} /><meshStandardMaterial map={tex.label("STAY\nFLUFFY!", "#ff7a59", "#ffffff", 256, 176, "bold 44px system-ui, sans-serif")} roughness={0.8} /></mesh>
      </group>
      <WallClock p={[0.25, 1.0, BACK + 0.03]} />
      <HexPanels p={[1.75, 0.22, BACK + 0.03]} s={0.55} />
      <Plant p={[-2.15, FLOOR, 1.35]} s={1.1} seed={11} />
      {festive && (
        <>
          <MiniFir p={[-2.05, FLOOR, 0.2]} s={0.72} />
          <Wreath p={[0.25, 1.0, BACK + 0.06]} s={0.75} />
          <FairyLights from={[-2.5, 1.33, BACK + 0.06]} to={[2.5, 1.33, BACK + 0.06]} n={22} />
        </>
      )}
    </Corner>
  );
}

function Candle({ p, h = 0.22 }: { p: V3; h?: number }) {
  const flame = useRef<THREE.Group>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime + p[0] * 10;
    if (flame.current) { flame.current.scale.set(1, 1 + Math.sin(t * 13) * 0.12 + Math.sin(t * 7) * 0.08, 1); flame.current.rotation.z = Math.sin(t * 5) * 0.08; }
  });
  return (
    <group position={p}>
      <Lathe pts={[[0, 0], [0.07, 0], [0.08, 0.02], [0.03, 0.04], [0.03, 0.05], [0, 0.05]]}><Mat color="#d4af37" metal={0.9} rough={0.25} /></Lathe>
      <mesh position={[0, 0.05 + h / 2, 0]} castShadow><cylinderGeometry args={[0.028, 0.03, h, 14]} /><Mat color="#fff8e6" rough={0.6} /></mesh>
      <group ref={flame} position={[0, 0.08 + h, 0]}>
        <mesh scale={[0.6, 1.4, 0.6]}><sphereGeometry args={[0.025, 10, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
        <Glow p={[0, 0.02, 0]} size={0.35} color="#ffb347" opacity={0.9} />
      </group>
    </group>
  );
}

function Chair({ p, rot }: { p: V3; rot: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <RBox p={[0, -0.55, 0]} s={[0.62, 0.07, 0.6]} r={0.03}><Mat map={tex.wood("#8a5634")} rough={0.5} /></RBox>
      <RBox p={[0, -0.5, 0]} s={[0.56, 0.06, 0.54]} r={0.03}><Mat map={tex.fabric("#e9c46a")} rough={0.95} /></RBox>
      <RBox p={[0, -0.12, -0.28]} s={[0.62, 0.76, 0.06]} r={0.03}><Mat map={tex.wood("#8a5634")} rough={0.5} /></RBox>
      {[[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.24], [0.26, 0.24]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, -0.79, z]}><cylinderGeometry args={[0.025, 0.02, 0.42, 8]} /><Mat map={tex.wood("#8a5634")} /></mesh>)}
    </group>
  );
}

function Dining({ day, festive }: P) {
  const flame = useRef<THREE.PointLight>(null);
  useFrame((st) => { if (flame.current) flame.current.intensity = 1.4 + Math.sin(st.clock.elapsedTime * 13) * 0.2 + Math.sin(st.clock.elapsedTime * 7) * 0.15; });
  return (
    <Corner floor={tex.planks("#8f6240")} wall={tex.wallpaper("#f6dcc8", "diamond")} side={tex.wallpaper("#efcdb3", "diamond")}>
      <Window p={[LEFT + 0.01, 0.4, -0.3]} rot={[0, Math.PI / 2, 0]} day={day} festive={festive} curtain="#9f1239" />
      <RBox p={[0, -0.6, 0.95]} s={[3.1, 0.08, 1.15]} r={0.03}><Mat map={tex.wood("#a86d43")} rough={0.35} clearcoat={0.5} /></RBox>
      <RBox p={[0, -0.555, 0.95]} s={[2.9, 0.012, 0.5]} r={0.004}><Mat map={tex.fabric(festive ? "#c8102e" : "#f2e8d8")} rough={0.95} /></RBox>
      {[[-1.4, 0.5], [1.4, 0.5], [-1.4, 1.4], [1.4, 1.4]].map(([x, z]) => (
        <Lathe key={`${x}${z}`} p={[x, FLOOR, z]} pts={[[0, 0], [0.05, 0], [0.04, 0.1], [0.06, 0.18], [0.035, 0.3], [0.045, 0.36], [0.05, 0.36], [0, 0.36]]}><Mat map={tex.wood("#8a5634")} rough={0.5} /></Lathe>
      ))}
      <Lathe p={[0, -0.548, 0.82]} pts={[[0, 0], [0.22, 0], [0.27, 0.025], [0.25, 0.028], [0, 0.012]]}><Mat color="#ffffff" rough={0.15} clearcoat={1} /></Lathe>
      <Lathe p={[0, -0.535, 0.82]} pts={[[0, 0], [0.12, 0], [0.15, 0.07], [0.14, 0.07], [0, 0.01]]}><Mat color="#fef3c7" rough={0.2} clearcoat={1} /></Lathe>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.3) * 0.06, -0.48, 0.82 + Math.sin(i * 2.3) * 0.06]} rotation={[i, i * 2, 0]}><torusGeometry args={[0.03, 0.009, 6, 12]} /><Mat color="#f2b544" rough={0.6} /></mesh>)}
      <mesh position={[0.03, -0.465, 0.8]}><sphereGeometry args={[0.022, 8, 6]} /><Mat color="#16a34a" /></mesh>
      <Lathe p={[0.95, -0.548, 0.95]} pts={[[0, 0], [0.16, 0], [0.19, 0.02], [0, 0.01]]}><Mat color="#ffffff" rough={0.15} clearcoat={1} /></Lathe>
      {[[0.92, 0.9], [1.0, 1.0], [0.88, 1.02]].map(([x, z], i) => <mesh key={i} position={[x, -0.5, z]} castShadow><sphereGeometry args={[0.05, 12, 10]} /><Mat color={["#ef4444", "#84cc16", "#f97316"][i]} rough={0.4} clearcoat={0.6} /></mesh>)}
      {[-0.65, 0.55].map((x) => (
        <Lathe key={x} p={[x, -0.556, 1.05]} pts={[[0, 0], [0.05, 0], [0.01, 0.01], [0.008, 0.1], [0.05, 0.13], [0.055, 0.22], [0.05, 0.22], [0.045, 0.14], [0, 0.11]]}><Mat color="#ffffff" rough={0.02} transmission={0.9} opacity={0.4} /></Lathe>
      ))}
      <Candle p={[-1.05, -0.556, 0.85]} />
      <Candle p={[-1.25, -0.556, 1.0]} h={0.3} />
      <pointLight ref={flame} position={[-1.15, -0.1, 1.0]} color="#ffb35c" intensity={1.4} distance={3} />
      <Chair p={[-1.95, 0, 0.55]} rot={Math.PI / 2.4} />
      <Chair p={[1.95, 0, 0.55]} rot={-Math.PI / 2.4} />
      <Pendant p={[0, 1.0, 0.4]} day={day} len={0.42} color="#1f2937" />
      <RBox p={[1.6, -0.6, -1.5]} s={[1.6, 0.8, 0.5]} r={0.03}><Mat map={tex.wood("#7a4a2d")} rough={0.45} /></RBox>
      {[1.2, 2.0].map((x) => <RBox key={x} p={[x, -0.6, -1.24]} s={[0.74, 0.66, 0.03]} r={0.01}><Mat map={tex.wood("#8b5636")} rough={0.4} /></RBox>)}
      <Lathe p={[1.3, -0.2, -1.5]} pts={[[0, 0], [0.08, 0], [0.12, 0.1], [0.06, 0.25], [0.07, 0.3], [0, 0.3]]}><Mat color="#3b82f6" rough={0.15} clearcoat={1} /></Lathe>
      <Foliage p={[1.3, 0.2, -1.5]} radius={0.14} count={22} color="#22803f" seed={6} />
      {([[-0.07, 0.36, "#f472b6"], [0.06, 0.4, "#fbbf24"], [0, 0.46, "#fb7185"], [0.09, 0.33, "#c084fc"]] as const).map(([x, y, c], i) => (
        <mesh key={i} position={[1.3 + x, -0.2 + y, -1.42]}><sphereGeometry args={[0.05, 10, 8]} /><Mat color={c} rough={0.6} /></mesh>
      ))}
      <Frame p={[-0.9, 0.75, BACK + 0.03]} w={1.1} h={0.7} art="mount" />
      <Frame p={[1.6, 0.75, BACK + 0.03]} w={0.5} h={0.5} art="sun" />
      <Neon p={[-1.98, 0.78, BACK + 0.04]} text="bon appétit ♥" color="#f472b6" h={0.15} />
      <Plant p={[-2.15, FLOOR, -1.3]} s={1.2} seed={13} />
      {festive && (
        <>
          <MiniFir p={[-2.05, FLOOR, 1.25]} s={0.72} />
          <Wreath p={[-0.9, 0.75, BACK + 0.08]} s={0.7} />
          <FairyLights from={[-2.5, 1.33, BACK + 0.06]} to={[2.5, 1.33, BACK + 0.06]} n={22} />
          <mesh position={[0.45, -0.49, 0.75]}><sphereGeometry args={[0.06, 16, 12]} /><Mat color="#d9a441" metal={0.85} rough={0.15} clearcoat={1} /></mesh>
          <mesh position={[-0.45, -0.49, 0.72]}><sphereGeometry args={[0.05, 16, 12]} /><Mat color="#c8102e" metal={0.85} rough={0.15} clearcoat={1} /></mesh>
        </>
      )}
    </Corner>
  );
}

// --------------------------------------------------------------- garden
function Grass({ snow }: { snow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shader = useRef<{ uniforms: { uTime: { value: number } } } | null>(null);
  const N = 900;
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.018, 0.2, 3, 1);
    g.translate(0, 0.1, 0);
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = { value: 0 };
      shader.current = s as unknown as { uniforms: { uTime: { value: number } } };
      s.vertexShader = "uniform float uTime;\n" + s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vec4 ip = instanceMatrix[3]; float k = position.y*position.y*20.0; transformed.x += sin(uTime*2.0 + ip.x*2.5 + ip.z*1.7)*0.04*k; transformed.z += cos(uTime*1.6 + ip.x*1.3)*0.02*k;",
      );
    };
    return m;
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 2.5;
      o.position.set(Math.cos(a) * d, FLOOR, Math.sin(a) * d * 0.8);
      o.rotation.set((r() - 0.5) * 0.4, r() * 6.3, (r() - 0.5) * 0.4);
      o.scale.setScalar(0.6 + r() * 0.9);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set("#4f9d3a").offsetHSL((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.15));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((st) => { if (shader.current) shader.current.uniforms.uTime.value = st.clock.elapsedTime; });
  return <instancedMesh ref={ref} args={[geo, mat, N]} visible={!snow} />;
}

function Flower({ p, c, s = 1 }: { p: V3; c: string; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.008, 0.01, 0.34, 5]} /><Mat color="#15803d" /></mesh>
      <mesh position={[0.05, 0.12, 0]} rotation={[0, 0, -0.9]} scale={[1, 0.4, 0.6]}><sphereGeometry args={[0.04, 8, 6]} /><Mat color="#16a34a" /></mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return <mesh key={i} position={[Math.cos(a) * 0.045, 0.35, Math.sin(a) * 0.045]} rotation={[0, -a, 0.3]} scale={[1, 0.35, 0.7]}><sphereGeometry args={[0.04, 10, 8]} /><Mat color={c} rough={0.5} /></mesh>;
      })}
      <mesh position={[0, 0.36, 0]}><sphereGeometry args={[0.025, 10, 8]} /><Mat color="#fde047" rough={0.6} /></mesh>
    </group>
  );
}

function Butterfly({ seed, color }: { seed: number; color: string }) {
  const g = useRef<THREE.Group>(null);
  const l = useRef<THREE.Mesh>(null);
  const r = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime * 0.5 + seed;
    if (g.current) {
      g.current.position.set(Math.sin(t) * 1.8, 0.3 + Math.sin(t * 2.3) * 0.35, Math.cos(t * 0.8) * 1.1);
      g.current.rotation.y = -t + Math.PI / 2;
    }
    const f = Math.sin(st.clock.elapsedTime * 18 + seed) * 0.9;
    if (l.current) l.current.rotation.y = f;
    if (r.current) r.current.rotation.y = Math.PI - f;
  });
  return (
    <group ref={g} scale={0.6}>
      <mesh ref={l}><circleGeometry args={[0.08, 12, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} /></mesh>
      <mesh ref={r}><circleGeometry args={[0.08, 12, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

function Snowman({ p }: { p: V3 }) {
  const arm = useRef<THREE.Group>(null);
  useFrame((st) => { if (arm.current) arm.current.rotation.z = -0.9 + Math.sin(st.clock.elapsedTime * 2.2) * 0.25; });
  const snow = <Mat color="#f4f7ff" rough={0.95} />;
  const knit = tex.knit("#b3122e", "#f3efe6");
  return (
    <group position={p} scale={0.75}>
      <mesh position={[0, 0.32, 0]} castShadow>{snow}<sphereGeometry args={[0.36, 32, 24]} /></mesh>
      <mesh position={[0, 0.78, 0]} castShadow>{snow}<sphereGeometry args={[0.26, 32, 24]} /></mesh>
      <mesh position={[0, 1.13, 0]} castShadow>{snow}<sphereGeometry args={[0.19, 32, 24]} /></mesh>
      {[-0.07, 0.07].map((x) => <mesh key={x} position={[x, 1.18, 0.17]}><sphereGeometry args={[0.022, 8, 6]} /><Mat color="#111" /></mesh>)}
      <mesh position={[0, 1.12, 0.22]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.03, 0.16, 10]} /><Mat color="#f97316" /></mesh>
      {[0.85, 0.72].map((y) => <mesh key={y} position={[0, y, 0.25]}><sphereGeometry args={[0.025, 8, 6]} /><Mat color="#111" /></mesh>)}
      <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.05, 10, 24]} /><Mat map={knit} color="#ffffff" rough={0.9} /></mesh>
      <RBox p={[0.12, 0.85, 0.18]} s={[0.1, 0.22, 0.04]} r={0.02} rot={[0.2, 0, 0.2]}><Mat map={knit} color="#ffffff" /></RBox>
      <mesh position={[0, 1.3, 0]}><cylinderGeometry args={[0.2, 0.2, 0.025, 20]} /><Mat color="#111827" /></mesh>
      <mesh position={[0, 1.42, 0]}><cylinderGeometry args={[0.12, 0.13, 0.22, 20]} /><Mat color="#111827" rough={0.5} /></mesh>
      <mesh position={[0, 1.33, 0]}><cylinderGeometry args={[0.132, 0.132, 0.04, 20]} /><Mat color="#c8102e" /></mesh>
      <group ref={arm} position={[0.24, 0.8, 0]}><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.012, 0.018, 0.5, 6]} /><Mat color="#5a3a22" /></mesh></group>
      <group position={[-0.24, 0.8, 0]} rotation={[0, 0, 2.2]}><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.012, 0.018, 0.5, 6]} /><Mat color="#5a3a22" /></mesh></group>
    </group>
  );
}

/** Wooden garden bench Cloudi sits on in the evenings. */
function Bench({ p, snow }: { p: V3; snow: boolean }) {
  const wood = <Mat map={tex.wood("#9a6332")} rough={0.65} />;
  return (
    <group position={p}>
      {[-0.08, 0.08].map((z) => <RBox key={z} p={[0, 0.42, z]} s={[1.85, 0.06, 0.13]} r={0.02}>{wood}</RBox>)}
      {[0.62, 0.78, 0.94].map((y) => <RBox key={y} p={[0, y, -0.2]} s={[1.85, 0.11, 0.04]} r={0.015}>{wood}</RBox>)}
      {[-0.85, 0.85].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RBox p={[0, 0.21, 0.08]} s={[0.07, 0.42, 0.07]} r={0.01}><Mat color="#2b2b30" metal={0.7} rough={0.4} /></RBox>
          <RBox p={[0, 0.5, -0.2]} s={[0.07, 1, 0.07]} r={0.01}><Mat color="#2b2b30" metal={0.7} rough={0.4} /></RBox>
          <RBox p={[0, 0.56, -0.05]} s={[0.07, 0.05, 0.36]} r={0.01}><Mat color="#2b2b30" metal={0.7} rough={0.4} /></RBox>
        </group>
      ))}
      {snow && <RBox p={[0, 1.02, -0.2]} s={[1.8, 0.05, 0.08]} r={0.025}><Mat color="#ffffff" rough={1} /></RBox>}
    </group>
  );
}

function Garden({ day, festive }: P) {
  const night = 1 - day;
  const winter = [11, 0, 1].includes(new Date().getMonth());
  return (
    <group>
      <mesh position={[0, -1.2, 0]} scale={[1, 1, 0.8]} castShadow receiveShadow>
        <cylinderGeometry args={[2.75, 2.45, 0.42, 48]} />
        <Mat color="#7a4b2a" rough={1} />
      </mesh>
      <mesh position={[0, -1.8, 0]} scale={[1, 1, 0.8]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[2.4, 0.8, 32]} /><Mat color="#5b3a22" rough={1} /></mesh>
      <mesh position={[0, FLOOR - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]} receiveShadow>
        <circleGeometry args={[2.78, 64]} />
        <Mat color={festive ? "#eef3ff" : "#5fae4f"} rough={1} />
      </mesh>
      <Grass snow={festive} />
      {[[-0.3, 1.5], [0.25, 1.15], [-0.15, 0.75]].map(([x, z], i) => (
        <mesh key={i} position={[x, FLOOR + 0.02, z]} scale={[1, 0.25, 0.8]} receiveShadow><sphereGeometry args={[0.2, 16, 8]} /><Mat color="#a8a29e" rough={0.9} /></mesh>
      ))}
      {Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI * (1.12 + i * 0.065);
        const x = Math.cos(a) * 2.45, z = Math.sin(a) * 2.45 * 0.8;
        return (
          <group key={i} position={[x, FLOOR, z]} rotation={[0, -a - Math.PI / 2, 0]}>
            <RBox p={[0, 0.32, 0]} s={[0.12, 0.64, 0.04]} r={0.015}><Mat color="#f7f3ec" rough={0.5} /></RBox>
            <mesh position={[0, 0.66, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.085, 0.085, 0.04]} /><Mat color="#f7f3ec" rough={0.5} /></mesh>
          </group>
        );
      })}
      <Lathe p={[-1.75, FLOOR, -0.95]} pts={[[0, 0], [0.2, 0], [0.13, 0.15], [0.1, 0.9], [0.08, 1.3], [0, 1.3]]}><Mat map={tex.wood("#6b4226")} color="#ffffff" rough={0.9} /></Lathe>
      <Foliage p={[-1.75, 0.6, -0.95]} radius={0.62} count={120} color={festive ? "#2f6b3a" : "#47a84f"} seed={21} />
      <Foliage p={[-2.1, 0.35, -0.7]} radius={0.4} count={60} color={festive ? "#2f6b3a" : "#3f9c4f"} seed={22} />
      <Foliage p={[-1.35, 0.4, -0.85]} radius={0.42} count={60} color={festive ? "#2f6b3a" : "#52b45a"} seed={23} />
      {!festive && ([[-1.6, 0.75, -0.45], [-1.95, 0.55, -0.4], [-1.4, 0.35, -0.5]] as V3[]).map((q, i) => <mesh key={i} position={q}><sphereGeometry args={[0.055, 12, 10]} /><Mat color="#ef4444" rough={0.3} clearcoat={1} /></mesh>)}
      <RBox p={[1.75, -0.88, 0.55]} s={[1.3, 0.26, 0.55]} r={0.04}><Mat map={tex.wood("#8b5a2b")} rough={0.6} /></RBox>
      <mesh position={[1.75, -0.745, 0.55]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.2, 0.45]} /><Mat color="#4a2f1b" rough={1} /></mesh>
      {["#f472b6", "#fb7185", "#c084fc", "#facc15", "#60a5fa", "#f97316"].map((c, i) => <Flower key={c} p={[1.25 + i * 0.2, -0.75, 0.45 + (i % 2) * 0.2]} c={c} s={festive ? 0.7 : 1} />)}
      <Bench p={[0.05, FLOOR, -0.62]} snow={festive} />
      {(night > 0.3 || festive) && (
        <>
          <FairyLights from={[-0.95, 0.55, -0.72]} to={[1.05, 0.55, -0.72]} n={14} sag={0.16} />
          <pointLight position={[0, 0.4, -0.2]} color="#ffd59a" intensity={0.8 + night} distance={3} decay={1.6} />
        </>
      )}
      {winter && !festive && <Particles box={[-2.8, 2.8, -1, 2.4, -2, 2]} count={60} color="#ffffff" size={0.045} velocity={[0, -0.25, 0]} wobble={0.08} additive={false} opacity={0.8} />}
      <group position={[1.9, FLOOR, -1.05]}>
        <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.03, 0.04, 1.4, 8]} /><Mat color="#1f2937" metal={0.7} rough={0.4} /></mesh>
        <RBox p={[0, 1.52, 0]} s={[0.2, 0.26, 0.2]} r={0.02}><meshStandardMaterial color="#fff3cf" emissive="#ffcf70" emissiveIntensity={0.6 + night * 1.6} roughness={0.4} /></RBox>
        <mesh position={[0, 1.7, 0]}><coneGeometry args={[0.16, 0.12, 4]} /><Mat color="#1f2937" metal={0.7} /></mesh>
        <Glow p={[0, 1.52, 0]} size={1.2} color="#ffcf70" opacity={0.25 + night * 0.6} />
        <pointLight position={[0, 1.5, 0.2]} color="#ffcf70" intensity={0.6 + night * 3} distance={3.5} decay={1.5} />
      </group>
      <group position={[-1.4, FLOOR, 1.15]}>
        <Lathe pts={[[0, 0], [0.16, 0], [0.06, 0.06], [0.05, 0.42], [0.25, 0.48], [0.27, 0.54], [0.22, 0.54], [0, 0.5]]}><Mat color="#d6d3d1" rough={0.8} /></Lathe>
        <mesh position={[0, 0.53, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.21, 24]} /><Mat color={festive ? "#e0f2fe" : "#7dd3fc"} rough={0.05} metal={0.3} /></mesh>
      </group>
      {day > 0.35 && !festive && <><Butterfly seed={0} color="#f472b6" /><Butterfly seed={2.5} color="#facc15" /></>}
      {night > 0.6 && !festive && <Particles box={[-2.3, 2.3, -0.8, 0.9, -1.6, 1.6]} count={26} color="#d9f99d" size={0.08} velocity={[0, 0, 0]} wobble={0.25} twinkle />}
      {festive && (
        <>
          <Particles box={[-2.8, 2.8, -1, 2.4, -2, 2]} count={170} color="#ffffff" size={0.06} velocity={[0, -0.35, 0]} wobble={0.08} additive={false} opacity={0.95} />
          <Snowman p={[-1.95, FLOOR, 0.5]} />
          <MiniFir p={[1.15, FLOOR, -1.45]} s={0.75} />
          <Present p={[0.6, FLOOR, -1.35]} s={[0.28, 0.22, 0.28]} paper="#c8102e" ribbon="#f2c14e" rot={0.3} />
          <FairyLights from={[-2.2, -0.32, -0.9]} to={[-0.5, -0.32, -1.92]} n={12} sag={0.1} />
        </>
      )}
    </group>
  );
}

// ------------------------------------------------------------- living
function Fireplace({ p }: { p: V3 }) {
  const fire = useRef<THREE.PointLight>(null);
  const flames = useRef<THREE.Group>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (fire.current) fire.current.intensity = 2.6 + Math.sin(t * 11) * 0.5 + Math.sin(t * 5.3) * 0.4;
    flames.current?.children.forEach((c, i) => { c.scale.set(1 + Math.sin(t * 9 + i) * 0.08, 0.8 + Math.abs(Math.sin(t * 6 + i * 2)) * 0.5, 1); c.rotation.z = Math.sin(t * 4 + i) * 0.1; });
  });
  return (
    <group position={p} rotation={[0, Math.PI / 2, 0]}>
      <RBox p={[0, 0, 0]} s={[1.6, 1.5, 0.42]} r={0.03}><Mat map={tex.bricks()} rough={0.95} /></RBox>
      <RBox p={[0, 0.8, 0.05]} s={[1.85, 0.1, 0.56]} r={0.025}><Mat map={tex.wood("#5b3a22")} rough={0.5} /></RBox>
      <RBox p={[0, -0.22, 0.17]} s={[0.95, 0.8, 0.12]} r={0.05}><Mat color="#140b07" rough={1} /></RBox>
      {[-0.15, 0.12].map((x, i) => <mesh key={x} position={[x, -0.55, 0.26]} rotation={[0, 0.4 - i, Math.PI / 2]}><cylinderGeometry args={[0.05, 0.05, 0.55, 10]} /><Mat map={tex.wood("#6b4226")} rough={0.9} /></mesh>)}
      <group ref={flames} position={[0, -0.48, 0.27]}>
        {[-0.16, 0, 0.16].map((x, i) => (
          <mesh key={x} position={[x, 0.14, 0]}>
            <coneGeometry args={[0.1 - i * 0.01, 0.36 + (i === 1 ? 0.08 : 0), 12]} />
            <meshBasicMaterial color={i === 1 ? "#ffd166" : "#ff7a1f"} transparent opacity={0.92} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <Glow p={[0, -0.35, 0.35]} size={1.3} color="#ff8a3d" opacity={0.7} />
      <Particles box={[-0.3, 0.3, -0.5, 0.25, 0.22, 0.3]} count={14} color="#ffb347" size={0.035} velocity={[0, 0.35, 0]} wobble={0.08} />
      <pointLight ref={fire} position={[0, -0.3, 0.7]} color="#ff8a3d" intensity={2.6} distance={5} />
    </group>
  );
}

function Living({ day, festive }: P) {
  const screen = useRef<THREE.ShaderMaterial>(null);
  useFrame((st) => { if (screen.current) screen.current.uniforms.uTime.value = st.clock.elapsedTime; });
  const kernels = useMemo(() => Array.from({ length: 22 }, (_, i) => [Math.cos(i * 2.4) * 0.09 * ((i % 4) / 4 + 0.4), 0.09 + (i % 5) * 0.012, Math.sin(i * 2.4) * 0.09 * ((i % 4) / 4 + 0.4)] as V3), []);
  const tvUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  return (
    <Corner floor={tex.planks("#8a6043")} wall={tex.wallpaper("#e8d9c4", "stripe")} side={tex.wallpaper("#dccab1", "stripe")}>
      <Fireplace p={[LEFT + 0.21, -0.25, 0.35]} />
      <Window p={[1.35, 0.45, BACK + 0.005]} day={day} festive={festive} curtain="#7c3aed" />
      <RBox p={[0, -0.78, -0.85]} s={[3.0, 0.44, 1.1]} r={0.08}><Mat map={tex.fabric("#4f6bd8")} rough={0.95} /></RBox>
      {[-0.98, 0, 0.98].map((x) => <RBox key={x} p={[x, -0.48, -0.75]} s={[0.96, 0.2, 0.95]} r={0.08}><Mat map={tex.fabric("#5a77e3")} rough={0.95} /></RBox>)}
      {[-0.98, 0, 0.98].map((x) => <RBox key={x} p={[x, -0.1, -1.25]} s={[0.96, 0.62, 0.26]} r={0.1}><Mat map={tex.fabric("#5a77e3")} rough={0.95} /></RBox>)}
      {[-1.6, 1.6].map((x) => <RBox key={x} p={[x, -0.45, -0.85]} s={[0.3, 0.72, 1.1]} r={0.1}><Mat map={tex.fabric("#4561c9")} rough={0.95} /></RBox>)}
      <RBox p={[-1.15, -0.22, -1.0]} s={[0.42, 0.42, 0.14]} r={0.07} rot={[0.15, 0.2, 0.1]}><Mat map={tex.fabric("#fbbf24")} rough={1} /></RBox>
      <RBox p={[1.15, -0.22, -1.0]} s={[0.42, 0.42, 0.14]} r={0.07} rot={[0.15, -0.2, -0.1]}><Mat map={tex.fabric("#f472b6")} rough={1} /></RBox>
      <RBox p={[1.6, -0.06, -0.6]} s={[0.36, 0.06, 0.9]} r={0.03} rot={[0, 0, -0.1]}><Mat map={tex.knit("#ef4444", "#fff7ed")} color="#ffffff" rough={1} /></RBox>
      <group position={[2.0, FLOOR, 1.0]} rotation={[0, -1.1, 0]}>
        <RBox p={[0, 0.28, 0]} s={[1.3, 0.56, 0.45]} r={0.03}><Mat map={tex.wood("#3f2a1d")} rough={0.5} /></RBox>
        <RBox p={[0, 0.98, 0]} s={[1.35, 0.8, 0.06]} r={0.03}><Mat color="#0b0f19" metal={0.5} rough={0.3} /></RBox>
        <mesh position={[0, 0.98, 0.032]}>
          <planeGeometry args={[1.25, 0.7]} />
          <shaderMaterial
            ref={screen}
            toneMapped={false}
            uniforms={tvUniforms}
            vertexShader="varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }"
            fragmentShader={`varying vec2 vUv; uniform float uTime;
              void main(){ vec3 sky = mix(vec3(0.98,0.6,0.35), vec3(0.3,0.45,0.95), vUv.y);
                float hill = 0.3 + 0.08*sin(vUv.x*8.0 + uTime*0.6);
                vec3 c = mix(vec3(0.2,0.55,0.3), sky, smoothstep(hill, hill+0.01, vUv.y));
                vec2 cp = vec2(fract(uTime*0.08)*1.4-0.2, 0.62 + 0.04*sin(uTime*2.0));
                float cl = smoothstep(0.09, 0.08, length((vUv-cp)*vec2(1.0,1.6))) + smoothstep(0.07,0.06,length((vUv-cp-vec2(0.07,0.02))*vec2(1.0,1.6)));
                c = mix(c, vec3(1.0), clamp(cl,0.0,1.0));
                gl_FragColor = vec4(c*(0.9+0.1*sin(uTime*30.0+vUv.y*200.0)),1.0); }`}
          />
        </mesh>
        <Glow p={[0, 0.98, 0.25]} size={1.8} color="#8ab4ff" opacity={0.35} />
        {[-0.78, 0.78].map((x) => (
          <group key={x} position={[x, 0.86, 0.05]}>
            <mesh><boxGeometry args={[0.05, 0.6, 0.05]} /><Mat color="#111827" /></mesh>
            <mesh position={[0, 0, 0.027]}><planeGeometry args={[0.03, 0.56]} /><LedMat scale={0.6} off={x} /></mesh>
          </group>
        ))}
        <RBox p={[-0.35, 0.6, 0.05]} s={[0.36, 0.07, 0.26]} r={0.02}><Mat color="#f8fafc" rough={0.3} /></RBox>
        <mesh position={[-0.35, 0.6, 0.181]}><planeGeometry args={[0.3, 0.01]} /><meshBasicMaterial color="#38bdf8" toneMapped={false} /></mesh>
        <pointLight position={[0, 1.0, 0.6]} color="#9db8ff" intensity={1.8} distance={3} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.006, 0.55]} receiveShadow><planeGeometry args={[3.2, 1.9]} /><Mat map={tex.rug("#e9c46a", "#c2410c", "#fff7ed")} rough={1} /></mesh>
      <RBox p={[0, -0.7, 1.15]} s={[1.3, 0.07, 0.65]} r={0.03}><Mat map={tex.wood("#c08a5a")} rough={0.35} clearcoat={0.5} /></RBox>
      {[[-0.55, 0.9], [0.55, 0.9], [-0.55, 1.4], [0.55, 1.4]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, -0.86, z]}><cylinderGeometry args={[0.025, 0.02, 0.28, 8]} /><Mat map={tex.wood("#9a6a40")} /></mesh>)}
      <group position={[0.25, -0.665, 1.1]}>
        <Lathe pts={[[0, 0], [0.08, 0], [0.16, 0.1], [0.15, 0.1], [0, 0.01]]}><Mat color="#dc2626" rough={0.4} /></Lathe>
        {kernels.map((q, i) => <mesh key={i} position={q}><sphereGeometry args={[0.025, 8, 6]} /><Mat color="#fff7d6" rough={0.9} /></mesh>)}
      </group>
      <RBox p={[-0.3, -0.655, 1.25]} s={[0.07, 0.025, 0.2]} r={0.012} rot={[0, 0.5, 0]}><Mat color="#1f2937" rough={0.4} /></RBox>
      <Lamp p={[2.25, FLOOR, -1.4]} day={day} s={1.6} />
      <WallClock p={[0.0, 0.95, BACK + 0.03]} />
      <HexPanels p={[-1.45, 0.82, BACK + 0.03]} s={0.62} />
      <Plant p={[-2.15, FLOOR, 1.45]} s={1.1} seed={17} />
      {festive && (
        <>
          <MiniFir p={[-1.95, FLOOR, -1.35]} s={0.85} />
          <Present p={[-1.45, FLOOR, 1.05]} s={[0.32, 0.26, 0.32]} paper="#c8102e" ribbon="#f2c14e" rot={0.4} />
          <Present p={[-1.2, FLOOR, 1.4]} s={[0.24, 0.2, 0.24]} paper="#1f6f3a" ribbon="#ffffff" rot={-0.3} />
          {[-0.15, 0.35, 0.85].map((z, i) => <group key={z} position={[LEFT + 0.5, 0.36, z]} rotation={[0, Math.PI / 2, 0]}><Stocking p={[0, 0, 0]} color={i % 2 ? "#1f6f3a" : "#c8102e"} /></group>)}
          <FairyLights from={[LEFT + 0.08, 1.33, -1.75]} to={[LEFT + 0.08, 1.33, 1.8]} n={20} />
          <FairyLights from={[-2.5, 1.33, BACK + 0.06]} to={[2.5, 1.33, BACK + 0.06]} n={22} />
          <Wreath p={[0.0, 0.95, BACK + 0.07]} s={0.75} />
        </>
      )}
    </Corner>
  );
}

export default function RoomSet({ room, day, festive, activity }: { room: Room; day: number; festive: boolean; activity: Activity }) {
  const p = { day, festive, activity };
  switch (room) {
    case "bedroom": return <Bedroom {...p} />;
    case "office": return <Office {...p} />;
    case "coffee": return <Coffee {...p} />;
    case "fitness": return <Fitness {...p} />;
    case "dining": return <Dining {...p} />;
    case "garden": return <Garden {...p} />;
    case "living": return <Living {...p} />;
  }
}

/** Light levels per room: warmer and dimmer at night. */
export function roomLight(room: Room, day: number) {
  const outside = room === "garden";
  return {
    ambient: outside ? 0.25 + day * 0.45 : 0.3 + day * 0.25,
    key: outside ? 0.5 + day * 1.8 : 0.7 + day * 1.0,
    keyColor: day > 0.5 ? "#fff4e0" : "#aeb9ff",
    env: 0.35 + day * 0.5,
  };
}
