import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function CircuitTree() {
  const branches = [
    [0,0,0,0,0.25], [0,0.12,0, -0.19,0.42], [0,0.12,0,0.19,0.42],
    [-0.19,0.42,0,-0.3,0.58], [0.19,0.42,0,0.3,0.58], [0,0.25,0,0,0.62],
  ];
  return <group position={[0,0.54,0.91]}>
    {branches.map(([x1,y1,z1,x2,y2],i)=><group key={i}>
      <mesh position={[(x1+x2)/2,(y1+y2)/2,z1]} rotation={[0,0,-Math.atan2(x2-x1,y2-y1)]}>
        <cylinderGeometry args={[0.012,0.016,Math.hypot(x2-x1,y2-y1),8]} />
        <meshStandardMaterial color="#f4b844" emissive="#a95c12" emissiveIntensity={1.15} metalness={0.75} roughness={0.22}/>
      </mesh>
      <mesh position={[x2,y2,z1]}><sphereGeometry args={[0.035,12,12]}/><meshStandardMaterial color="#ffd66a" emissive="#ff9f22" emissiveIntensity={1.4}/></mesh>
    </group>)}
    <mesh position={[0,-0.02,0]}><cylinderGeometry args={[0.018,0.022,0.28,10]}/><meshStandardMaterial color="#f4b844" emissive="#a95c12" emissiveIntensity={1.1}/></mesh>
  </group>;
}

function CloudCharacter({noticed}:{noticed:boolean}) {
  const group = useRef<THREE.Group>(null);
  const leftEye = useRef<THREE.Mesh>(null);
  const rightEye = useRef<THREE.Mesh>(null);
  const puffs = useMemo(() => [
    [-0.48,0.02,0,0.43],[0.48,0.02,0,0.43],[0,0.3,-0.02,0.5],
    [-0.22,-0.28,0.02,0.46],[0.22,-0.28,0.02,0.46],[0,-0.03,0.24,0.55],
  ] as const, []);
  useFrame((state) => {
    const t=state.clock.elapsedTime;
    if(group.current){group.current.position.y=THREE.MathUtils.damp(group.current.position.y,noticed?1.52:1.28,noticed?2.8:1.6,1/60)+Math.sin(t*1.2)*0.025;group.current.rotation.y=Math.sin(t*0.34)*0.055;}
    const blink=(Math.sin(t*0.72+1.1)>0.985)?0.12:1;
    if(leftEye.current) leftEye.current.scale.y=blink;
    if(rightEye.current) rightEye.current.scale.y=blink;
  });
  return <group ref={group}>
    <group>
      {puffs.map(([x,y,z,r],i)=><mesh key={i} position={[x,y,z]} castShadow><sphereGeometry args={[r,32,24]}/><meshStandardMaterial color="#fffaf4" roughness={0.9}/></mesh>)}
      <mesh position={[0,0.02,0.48]} scale={[0.72,0.64,0.34]} castShadow><sphereGeometry args={[1,40,32]}/><meshStandardMaterial color="#fffdf9" roughness={0.84}/></mesh>
      <mesh ref={leftEye} position={[-0.28,0.04,0.79]} scale={[0.15,0.19,0.07]}><sphereGeometry args={[1,32,24]}/><meshStandardMaterial color="#54291d" roughness={0.17}/></mesh>
      <mesh ref={rightEye} position={[0.28,0.04,0.79]} scale={[0.15,0.19,0.07]}><sphereGeometry args={[1,32,24]}/><meshStandardMaterial color="#54291d" roughness={0.17}/></mesh>
      {[-0.31,0.25].map((x,i)=><mesh key={i} position={[x+0.035,0.11,0.855]} scale={[0.043,0.052,0.018]}><sphereGeometry args={[1,16,12]}/><meshBasicMaterial color="white"/></mesh>)}
      <mesh position={[0,-0.21,0.84]} rotation={[0,0,Math.PI]} scale={[0.12,0.045,0.025]}><sphereGeometry args={[1,24,16]}/><meshStandardMaterial color="#8c3b37" roughness={0.28}/></mesh>
      {[-0.48,0.48].map((x,i)=><mesh key={i} position={[x,-0.02,0.72]} scale={[0.11,0.045,0.018]}><sphereGeometry args={[1,20,16]}/><meshBasicMaterial color="#ffb2a3" transparent opacity={0.38}/></mesh>)}
      <CircuitTree/>
      {[-1,1].map(side=><group key={side} position={[side*0.68,0.04,0.12]}>
        <mesh rotation={[0,Math.PI/2,0]}><cylinderGeometry args={[0.3,0.3,0.17,48]}/><meshStandardMaterial color="#17151d" metalness={0.72} roughness={0.22}/></mesh>
        <mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[0.285,0.04,12,48]}/><meshStandardMaterial color="#f3b747" metalness={0.82} roughness={0.18} emissive="#a85c12" emissiveIntensity={0.55}/></mesh>
        <mesh position={[side*0.095,0,0]} rotation={[0,Math.PI/2,0]}><cylinderGeometry args={[0.19,0.19,0.025,40]}/><meshStandardMaterial color="#29212d" metalness={0.65} roughness={0.25}/></mesh>
      </group>)}
      <mesh position={[0,0.78,-0.015]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.7,0.045,12,64,Math.PI]}/><meshStandardMaterial color="#eab14c" metalness={0.86} roughness={0.19}/></mesh>
      <mesh position={[-0.28,-0.56,0.46]} scale={[0.14,0.09,0.12]}><sphereGeometry args={[1,20,16]}/><meshStandardMaterial color="#fffaf4" roughness={0.9}/></mesh>
      <mesh position={[0.28,-0.56,0.46]} scale={[0.14,0.09,0.12]}><sphereGeometry args={[1,20,16]}/><meshStandardMaterial color="#fffaf4" roughness={0.9}/></mesh>
    </group>
  </group>;
}

