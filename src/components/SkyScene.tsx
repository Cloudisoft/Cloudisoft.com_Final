import { useEffect, useRef } from "react";

/* The hero's scenery, drawn live in WebGL with no photo or 3D library:
   a moonlit winter night with twinkling stars, a faint Milky Way, a moving
   aurora, drifting clouds lit by the moon, the odd shooting star, snowy
   mountain ranges shaded by the moon, forested hills, a village whose
   windows flicker, a frozen lake that mirrors it all, and glittering snow
   in the foreground. Every layer shifts with the cursor (parallax) and the
   scene zooms toward the village as the page scrolls.

   Cost: the static terrain (far mountains, forest, foreground hills) is
   rendered once per resize into three textures; each frame only composites
   them with the animated parts, capped at 30 fps and paused off-screen.
   Without WebGL (or with Save-Data) the poster frame stays in place. */

const VERT = `attribute vec2 aPos; varying vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;

const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;      // drawing-buffer size in px
uniform float uA;       // aspect (w/h)
uniform float uPx;      // one pixel in height units
float h11(float n){ return fract(sin(n*12.9898)*43758.5453); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), u.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03+vec2(17.1,9.2); a *= 0.5; } return v; }
float fbm3(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a*noise(p); p = p*2.03+vec2(17.1,9.2); a *= 0.5; } return v; }
float midH(float x){ return 0.165 + 0.15*(fbm(vec2(x*1.1+7.3, 2.0))-0.3); }
float vBase(float x){ return 0.10 + 0.003*sin(x*7.0); }   // village / lake shore line
float vRange(float u){ return smoothstep(0.24, 0.30, u)*(1.0-smoothstep(0.93, 0.99, u)); }
float valley(float u){ return 1.0 - smoothstep(0.12, 0.33, u)*(1.0-smoothstep(0.93, 1.06, u)); }
float nearH(float x){ float u = x/uA; float v = valley(u); return 0.045 + 0.04*fbm(vec2(x*1.3+11.0, 5.0)) + 0.17*v*v*(3.0-2.0*v) + 0.03*v*(fbm(vec2(x*4.0, 8.0))-0.5); }
float forest(float x){
  float w = 0.0062; float i = floor(x/w); float f = fract(x/w);
  float t1 = (0.011+0.017*h11(i*1.7)) * pow(1.0-abs(f-0.5)*2.0, 0.85);
  float x2 = x + w*0.5; float j = floor(x2/w); float g = fract(x2/w);
  float t2 = (0.008+0.012*h11(j*2.9+3.0)) * pow(1.0-abs(g-0.5)*2.0, 0.85);
  return max(t1, t2);
}
float treeInfo(float x, out float cx, out float Ht){
  float w = 0.05; float i = floor(x/w);
  cx = (i + 0.25 + 0.5*h11(i*7.7))*w; Ht = 0.075 + 0.085*h11(i*5.3);
  float u = cx/uA;
  if (h11(i*3.1+1.0) < 0.42 || (u > 0.20 && u < 0.95)) return 0.0;
  return 1.0;
}
const vec3 MOON = vec3(0.62, 0.38, 0.69);
const vec3 HAZE = vec3(0.09, 0.10, 0.26);
`;

