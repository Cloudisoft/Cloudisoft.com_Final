import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function CloudCharacter() {
  const group = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const gold = "#ffbf45";
  useFrame((state, delta) => {
    if (group.current) {
      group.current.position.y = 1.42 + Math.sin(state.clock.elapsedTime * 1.25) * 0.045;
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, Math.sin(state.clock.elapsedTime * 0.35) * 0.08, 2, delta);
    }
    if (head.current) head.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.7) * 0.018;
  });
  const puffs = useMemo(() => [
    [-0.42, 0.02, 0, 0.48], [0.42, 0.02, 0, 0.48], [0, 0.28, -0.02, 0.53],
    [-0.18, -0.3, 0.02, 0.48], [0.2, -0.3, 0.02, 0.48], [0, -0.04, 0.22, 0.57],
  ] as const, []);
  return (
    <group ref={group}>
      <group ref={head}>
        {puffs.map(([x,y,z,r], i) => <mesh key={i} position={[x,y,z]} castShadow receiveShadow><sphereGeometry args={[r, 32, 24]} /><meshStandardMaterial color="#fffaf2" roughness={0.88} /></mesh>)}
        <mesh position={[0, 0.02, 0.49]} scale={[0.74,0.65,0.32]} castShadow><sphereGeometry args={[1,40,32]} /><meshStandardMaterial color="#fffdf9" roughness={0.78} /></mesh>
        {[-0.28,0.28].map((x,i) => <group key={i} position={[x,0.02,0.79]}>
          <mesh scale={[0.18,0.22,0.075]}><sphereGeometry args={[1,32,24]} /><meshStandardMaterial color="#4c241a" roughness={0.18} /></mesh>
          <mesh position={[0.035,0.065,0.064]} scale={[0.055,0.07,0.025]}><sphereGeometry args={[1,20,16]} /><meshBasicMaterial color="white" /></mesh>
          <mesh position={[-0.035,-0.07,0.065]} scale={[0.025,0.03,0.018]}><sphereGeometry args={[1,16,12]} /><meshBasicMaterial color="#ffd36d" /></mesh>
        </group>)}
        <mesh position={[0,-0.22,0.83]} rotation={[0,0,Math.PI]} scale={[0.12,0.045,0.025]}><sphereGeometry args={[1,24,16]} /><meshStandardMaterial color="#7b342c" roughness={0.3} /></mesh>
        <mesh position={[-0.43,-0.02,0.48]} scale={[0.12,0.055,0.02]}><sphereGeometry args={[1,24,16]} /><meshBasicMaterial color="#ffb1a2" transparent opacity={0.45} /></mesh>
        <mesh position={[0.43,-0.02,0.48]} scale={[0.12,0.055,0.02]}><sphereGeometry args={[1,24,16]} /><meshBasicMaterial color="#ffb1a2" transparent opacity={0.45} /></mesh>
        <mesh position={[0,0.48,0.69]} rotation={[0,0,Math.PI/2]}><torusGeometry args={[0.18,0.018,8,32]} /><meshStandardMaterial color={gold} emissive="#8b4b08" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} /></mesh>
        {[-1,1].map((side) => <group key={side} position={[side*0.72,0.02,0.1]}>
          <mesh rotation={[0,Math.PI/2,0]}><cylinderGeometry args={[0.31,0.31,0.16,48]} /><meshStandardMaterial color="#17151b" metalness={0.72} roughness={0.24} /></mesh>
          <mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[0.29,0.035,12,48]} /><meshStandardMaterial color={gold} metalness={0.8} roughness={0.2} emissive="#8c4a0c" emissiveIntensity={0.4} /></mesh>
          <mesh position={[side*0.09,0,0]} rotation={[0,Math.PI/2,0]}><cylinderGeometry args={[0.19,0.19,0.025,40]} /><meshStandardMaterial color="#25212b" metalness={0.55} roughness={0.32} /></mesh>
        </group>)}
        <mesh position={[0,0.76,-0.01]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.75,0.055,12,64,Math.PI]} /><meshStandardMaterial color={gold} metalness={0.82} roughness={0.2} /></mesh>
        <mesh position={[0,0.68,0.7]}><sphereGeometry args={[0.055,20,16]} /><meshStandardMaterial color={gold} emissive={gold} emissiveIntensity={1.4} /></mesh>
      </group>
    </group>
  );
}

function OfficeRoom() {
  return (
    <group>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.05,0]} receiveShadow><planeGeometry args={[5,4]} /><meshStandardMaterial color="#34243b" roughness={0.72} /></mesh>
      <mesh position={[0,1.65,-1.8]}><boxGeometry args={[5,3.4,0.12]} /><meshStandardMaterial color="#21162f" roughness={0.92} /></mesh>
      <mesh position={[-1.7,1.75,-1.7]}><boxGeometry args={[1.35,1.55,0.04]} /><meshStandardMaterial color="#100d1a" emissive="#4b1e3f" emissiveIntensity={0.5} /></mesh>
      <mesh position={[-1.7,1.75,-1.66]}><boxGeometry args={[1.18,1.36,0.018]} /><meshStandardMaterial color="#34204a" emissive="#37204b" emissiveIntensity={0.7} /></mesh>
      <RoundedBox args={[2.45,0.12,0.82]} radius={0.06} position={[0,0.68,-0.72]} castShadow><meshStandardMaterial color="#765039" roughness={0.62} /></RoundedBox>
      <mesh position={[0,0.78,-0.7]}><boxGeometry args={[0.08,0.55,0.08]} /><meshStandardMaterial color="#49302a" /></mesh>
      <mesh position={[1.55,0.3,-1.25]}><cylinderGeometry args={[0.18,0.24,0.55,24]} /><meshStandardMaterial color="#9c633b" roughness={0.9} /></mesh>
      {[0,1,2].map(i => <mesh key={i} position={[1.55+(i-1)*0.12,0.75+i*0.12,-1.25]}><sphereGeometry args={[0.27-i*0.025,20,16]} /><meshStandardMaterial color="#3f7656" roughness={0.95} /></mesh>)}
      <pointLight position={[0.2,2.6,0.5]} color="#ffb34f" intensity={1.8} distance={5} />
      <pointLight position={[-1.8,1.8,-1.2]} color="#8b56ff" intensity={1.1} distance={4} />
    </group>
  );
}

export default function ClaudiScene({ active, room }: { active: boolean; room: string }) {
  const isOffice = room.toLowerCase().includes("office");
  return (
    <Canvas shadows dpr={[1,1.5]} frameloop={active ? "always" : "never"} camera={{ position: [0,1.7,5.4], fov: 37 }}>
      <color attach="background" args={["#10091c"]} />
      <fog attach="fog" args={["#10091c",5.5,10]} />
      <ambientLight intensity={1.05} />
      <directionalLight position={[-3,5,4]} intensity={2.2} color="#fff1d2" castShadow shadow-mapSize={[512,512]} />
      <OfficeRoom />
      <Float speed={1.15} rotationIntensity={0.035} floatIntensity={0.12}>
        <CloudCharacter />
      </Float>
    </Canvas>
  );
}