function Sofa({position=[0,0,-0.75]}:{position?:[number,number,number]}) {
  return <group position={position}>
    <RoundedBox args={[2.15,0.45,0.72]} radius={0.13} position={[0,0.35,0]}><meshStandardMaterial color="#554064" roughness={0.92}/></RoundedBox>
    <RoundedBox args={[2.15,0.9,0.25]} radius={0.12} position={[0,0.75,-0.25]}><meshStandardMaterial color="#674c79" roughness={0.92}/></RoundedBox>
    {[-0.85,0.85].map(x=><RoundedBox key={x} args={[0.35,0.58,0.72]} radius={0.13} position={[x,0.55,0]}><meshStandardMaterial color="#765b89" roughness={0.94}/></RoundedBox>)}
  </group>;
}
function Bed() {
  return <group position={[0,0,-0.8]}>
    <RoundedBox args={[2.3,0.32,1.25]} radius={0.08} position={[0,0.22,0]}><meshStandardMaterial color="#785b4d" roughness={0.9}/></RoundedBox>
    <RoundedBox args={[2.2,0.18,1.18]} radius={0.09} position={[0,0.43,0.02]}><meshStandardMaterial color="#e6d8cc" roughness={1}/></RoundedBox>
    {[-0.65,0.65].map(x=><RoundedBox key={x} args={[0.75,0.12,0.42]} radius={0.08} position={[x,0.57,-0.35]}><meshStandardMaterial color="#f8eee4" roughness={1}/></RoundedBox>)}
  </group>;
}
function Desk() {
  return <group position={[0,0,-0.82]}>
    <RoundedBox args={[2.4,0.13,0.72]} radius={0.05} position={[0,0.8,0]}><meshStandardMaterial color="#8b6040" roughness={0.58}/></RoundedBox>
    {[-0.95,0.95].map(x=><mesh key={x} position={[x,0.38,0]}><boxGeometry args={[0.08,0.75,0.08]}/><meshStandardMaterial color="#5d3c2d"/></mesh>)}
    {[-0.58,0.58].map(x=><group key={x} position={[x,1.18,-0.2]}><RoundedBox args={[0.76,0.52,0.055]} radius={0.04}><meshStandardMaterial color="#1c1a2b" metalness={0.5}/></RoundedBox><mesh position={[0,0,0.032]}><planeGeometry args={[0.67,0.42]}/><meshBasicMaterial color="#4d4d76"/></mesh></group>)}
    <mesh position={[0,1.02,0.13]}><cylinderGeometry args={[0.12,0.12,0.08,24]}/><meshStandardMaterial color="#e5b56d" metalness={0.4}/></mesh>
  </group>;
}
function Table() {
  return <group position={[0,0,-0.65]}>
    <RoundedBox args={[1.65,0.12,0.85]} radius={0.08} position={[0,0.72,0]}><meshStandardMaterial color="#98633f" roughness={0.58}/></RoundedBox>
    {[-0.65,0.65].map(x=><mesh key={x} position={[x,0.36,0]}><boxGeometry args={[0.07,0.68,0.07]}/><meshStandardMaterial color="#68432e"/></mesh>)}
    <mesh position={[0,0.86,0]}><cylinderGeometry args={[0.1,0.1,0.12,24]}/><meshStandardMaterial color="#f0dfca" roughness={0.2}/></mesh>
  </group>;
}
function Plant({position=[1.55,0,-1.15]}:{position?:[number,number,number]}) {
  return <group position={position}>
    <mesh position={[0,0.18,0]}><cylinderGeometry args={[0.13,0.18,0.36,20]}/><meshStandardMaterial color="#a66e48" roughness={0.92}/></mesh>
    {[0,1,2,3].map(i=><mesh key={i} position={[Math.sin(i*1.57)*0.13,0.53+((i%2)*0.1),Math.cos(i*1.57)*0.13]} scale={[0.18,0.29,0.1]} rotation={[0,0,(i-1.5)*0.28]}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#477e5a" roughness={0.95}/></mesh>)}
  </group>;
}
function Garden() {
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.04,0]}><circleGeometry args={[2.8,48]}/><meshStandardMaterial color="#244b3a" roughness={1}/></mesh>
    <Sofa position={[0,0,-0.7]}/>
    {[[-1.6,0,-1.2],[1.65,0,-1.1],[-1.7,0,0.9],[1.7,0,0.8]].map((p,i)=><Plant key={i} position={p as [number,number,number]}/>)}
    {Array.from({length:8},(_,i)=><mesh key={i} position={[-1.8+i*0.52,1.8,-1.7]}><sphereGeometry args={[0.045,12,12]}/><meshStandardMaterial color="#ffd36a" emissive="#ffb13b" emissiveIntensity={2}/></mesh>)}
  </group>;
}
function RoomScene({room}:{room:string}) {
  const name=room.toLowerCase();
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.08,0]}><planeGeometry args={[6,5]}/><meshStandardMaterial color={name.includes("garden")?"#1c4938":"#30243c"} roughness={0.92}/></mesh>
    <mesh position={[0,1.55,-1.95]}><boxGeometry args={[5.8,3.2,0.12]}/><meshStandardMaterial color={name.includes("garden")?"#172c2b":"#20162f"} roughness={0.95}/></mesh>
    {name.includes("office")?<Desk/>:name.includes("bedroom")?<Bed/>:name.includes("fitness")?<group><RoundedBox args={[2.4,0.08,1.25]} radius={0.06} position={[0,0.04,-0.7]}><meshStandardMaterial color="#68516e"/></RoundedBox><mesh position={[0,0.2,-0.7]}><cylinderGeometry args={[0.07,0.07,0.3,20]}/><meshStandardMaterial color="#b4a6a2"/></mesh></group>:name.includes("coffee")?<group><Table/><Plant position={[1.5,0,-1]}/><mesh position={[0.35,0.91,0.08]}><cylinderGeometry args={[0.1,0.1,0.16,24]}/><meshStandardMaterial color="#f1e3d0"/></mesh></group>:name.includes("dining")?<Table/>:name.includes("garden")?<Garden/>:<Sofa/>}
    {!name.includes("garden")&&<Plant/>}
    <pointLight position={[-1.5,2.6,0.7]} color={name.includes("garden")?"#79c58a":"#ffb34f"} intensity={1.65} distance={6}/>
    <pointLight position={[1.7,1.8,-1.2]} color="#9b68ed" intensity={0.75} distance={4}/>
  </group>;
}
export default function CloudiScene({active,room,noticed}:{active:boolean;room:string;noticed:boolean}) {
  return <Canvas shadows dpr={[1,1.35]} frameloop={active?"always":"never"} camera={{position:[0,1.65,5.4],fov:37}}>
    <color attach="background" args={["#10091c"]}/>
    <fog attach="fog" args={["#10091c",5.5,10]}/>
    <ambientLight intensity={1.05}/>
    <directionalLight position={[-3,5,4]} intensity={2.1} color="#fff1d2" castShadow shadow-mapSize={[512,512]}/>
    <RoomScene room={room}/>
    <Float speed={1.05} rotationIntensity={0.025} floatIntensity={0.08}><CloudCharacter noticed={noticed}/></Float>
  </Canvas>;
}