/* ---- terrain layers, baked into textures ---- */
const BAKE = COMMON + `
uniform float uLayer; uniform float uM;
/* ray-marched mountains: eroded fbm terrain (noise with derivatives) */
vec3 noised(vec2 x){
  vec2 p = floor(x), f = fract(x); vec2 u = f*f*(3.0-2.0*f); vec2 du = 6.0*f*(1.0-f);
  float a = h21(p), b = h21(p+vec2(1.0,0.0)), c = h21(p+vec2(0.0,1.0)), d = h21(p+vec2(1.0,1.0));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
}
float terr(vec2 x, int oct){
  float a = 0.0, b = 1.0; vec2 d = vec2(0.0);
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 11; i++){ if (i >= oct) break; vec3 n = noised(x); d += n.yz; a += b*n.x/(1.0+dot(d,d)); b *= 0.5; x = m*x*2.0; }
  return a;
}
float H(vec3 p, int oct){
  float rise = smoothstep(26.0, 90.0, p.z);
  float t = terr(p.xz*0.028 + vec2(3.7, 1.3), oct);
  return (t*t*1.5 - 0.04)*11.5*rise - 1.0 + rise*1.0;
}
const vec3 LDIR = vec3(0.62, 0.62, 0.30);
vec4 farLayer(vec2 uv){
  float K = 0.78, hz = 0.2, camH = 2.2;
  vec3 ro = vec3(0.0, camH, 0.0);
  vec3 rd = normalize(vec3((uv.x - 0.55)*uA*K, (uv.y - hz)*K, 1.0));
  float t = 8.0, tp = 8.0, hit = -1.0;
  for (int i = 0; i < 200; i++){
    vec3 p = ro + rd*t;
    float h = p.y - H(p, 7);
    if (h < 0.0015*t){ hit = t; break; }
    tp = t;
    t += max(0.003*t, h*0.4);
    if (t > 260.0) break;
  }
  if (hit < 0.0) return vec4(0.0);
  // refine the hit between the last two samples (removes stair-step banding)
  float a0 = tp, a1 = hit;
  for (int i = 0; i < 6; i++){
    float tm = 0.5*(a0 + a1); vec3 pm = ro + rd*tm;
    if (pm.y - H(pm, 7) < 0.0) a1 = tm; else a0 = tm;
  }
  hit = a1;
  vec3 p = ro + rd*hit;
  float e = 0.0025*hit;
  vec3 n = normalize(vec3(H(p - vec3(e,0.0,0.0), 10) - H(p + vec3(e,0.0,0.0), 10), 2.0*e, H(p - vec3(0.0,0.0,e), 10) - H(p + vec3(0.0,0.0,e), 10)));
  vec3 L = normalize(LDIR);
  float sh = 1.0, st = 0.4;
  for (int i = 0; i < 28; i++){
    vec3 q = p + L*st; float hh = q.y - H(q, 5);
    sh = min(sh, 9.0*hh/st); st += clamp(hh*0.6, 0.25, 3.0);
    if (sh < 0.0 || q.y > 22.0) break;
  }
  sh = clamp(sh, 0.0, 1.0);
  float dif = clamp(dot(n, L), 0.0, 1.0)*sh;
  float detail = fbm3(p.xz*1.3);
  float snow = smoothstep(0.58, 0.80, n.y + (detail - 0.5)*0.4 + smoothstep(1.0, 9.0, p.y)*0.12);
  vec3 rock = mix(vec3(0.06, 0.06, 0.09), vec3(0.16, 0.15, 0.19), detail);
  vec3 alb = mix(rock, vec3(0.92, 0.95, 1.0), snow);
  vec3 moon = vec3(0.72, 0.80, 1.0)*1.75;
  vec3 amb = vec3(0.08, 0.10, 0.25)*(0.6 + 0.4*n.y);
  vec3 c = alb*(dif*moon + amb);
  c += vec3(0.5,0.55,0.9)*pow(clamp(1.0 - dot(n, -rd), 0.0, 1.0), 4.0)*0.06*snow;
  float fog = 1.0 - exp(-hit*0.011);
  float low = exp(-max(p.y, 0.0)*0.35);          // valley mist
  c = mix(c, HAZE*1.15, clamp(fog + low*0.35, 0.0, 0.92));
  return vec4(c, 1.0);
}
vec4 midLayer(vec2 p){
  float h = midH(p.x) + forest(p.x); float d = h - p.y;
  float a = smoothstep(-uPx, uPx, d); if (a <= 0.0) return vec4(0.0);
  float e = 0.003; float s = (midH(p.x+e)-midH(p.x-e))/(2.0*e);
  float lit = clamp(0.45 - s*0.5, 0.0, 1.0);
  float tops = smoothstep(0.0, 0.03, forest(p.x) - (p.y - midH(p.x))) ;
  float speck = smoothstep(0.66, 0.95, noise(p*vec2(380.0, 150.0))) * (0.3 + 0.7*lit) * (0.5 + 0.5*(1.0-tops));
  float clearing = smoothstep(0.62, 0.8, fbm(p*vec2(5.0, 14.0)));
  float edge = 1.0 - smoothstep(0.0, 0.004, d);
  vec3 c = vec3(0.022, 0.036, 0.075) + vec3(0.42, 0.46, 0.78)*speck*0.35 + vec3(0.30,0.33,0.62)*clearing*lit*0.5 + vec3(0.35,0.38,0.7)*edge*lit*0.35;
  c = mix(c, HAZE*1.1, 0.22 + 0.45*smoothstep(0.0, 0.11, d));
  return vec4(c*a, a);
}
vec4 tree(vec2 p){
  float cx, H;
  if (treeInfo(p.x, cx, H) < 0.5) return vec4(0.0);
  float y = (p.y - nearH(cx) + 0.006)/H; if (y < 0.0 || y > 1.0) return vec4(0.0);
  float xx = (p.x - cx)/H;
  float f = fract(y*4.2);
  float hw = 0.34*(1.0-y)*(0.55 + 0.45*(1.0-f));
  float body = smoothstep(uPx/H, -uPx/H, abs(xx)-hw) * step(0.1, y);
  float trunk = step(abs(xx), 0.03) * step(y, 0.14);
  float a = max(body, trunk); if (a <= 0.0) return vec4(0.0);
  float snow = (1.0 - smoothstep(0.0, 0.32, f)) * smoothstep(-0.25, 0.2, xx) * body;
  vec3 c = mix(vec3(0.02,0.05,0.05), vec3(0.62,0.68,0.98), snow*0.85);
  return vec4(c*a, a);
}
vec4 nearLayer(vec2 p){
  float h = nearH(p.x); float d = h - p.y;
  vec4 t = tree(p);
  float a = smoothstep(-uPx, uPx, d);
  vec4 o = vec4(0.0);
  if (a > 0.0){
    float e = 0.004; float s = (nearH(p.x+e)-nearH(p.x-e))/(2.0*e);
    float drift = fbm(vec2(p.x*9.0, p.y*26.0));
    float lit = clamp(0.58 - s*0.45 + (drift-0.5)*0.45, 0.0, 1.0);
    float rip = smoothstep(0.45, 0.8, noise(vec2(p.x*60.0 + p.y*25.0, p.y*240.0)));
    vec3 c = mix(vec3(0.10,0.12,0.30), vec3(0.66,0.72,0.98), lit) * (0.94 + 0.08*rip);
    c *= 0.72 + 0.28*smoothstep(0.0, 0.15, p.y);
    c = mix(c, c*1.15 + vec3(0.04), (1.0-smoothstep(0.0, 0.012, d))*0.6); // bright crest
    o = vec4(c*a, a);
  }
  return t + o*(1.0 - t.a);
}
void main(){
  vec2 uv = vUv*(1.0+2.0*uM) - uM;
  vec2 p = vec2(uv.x*uA, uv.y);
  if (uLayer < 0.5) gl_FragColor = farLayer(uv);
  else if (uLayer < 1.5) gl_FragColor = midLayer(p);
  else gl_FragColor = nearLayer(p);
}`;

