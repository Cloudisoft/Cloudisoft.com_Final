import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Bulbs } from "./Cottage3D";
import { firTexture } from "./fir";

/* A slim pine garland draped in scallops along the top of the hero, with a
   string of fairy lights wound around it and a velvet bow at each hanging
   point. It hangs just below the header and sways a touch with the cursor's
   "wind". */

const rand = (() => { let s = 99; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const HEADER_PX = 64, SAG_PX = 30, THICK = 0.075;

export default function Garland({ wind }: { wind: React.MutableRefObject<number> }) {
  const { viewport, size } = useThree();
  const vw = viewport.width, vh = viewport.height;
  const k = vh / size.height; // world units per CSS px
  const group = useRef<THREE.Group>(null);
  const cards = useRef<THREE.InstancedMesh>(null);
  const fir = useMemo(() => firTexture(18), []);
  const cardGeo = useMemo(() => { const g = new THREE.PlaneGeometry(1, 0.5); g.translate(0.5, 0, 0); return g; }, []);
  useEffect(() => () => { fir.dispose(); cardGeo.dispose(); }, [fir, cardGeo]);

  const { curve, joints, length, count } = useMemo(() => {
    const top = vh / 2 - HEADER_PX * k, sag = SAG_PX * k;
    const swags = Math.max(3, Math.round(size.width / 270));
    const x0 = -vw / 2 - 0.2, span = (vw + 0.4) / swags;
    const pts: THREE.Vector3[] = [];
    const joints: [number, number, number][] = [];
    for (let i = 0; i < swags; i++) {
      joints.push([x0 + i * span, top + 0.02, 0.3]);
      for (let j = 0; j < 14; j++) {
        const t = j / 14;
        pts.push(new THREE.Vector3(x0 + (i + t) * span, top - sag * Math.sin(Math.PI * t), 0.3));
      }
    }
    pts.push(new THREE.Vector3(x0 + swags * span, top, 0.3));
    joints.push([x0 + swags * span, top + 0.02, 0.3]);
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const length = curve.getLength();
    return { curve, joints, length, count: Math.round(length * 150) };
  }, [vw, vh, k, size.width]);

  // needle cards radiating from the garland's core
  useEffect(() => {
    const m = cards.current;
    if (!m) return;
    const o = new THREE.Object3D(), p = new THREE.Vector3(), tan = new THREE.Vector3(), dir = new THREE.Vector3();
    const col = new THREE.Color(), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), spin = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const u = rand();
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tan);
      const a = rand() * Math.PI * 2;
      const n = new THREE.Vector3(-tan.y, tan.x, 0).normalize();
      dir.copy(n).multiplyScalar(Math.cos(a)).add(new THREE.Vector3(0, 0, Math.sin(a))).addScaledVector(tan, (rand() - 0.5) * 1.2).normalize();
      q.setFromUnitVectors(X, dir);
      spin.setFromAxisAngle(dir, rand() * Math.PI);
      o.quaternion.copy(spin.multiply(q));
      o.position.copy(p).addScaledVector(dir, 0.01);
      const s = THICK * (1.1 + rand() * 0.7);
      o.scale.set(s, s * (1.0 + rand() * 0.5), 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      const v = 0.6 + rand() * 0.45;
      m.setColorAt(i, col.setRGB(v * 0.92, v, v * 0.9));
    }
    m.count = count;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [curve, count]);

  // fairy lights wound around the garland in a loose spiral
  const lights = useMemo(() => {
    const n = Math.round(length * 9), turns = length / 0.45;
    const p = new THREE.Vector3(), tan = new THREE.Vector3();
    return Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1), th = u * turns * Math.PI * 2;
      curve.getPointAt(u, p); curve.getTangentAt(u, tan);
      const nx = -tan.y, ny = tan.x, r = THICK * 1.6;
      // keep the bulbs on the front half of the spiral so the needles never hide them
      const c = Math.cos(th), sn = Math.abs(Math.sin(th)) * 0.8 + 0.4;
      return [p.x + nx * c * r, p.y + ny * c * r, p.z + sn * r] as [number, number, number];
    });
  }, [curve, length]);

  useFrame((s) => {
    if (!group.current) return;
    const t = s.clock.elapsedTime;
    group.current.rotation.z += ((Math.sin(t * 0.6) * 0.002 + wind.current * 0.0015) - group.current.rotation.z) * 0.05;
    group.current.position.y = Math.sin(t * 0.9) * 0.008;
  });

  const MAX = 4000;
  return (
    <group ref={group}>
      {/* dark evergreen core so the swag reads full, not spiky */}
      <mesh>
        <tubeGeometry args={[curve, 220, THICK * 0.55, 8, false]} />
        <meshStandardMaterial color="#0c2a17" roughness={1} envMapIntensity={0.2} />
      </mesh>
      <instancedMesh ref={cards} args={[cardGeo, undefined, MAX]} frustumCulled={false}>
        <meshStandardMaterial map={fir} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.9} envMapIntensity={0.4} />
      </instancedMesh>
      <Bulbs points={lights} size={230} />
      {joints.map((j, i) => (
        <group key={i} position={j} scale={0.75}>
          <mesh position={[-0.07, 0, 0]} rotation={[0, 0, 0.5]} scale={[1, 0.62, 0.55]}><torusGeometry args={[0.06, 0.026, 10, 22]} /><meshStandardMaterial color="#b3122e" roughness={0.55} /></mesh>
          <mesh position={[0.07, 0, 0]} rotation={[0, 0, -0.5]} scale={[1, 0.62, 0.55]}><torusGeometry args={[0.06, 0.026, 10, 22]} /><meshStandardMaterial color="#b3122e" roughness={0.55} /></mesh>
          <mesh position={[-0.035, -0.09, 0]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.035, 0.13, 0.012]} /><meshStandardMaterial color="#a00f28" roughness={0.6} /></mesh>
          <mesh position={[0.035, -0.09, 0]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.035, 0.13, 0.012]} /><meshStandardMaterial color="#a00f28" roughness={0.6} /></mesh>
          <mesh><sphereGeometry args={[0.03, 12, 12]} /><meshStandardMaterial color="#d9a441" metalness={0.9} roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  );
}
