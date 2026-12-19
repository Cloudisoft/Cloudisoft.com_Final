import * as THREE from "three";

const rand = (() => { let s = 42; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

/* Fir branch card: a stem with needles either side and a dusting of snow,
   drawn on a canvas (alpha) so instanced planes read as real branches. */
export function firTexture(snow = 46) {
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
  for (let i = 0; i < snow; i++) {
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