/* ---- per-frame composite ---- */
const COMP = COMMON + `
uniform sampler2D uFar, uMid, uNear;
uniform float uT, uDive, uM, uScale;
uniform vec2 uMouse;
vec2 xf(vec2 uv, float depth){
  vec2 c = vec2(0.62, 0.24);
  uv = (uv - c)/(1.0 + uDive*0.32*depth) + c;
  return uv + uMouse*vec2(-0.011, -0.007)*depth;
}
vec4 tex(sampler2D s, vec2 uv){ return texture2D(s, (uv + uM)/(1.0+2.0*uM)); }
vec3 skyCol(vec2 uv){
  vec3 c = mix(vec3(0.075,0.075,0.22), vec3(0.008,0.012,0.05), smoothstep(0.18, 1.0, uv.y));
  float glow = exp(-abs(uv.y-0.12)*7.5) * smoothstep(0.25,0.55,uv.x) * (1.0-smoothstep(0.85,1.05,uv.x));
  return c + vec3(0.34,0.15,0.09)*glow*0.55;
}
float star(vec2 fc, float cell, float thr, float seed){
  vec2 g = floor(fc/cell); vec2 f = fract(fc/cell);
  float h = h21(g+seed); if (h < thr) return 0.0;
  vec2 pos = vec2(h21(g+seed+1.3), h21(g+seed+7.1))*0.8+0.1;
  float d = length((f-pos)*cell);
  float b = (h-thr)/(1.0-thr);
  float tw = 0.6 + 0.4*sin(uT*(1.3+h*4.0) + h*40.0);
  return b*tw*(smoothstep(1.3, 0.0, d) + 0.22*exp(-d*0.75));
}
vec3 aurora(vec2 uv, vec2 p){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float x = p.x*0.9 + fi*1.7;
    float base = 0.58 + fi*0.075 + 0.21*(noise(vec2(x*1.2 + uT*0.07*(1.0+fi*0.4), fi*3.1 + uT*0.05)) - 0.5) + 0.025*sin(x*5.0 - uT*0.8 + fi*2.0);
    float dy = uv.y - base;
    if (dy < -0.03) continue;
    float curtain = smoothstep(-0.02, 0.025, dy) * exp(-max(dy, 0.0)*(7.0 - fi*1.6));
    float rays = noise(vec2(x*36.0 + noise(vec2(x*3.5, uT*0.22))*6.0 - uT*0.35, uT*0.3 + fi*5.0));
    rays = 0.3 + 0.7*rays*rays;
    float sh = 0.6 + 0.4*sin(uT*1.3 - x*7.0 + fi*2.0)*sin(uT*0.47 + fi);
    vec3 col = mix(vec3(0.14,0.95,0.62), vec3(0.58,0.30,1.0), smoothstep(0.0, 0.17, dy));
    col = mix(col, vec3(1.0,0.36,0.72), smoothstep(0.12, 0.32, dy)*0.45);
    acc += col*curtain*rays*sh*(0.55 - fi*0.12);
  }
  return acc * (0.3 + 0.7*smoothstep(0.18, 0.62, uv.x)) * 0.8;
}
vec4 village(vec2 uv, vec2 p){
  float inR = vRange(uv.x);
  if (inR <= 0.0) return vec4(0.0);
  float y = p.y - vBase(p.x);
  if (y < 0.0 || y > 0.13) return vec4(0.0);
  float cw = 0.034; float i = floor(p.x/cw); float f = fract(p.x/cw);
  if (h11(i*1.31+4.0) < 0.14) return vec4(0.0);
  float hw = 0.30 + 0.12*h11(i*2.7);
  float wh = 0.015 + 0.012*h11(i*3.9);
  float rh = 0.011 + 0.008*h11(i*5.1);
  float cx = 0.5 + (h11(i*8.3)-0.5)*0.16;
  bool church = h11(i*11.7) > 0.93;
  if (church){ wh = 0.05; hw = 0.13; rh = 0.045; }
  float lx = abs(f - cx);
  float wall = step(lx, hw)*step(y, wh);
  float top = wh + rh*(1.0 - lx/(hw+0.1));
  float roof = step(lx, hw+0.1)*step(wh, y)*step(y, top);
  float chim = church ? 0.0 : step(0.5, h11(i*13.1))*step(abs(f - cx - hw*0.45), 0.035)*step(wh, y)*step(y, wh + rh*0.95);
  float shape = max(max(wall, roof), chim); if (shape <= 0.0) return vec4(0.0);
  vec3 c = mix(vec3(0.05,0.04,0.10), vec3(0.10,0.06,0.07), step(0.5, h11(i*4.4))*wall);
  c = mix(c, vec3(0.62,0.67,0.98), step(top - 0.004, y)*roof*0.9);
  vec2 wq = vec2((f - cx + hw)/(2.0*hw)*3.0, y/wh*(church ? 4.0 : 2.0));
  vec2 wi = floor(wq); vec2 wf = fract(wq);
  float on = step(0.28, h21(wi + i*7.0));
  float win = wall*step(0.28,wf.x)*step(wf.x,0.72)*step(0.25,wf.y)*step(wf.y,0.75)*on;
  float fl = 0.82 + 0.18*sin(uT*(2.0 + h21(wi+i)*5.0) + i*3.0);
  c = mix(c, vec3(1.0,0.70,0.34)*1.8*fl, win);
  // fairy lights along the eaves
  float k = floor(f*22.0); float bx = (k + 0.5)/22.0;
  float bd = length(vec2((f - bx)*cw, y - wh + 0.0015))/uPx;
  float hk = h21(vec2(k, i));
  vec3 bc = hk < 0.3 ? vec3(1.0,0.3,0.25) : hk < 0.55 ? vec3(1.0,0.8,0.35) : hk < 0.8 ? vec3(0.4,0.85,1.0) : vec3(0.5,1.0,0.5);
  float bul = step(abs(bx - cx), hw + 0.06) * smoothstep(1.8, 0.4, bd) * (0.6 + 0.4*sin(uT*3.0 + hk*40.0));
  c = mix(c, bc*1.6, bul);
  return vec4(c, max(shape, bul)*inR);
}
vec3 treeLights(vec2 p, float pxs){
  float cx, Ht; if (treeInfo(p.x, cx, Ht) < 0.5) return vec3(0.0);
  float y = (p.y - nearH(cx) + 0.006)/Ht; if (y < 0.14 || y > 0.94) return vec3(0.0);
  float xx = (p.x - cx)/Ht;
  float f = fract(y*4.2); float hw = 0.34*(1.0-y)*(0.55 + 0.45*(1.0-f));
  if (abs(xx) > hw + 0.02) return vec3(0.0);
  vec2 g = vec2(xx, y + xx*0.4)/0.075;
  vec2 id = floor(g); vec2 fr = fract(g) - 0.5;
  float hs = h21(id + floor(cx*97.0));
  if (hs < 0.3) return vec3(0.0);
  float d = length(fr)*0.075*Ht/pxs;
  vec3 pal = hs < 0.5 ? vec3(1.0,0.32,0.28) : hs < 0.68 ? vec3(1.0,0.8,0.4) : hs < 0.84 ? vec3(0.4,0.85,1.0) : vec3(0.55,1.0,0.5);
  float tw = 0.5 + 0.5*sin(uT*(2.0 + hs*4.0) + hs*30.0);
  return pal*tw*(smoothstep(1.7, 0.2, d)*1.5 + exp(-d*0.45)*0.3);
}
vec3 forestLights(vec2 p, float pxs, float a){
  float d = midH(p.x) + forest(p.x) - p.y;
  if (a < 0.5 || d < 0.0 || d > 0.05) return vec3(0.0);
  vec2 g = p/(pxs*5.0); vec2 id = floor(g); float hs = h21(id + 77.0);
  if (hs < 0.955) return vec3(0.0);
  float dd = length(fract(g) - 0.5)*5.0;
  vec3 pal = hs < 0.97 ? vec3(1.0,0.75,0.35) : hs < 0.985 ? vec3(1.0,0.35,0.3) : vec3(0.45,0.9,1.0);
  float tw = 0.45 + 0.55*sin(uT*(1.5 + hs*30.0) + hs*90.0);
  return pal*tw*smoothstep(1.6, 0.2, dd)*1.3*(1.0 - smoothstep(0.03, 0.05, d));
}
vec3 shooting(vec2 fc, vec2 css){
  float P = 6.5; float id = floor(uT/P); float lt = fract(uT/P)*P;
  if (h11(id*3.3) < 0.3 || lt > 1.2) return vec3(0.0);
  vec2 s0 = vec2(0.40 + 0.55*h11(id*1.1), 0.74 + 0.22*h11(id*2.2))*css;
  vec2 dir = normalize(vec2(-0.85 - 0.3*h11(id*4.4), -0.32 - 0.2*h11(id*5.5)));
  vec2 head = s0 + dir*css.x*0.55*lt;
  float len = 150.0;
  float t = clamp(dot(fc - head, -dir)/len, 0.0, 1.0);
  float d = length(fc - (head - dir*len*t));
  float fade = smoothstep(0.0, 0.15, lt)*(1.0 - smoothstep(0.85, 1.2, lt));
  return vec3(1.0,0.95,0.85)*exp(-d*0.9)*(1.0-t)*fade*1.3;
}
vec3 sparkle(vec2 fc){
  vec2 g = floor(fc/3.0); float h = h21(g+31.0); if (h < 0.982) return vec3(0.0);
  float tw = pow(max(0.0, sin(uT*(1.5+h*5.0) + h*90.0)), 14.0);
  return vec3(0.9,0.95,1.0)*tw*smoothstep(0.75, 0.0, length(fract(fc/3.0)-0.5))*1.6;
}
void main(){
  vec2 uv0 = vUv;
  vec2 fc = gl_FragCoord.xy/uScale;            // CSS px
  vec2 css = uRes/uScale;
  vec2 us = xf(uv0, 0.2);
  vec2 ps = vec2(us.x*uA, us.y);
  vec3 col = skyCol(us);

  // Milky Way band and stars
  vec2 mq = ps - vec2(uA*0.5, 0.75);
  float band = exp(-pow(dot(mq, normalize(vec2(0.45, 1.0))), 2.0)*38.0) * smoothstep(0.35, 0.75, us.y);
  float dust = fbm(ps*vec2(5.0, 9.0));
  col += vec3(0.28,0.26,0.46)*band*smoothstep(0.35, 0.8, dust)*0.35;
  vec2 sfc = fc + uMouse*vec2(-0.011,-0.007)*0.2*css;
  float st = star(sfc, 9.0, 0.935, 1.0)*0.55 + star(sfc, 23.0, 0.86, 5.0) + star(sfc, 5.0, 0.93, 9.0)*band*0.8;

  // moon
  vec2 pr = vec2((us.x - 1.0)*uA, us.y);
  // phones: a smaller moon tucked into the top-right corner, clear of the headline
  bool narrow = uA < 0.8;
  vec2 M = narrow ? vec2(-0.075, 0.915) : vec2(-min(0.30, uA*0.3), 0.80);
  float r = narrow ? 0.034 : 0.055;
  vec2 dm = pr - M; float md = length(dm);
  float disc = smoothstep(r + uPx, r - uPx, md);
  st *= smoothstep(0.30, 0.5, us.y) * smoothstep(r*1.3, r*3.5, md);
  col += vec3(0.95,0.95,1.0)*st;
  col += aurora(us, ps);
  col += shooting(fc, css);
  float g = max(md - r, 0.0);
  col += vec3(0.78,0.76,1.0)*(exp(-g*22.0)*0.30 + exp(-g*5.0)*0.13) + vec3(1.0,0.9,0.7)*exp(-g*70.0)*0.22;
  if (md < r + 0.01){
    vec2 q = dm/r; float z = sqrt(max(0.0, 1.0 - dot(q,q)));
    float maria = smoothstep(0.50, 0.66, fbm(q*1.3 + vec2(41.7, 23.9)))*smoothstep(1.0, 0.2, q.x + q.y*0.3 + 0.4);
    float crat = fbm(q*9.0);
    float tone = (0.93 - maria*0.27 + (crat-0.5)*0.2)*(0.55 + 0.45*pow(z, 0.5));
    col = mix(col, vec3(1.0,0.97,0.9)*tone*1.12, disc);
  }

  // clouds, lit from the moon
  vec2 cq = vec2(ps.x*1.2 + uT*0.006, us.y*3.2);
  float cw = fbm3(cq*1.5 + uT*0.01);
  float cl = fbm(cq + vec2(cw*1.2, 0.0));
  float cband = smoothstep(0.52, 0.70, us.y)*(1.0 - smoothstep(0.93, 1.04, us.y));
  float ca = smoothstep(0.54, 0.80, cl)*cband*0.55;
  vec3 ccol = mix(vec3(0.08,0.075,0.21), vec3(0.78,0.75,0.98), exp(-md*4.5)*0.85 + 0.06);
  col = mix(col, ccol, ca);

  // far mountains, then the forest
  vec2 uf = xf(uv0, 0.4);
  vec4 F = tex(uFar, uf); col = col*(1.0 - F.a) + F.rgb;
  vec2 um = xf(uv0, 0.7);
  vec4 Mi = tex(uMid, um); col = col*(1.0 - Mi.a) + Mi.rgb;

  // village and its warm glow
  vec2 pm = vec2(um.x*uA, um.y);
  vec4 V = village(um, pm);
  col = mix(col, V.rgb, V.a);
  float vglow = exp(-abs(um.y - 0.12)*30.0)*vRange(um.x);
  col += vec3(1.0,0.55,0.25)*vglow*0.14;
  col += forestLights(pm, 1.0/css.y, Mi.a);

  // frozen lake mirroring the village, forest and sky
  float base = vBase(pm.x);
  if (um.y < base){
    float lake = vRange(um.x);
    float rip = (noise(vec2(pm.x*6.0, um.y*160.0 - uT*0.35)) - 0.5)*0.0016;
    vec2 ruv = vec2(um.x + rip, 2.0*base - um.y);
    vec3 rc = skyCol(ruv) + aurora(ruv, vec2(ruv.x*uA, ruv.y))*0.5;
    vec4 rF = tex(uFar, ruv + (uf - um)); rc = rc*(1.0 - rF.a) + rF.rgb;
    vec4 rM = tex(uMid, ruv); rc = rc*(1.0 - rM.a) + rM.rgb;
    vec2 luv = vec2(ruv.x, base + (base - um.y)*0.45);
    vec4 rV = village(luv, vec2(luv.x*uA, luv.y));
    vec4 rV2 = village(luv + vec2(0.0, 0.0025), vec2(luv.x*uA, luv.y + 0.0025));
    rc = mix(rc, (rV.rgb + rV2.rgb)*0.5, (rV.a + rV2.a)*0.42);
    float ice = fbm(vec2(pm.x*3.0, um.y*70.0));
    vec3 lc = mix(rc*0.55, vec3(0.20,0.22,0.44), 0.25 + 0.3*ice);
    lc += vec3(0.6,0.65,1.0)*smoothstep(0.75, 0.95, ice)*0.08;
    col = mix(col, lc, lake*smoothstep(0.0, 0.004, base - um.y));
  }

  // foreground snow hills, trees and glitter
  vec2 un = xf(uv0, 1.0);
  vec4 N = tex(uNear, un);
  vec3 nc = N.rgb;
  float lum = dot(nc, vec3(0.33));
  nc += sparkle(fc) * smoothstep(0.25, 0.4, lum) * N.a;
  col = col*(1.0 - N.a) + nc;
  col += treeLights(vec2(un.x*uA, un.y), 1.0/css.y);

  col *= 1.0 - uDive*0.35;
  col *= 1.0 - 0.18*pow(length(uv0 - vec2(0.6, 0.55)), 2.0);
  col += (h21(fc + fract(uT)) - 0.5)/255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
  return s;
}
function program(gl: WebGLRenderingContext, frag: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  return p;
}

const MARGIN = 0.04;

export default function SkyScene() {
  const host = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // The live sky boots just after hydration; until then the matching still
    // (rendered from this same shader) covers it, so first paint never waits
    // on shader compilation or the terrain bake.
    let dispose: (() => void) | void, cancelled = false, timer = 0, idle = 0;
    type IdleWin = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const w = window as IdleWin;
    const boot = (): (() => void) | void => {
    const el = host.current, canvas = cv.current;
    if (!el || !canvas) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const force = /[?&]xm3d=1/.test(location.search);
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, premultipliedAlpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !force });
    if (!gl) return;

    let bake: WebGLProgram, comp: WebGLProgram;
    try { bake = program(gl, BAKE); comp = program(gl, COMP); }
    catch (e) { console.warn("[sky]", e); return; }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
    const layers: { tex: WebGLTexture; fb: WebGLFramebuffer }[] = [0, 1, 2].map(() => {
      const tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { tex, fb };
    });

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;
    let W = 0, H = 0, scale = 1, ready = false, raf = 0, running = false, last = 0;
    let mx = 0, my = 0, tmx = 0, tmy = 0, dive = 0;
    const t0 = performance.now() - 14000; // start mid-show so the aurora is already up

    const setCommon = (p: WebGLProgram, w: number, h: number) => {
      gl.uniform2f(U(p, "uRes"), w, h);
      gl.uniform1f(U(p, "uA"), W / H);
      gl.uniform1f(U(p, "uPx"), 1 / h);
    };

    // far mountains are ray-marched: bake them at 75% size, in strips over
    // several frames, into a spare texture, then swap (no long GPU stalls)
    const far2 = (() => { const tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { tex, fb }; })();
    const STRIPS = 8;
    let strip = STRIPS, fw = 0, fh = 0, bakeRaf = 0, farReady = false;

    const bindTextures = () => {
      gl.useProgram(comp);
      ["uFar", "uMid", "uNear"].forEach((n, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, layers[i].tex);
        gl.uniform1i(U(comp, n), i);
      });
    };

    const bakeStep = () => {
      bakeRaf = 0;
      if (strip >= STRIPS) return;
      gl.useProgram(bake);
      gl.uniform1f(U(bake, "uLayer"), 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far2.fb);
      gl.viewport(0, 0, fw, fh);
      const sh = Math.ceil(fh / STRIPS);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, strip * sh, fw, sh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      strip++;
      if (strip < STRIPS) { bakeRaf = requestAnimationFrame(bakeStep); return; }
      // swap the finished far texture in
      const t = layers[0]; layers[0] = { tex: far2.tex, fb: far2.fb }; far2.tex = t.tex; far2.fb = t.fb;
      farReady = true;
      bindTextures();
      draw(performance.now());
    };

    const resize = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      W = r.width; H = r.height;
      const dpr = window.devicePixelRatio || 1;
      scale = Math.min(dpr, fine ? 1.25 : 1, Math.sqrt(2.4e6 / (W * H)));
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
      // terrain layers are slightly larger than the view, for parallax
      const bw = Math.round(canvas.width * (1 + 2 * MARGIN)), bh = Math.round(canvas.height * (1 + 2 * MARGIN));
      gl.useProgram(bake);
      setCommon(bake, bw, bh);
      gl.uniform1f(U(bake, "uPx"), 1 / bh * (1 + 2 * MARGIN));
      gl.uniform1f(U(bake, "uM"), MARGIN);
      [1, 2].forEach((i) => {
        const L = layers[i];
        gl.bindTexture(gl.TEXTURE_2D, L.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.tex, 0);
        gl.viewport(0, 0, bw, bh);
        gl.uniform1f(U(bake, "uLayer"), i);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      fw = Math.round(bw * 0.75); fh = Math.round(bh * 0.75);
      gl.bindTexture(gl.TEXTURE_2D, far2.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far2.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, far2.tex, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      strip = 0;
      if (bakeRaf) cancelAnimationFrame(bakeRaf);
      bakeRaf = requestAnimationFrame(bakeStep);
      bindTextures();
      setCommon(comp, canvas.width, canvas.height);
      gl.uniform1f(U(comp, "uM"), MARGIN);
      gl.uniform1f(U(comp, "uScale"), scale);
      draw(performance.now());
    };

    const uT = U(comp, "uT"), uMouse = U(comp, "uMouse"), uDive = U(comp, "uDive");
    const draw = (now: number) => {
      if (!W || !farReady) return;
      gl.useProgram(comp);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uT, reduce ? 20 : ((now - t0) / 1000) % 3600);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uDive, dive);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!ready) { ready = true; el.classList.add("is-ready"); }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return; // ~30 fps is plenty for a slow night sky
      last = now;
      mx += (tmx - mx) * 0.08; my += (tmy - my) * 0.08;
      draw(now);
    };
    const start = () => { if (!running && !reduce) { running = true; raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    const onMove = (e: PointerEvent) => { tmx = (e.clientX / innerWidth) * 2 - 1; tmy = (e.clientY / innerHeight) * 2 - 1; };
    const onScroll = () => { dive = Math.min(1, Math.max(0, scrollY / Math.max(1, H))); if (reduce) draw(performance.now()); };
    let rt = 0;
    const ro = new ResizeObserver(() => { clearTimeout(rt); rt = window.setTimeout(resize, ready ? 140 : 0); });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()));
    io.observe(el);
    const onVis = () => (document.hidden ? stop() : start());
    const onLost = (e: Event) => { e.preventDefault(); stop(); el.classList.remove("is-ready"); };
    canvas.addEventListener("webglcontextlost", onLost);
    document.addEventListener("visibilitychange", onVis);
    if (fine && !reduce) addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      stop(); clearTimeout(rt); cancelAnimationFrame(bakeRaf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    };
    const run = () => { if (!cancelled) dispose = boot(); };
    // Start right after hydration's first paint (not after window load), so
    // the hand-over from the still happens while the hero is still fading in.
    const raf1 = requestAnimationFrame(() => { timer = window.setTimeout(() => { idle = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 400 }) : window.setTimeout(run, 50); }, 60); });
    return () => {
      cancelled = true; cancelAnimationFrame(raf1); clearTimeout(timer);
      if (idle) (w.cancelIdleCallback ? w.cancelIdleCallback(idle) : clearTimeout(idle));
      dispose?.();
    };
  }, []);

  return (
    <div ref={host} className="xm-sky">
      {/* Stills rendered from this shader at the exact moment it starts, so the
          hand-over to the live sky is seamless. Phones get their own portrait frame. */}
      <picture>
        <source media="(max-width: 700px)" srcSet="/xmas/sky-poster-m.webp" width={600} height={1572} />
        <img className="xm-sky-poster" src="/xmas/sky-poster.webp" alt="" width={1600} height={924} {...({ fetchpriority: "high" } as object)} decoding="async" />
      </picture>
      <canvas ref={cv} className="xm-sky-canvas" />
    </div>
  );
}
