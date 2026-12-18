// The television, the room, the title card and the screen shader of the /cartwave/
// page. The numbers set the look: sizes, positions, colors and light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const LIME = 0xc8d84f;
const ACCENT = LIME;
export const BLUE = 0x3d7bff;
const VIOLET = 0x8a5cff;

// ---------- sizes ----------
const W = 4.7, H = 4.05, FEET = 0.2;
const SW = 3.68, SH = 2.3;            // 16:10 glass
const SOFF = 0.42;                    // screen sits above centre; controls below
const SX = 0, SY = FEET + H / 2 + SOFF;  // screen centre (world, tv at origin)
const FRONT = 0.5;                    // shell front face z

function rrect(w, h, r, cx = 0, cy = 0, ctor = THREE.Shape) {
  const s = new ctor(); const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function glowTexture(_inner = 'rgba(255,255,255,1)', stops = [[0, 1], [0.12, 0.78], [0.25, 0.5], [0.4, 0.27], [0.55, 0.13], [0.7, 0.05], [0.85, 0.012], [1, 0]]) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (const [t, a] of stops) gr.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function brushedTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const y = rnd() * 512, a = rnd() * 0.16; g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(rnd() * 512 - 200, y, 200 + rnd() * 500, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function grilleTexture() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 204; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const x = 12 + i * 29; g.fillStyle = '#020203'; g.beginPath(); g.roundRect(x, 10, 13, 184, 6.5); g.fill(); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 13, 16, 1.5, 172); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The title card: the wordmark is built from small squares that fly together on load.
export async function makeTitleCard() {
  await Promise.all([document.fonts.load('400 112px "Jersey 10"'), document.fonts.load('400 56px "Jersey 10"')]);
  const CW = 1920, CH = 1200, S = 18, SUB = 3, Q = S / SUB;      // S: one font pixel on the card; Q: one particle
  const PAL = ['#c8d84f', '#ffb347', '#6aa0ff', '#f3f7df'];
  // 1. read the wordmark as font pixels (Jersey 10 has a 6 px pixel at 112 px)
  const tmp = document.createElement('canvas'); tmp.width = 520; tmp.height = 160; const g = tmp.getContext('2d', { willReadFrequently: true });
  g.font = '400 112px "Jersey 10"'; g.letterSpacing = '6px'; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText('CARTWAVE', 12, 120);
  const d = g.getImageData(0, 0, 520, 160).data; const cells = [];
  let minI = 1e9, maxI = -1, minJ = 1e9, maxJ = -1;
  for (let j = 0; j < 26; j++) for (let i = 0; i < 86; i++) { const x = i * 6 + 3, y = j * 6 + 3; if (d[(y * 520 + x) * 4 + 3] > 128) { cells.push([i, j]); minI = Math.min(minI, i); maxI = Math.max(maxI, i); minJ = Math.min(minJ, j); maxJ = Math.max(maxJ, j); } }
  const cols = maxI - minI + 1, rows = maxJ - minJ + 1; const x0 = Math.round((CW - cols * S) / 2 / Q) * Q, y0 = 552;
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const parts = []; const add = (tx, ty, col, order) => { const ang = rnd() * 6.283, rad = 500 + rnd() * 900; const edge = rnd() < 0.35;
    parts.push({ tx, ty, col, sx: edge ? (rnd() < 0.5 ? -40 : CW + 40) : CW / 2 + Math.cos(ang) * rad, sy: edge ? rnd() * CH : CH / 2 + Math.sin(ang) * rad * 0.7, delay: 0.1 + order * 1.25 + rnd() * 0.55, dur: 0.85 + rnd() * 0.55, fly: PAL[Math.floor(rnd() * PAL.length)], sw: (rnd() - 0.5) * 260 }); };
  for (const [i, j] of cells) for (let a = 0; a < SUB; a++) for (let b2 = 0; b2 < SUB; b2++) add(x0 + (i - minI) * S + a * Q, y0 + (j - minJ) * S + b2 * Q, '#f3f7df', (i - minI) / cols);
  // square wave above the wordmark, two particles thick
  { const st = 4 * S, hgt = 4 * S, n = 7, th = 2 * Q; const wx = Math.round((CW - n * st) / 2 / Q) * Q, wy = y0 - 2 * S - th; const seen = new Set();
    const rect = (x, y, w, h) => { for (let yy = y; yy < y + h; yy += Q) for (let xx = x; xx < x + w; xx += Q) { const k = xx + ',' + yy; if (!seen.has(k)) { seen.add(k); add(xx, yy, '#c8d84f', (xx - wx) / (n * st)); } } };
    rect(wx, wy - hgt, th, hgt + th);
    for (let k = 0; k < n; k++) { const up = k % 2 === 0; const y = up ? wy - hgt : wy; rect(wx + k * st, y, st + th, th); rect(wx + (k + 1) * st, wy - hgt, th, hgt + th); } }
  const END = Math.max(...parts.map((p) => p.delay + p.dur)) + 0.15;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  const settled = document.createElement('canvas'); settled.width = CW; settled.height = CH; let settledDone = false;
  const bg = () => { x.globalAlpha = 1; x.fillStyle = '#030304'; x.fillRect(0, 0, CW, CH); const gr = x.createRadialGradient(CW / 2, CH / 2, 0, CW / 2, CH / 2, 980); gr.addColorStop(0, 'rgba(200,216,79,0.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, CW, CH); };
  const eo = (u) => 1 - Math.pow(1 - u, 3);
  function drawParts(ctx, t) { for (const p of parts) { const u = (t - p.delay) / p.dur; if (u <= 0) continue;
      if (u >= 1) { const fl = u < 1.25 ? 1 - (u - 1) / 0.25 : 0; ctx.globalAlpha = 1; ctx.fillStyle = fl > 0.5 ? '#ffffff' : p.col; ctx.fillRect(p.tx, p.ty, Q, Q); continue; }
      const e = eo(u), nx = -(p.ty - p.sy), ny = p.tx - p.sx, nl = Math.hypot(nx, ny) || 1, sw = Math.sin(u * 3.1416) * p.sw * (1 - u);
      const px = p.sx + (p.tx - p.sx) * e + nx / nl * sw, py = p.sy + (p.ty - p.sy) * e + ny / nl * sw;
      ctx.globalAlpha = Math.min(1, u * 4); ctx.fillStyle = p.fly; ctx.fillRect(Math.round(px / 2) * 2, Math.round(py / 2) * 2, Q, Q); } ctx.globalAlpha = 1; }
  function small(ctx, a, blink) { ctx.globalAlpha = a; ctx.font = '400 56px "Jersey 10"'; ctx.letterSpacing = '6px'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#c8d84f'; ctx.fillText('SCROLL TO CONTINUE', CW / 2 + 3, y0 + rows * S + 112); if (blink) ctx.fillRect(CW / 2 - 12, y0 + rows * S + 144, 24, 24); ctx.globalAlpha = 1; }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let lastKey = '';
  function draw(t) {           // t: seconds since the card started
    if (t >= END) {
      if (!settledDone) { const s = settled.getContext('2d'); s.clearRect(0, 0, CW, CH); drawParts(s, 1e6); settledDone = true; }
      const a = Math.min(1, (t - END) / 0.6), blink = Math.floor((t - END) * 1.6) % 2 === 0; const key = 'e' + a.toFixed(2) + blink; if (key === lastKey) return false; lastKey = key;
      bg(); x.filter = 'blur(16px)'; x.globalAlpha = 0.6; x.drawImage(settled, 0, 0); x.filter = 'none'; x.globalAlpha = 1; x.drawImage(settled, 0, 0); small(x, a, blink);
    } else { lastKey = ''; bg(); drawParts(x, t); }
    tex.needsUpdate = true; return true;
  }
  draw(1e6);
  return { texture: tex, draw, END };
}

function screenMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, mapB: { value: tex }, mixB: { value: 0 }, gain: { value: 1.0 }, lines: { value: 400 }, scan: { value: 0.22 }, time: { value: 0 }, vhsA: { value: 0 }, vhsB: { value: 0 }, chan: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D map; uniform sampler2D mapB; uniform float mixB; uniform float gain; uniform float lines; uniform float scan; uniform float time; uniform float vhsA; uniform float vhsB; uniform float chan; varying vec2 vUv;
      float sdRR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h21(vec2(i,1.7)), h21(vec2(i+1.0,1.7)), f); }
      // a worn tape: the picture sways, tears, rolls and drops colour
      vec3 tape(sampler2D tx, vec2 uv, float amt){
        if(amt<0.001) return texture2D(tx,uv).rgb;
        float t=time;
        float rp=fract((t+4.0)/9.0); float roll=1.0-smoothstep(0.0,0.055,rp);
        uv.y=fract(uv.y+roll*roll*0.85*amt+0.0035*sin(t*1.7)*amt);
        float burst=smoothstep(0.5,0.95,n1(t*0.8));
        float line=floor(uv.y*200.0);
        float x=sin(uv.y*14.0+t*2.1)*0.0026+sin(uv.y*37.0-t*4.3)*0.0012;
        x+=(h21(vec2(line,floor(t*30.0)))-0.5)*0.006*(0.3+burst);
        float yb=fract(t*0.13+0.2); float d=uv.y-yb; float band=smoothstep(0.075,0.0,abs(d));
        x+=band*(0.02*sin(d*90.0+t*40.0)+(h21(vec2(line,floor(t*60.0)))-0.5)*0.035);
        float g=step(0.9,n1(floor(t*2.5)*3.1+0.5));
        float sl=floor(uv.y*7.0+h21(vec2(floor(t*10.0),3.0))*7.0);
        x+=g*(h21(vec2(sl,floor(t*10.0)))-0.5)*0.1;
        float head=smoothstep(0.05,0.0,uv.y);
        x+=head*(0.03+0.06*h21(vec2(line,floor(t*60.0))));
        x*=amt;
        float ca=(0.0018+0.004*burst+0.012*g+0.01*band)*amt;
        vec3 c=vec3(texture2D(tx,uv+vec2(x+ca,0.0)).r, texture2D(tx,uv+vec2(x,0.0)).g, texture2D(tx,uv+vec2(x-ca,0.0)).b);
        float nz=h21(uv*vec2(640.0,400.0)+fract(t)*91.7);
        c+=(nz-0.5)*0.05*amt+band*nz*0.2*amt+head*nz*0.3*amt;
        float seam=min(uv.y,1.0-uv.y); c*=mix(1.0, smoothstep(0.0,0.03,seam), step(0.001,roll)*amt);
        return c;
      }
      void main(){
        vec2 uv=vUv; vec2 p=(uv-0.5)*vec2(1.6,1.0);
        float d=sdRR(p, vec2(0.8,0.5), 0.045);
        if(d>0.0) discard;
        // changing channel: the rows tear and the picture drops to snow for a moment
        float row=floor(uv.y*26.0);
        uv.x+=chan*(h21(vec2(row,floor(time*24.0)))-0.5)*0.22;
        vec3 a=tape(map,uv,vhsA); vec3 b=tape(mapB,uv,vhsB); vec3 col=mix(a,b,mixB);
        float snow=h21(vUv*vec2(520.0,330.0)+fract(time)*57.3);
        col=mix(col, vec3(snow)*0.75, chan*0.55);
        float fw=fwidth(vUv.y*lines);
        float s=0.5+0.5*cos(vUv.y*lines*6.28318);
        float k=scan*clamp(1.0-fw*1.6,0.0,1.0);
        col*=1.0-k*(1.0-s)*0.85; col*=1.0+k*0.35;
        float fx=fwidth(vUv.x*lines*1.6*3.0);
        vec3 mask=vec3(1.0)+0.10*clamp(1.0-fx*1.2,0.0,1.0)*vec3(cos(vUv.x*lines*1.6*6.28318), cos(vUv.x*lines*1.6*6.28318+2.094), cos(vUv.x*lines*1.6*6.28318+4.188));
        col*=mask;
        float vig=smoothstep(0.0,-0.16,d); col*=mix(0.55,1.0,vig);
        col=col*gain+vec3(0.012,0.014,0.018);
        gl_FragColor=vec4(col,1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function bulge(geo, w, h, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, amt * (1 - 0.5 * x * x - 0.5 * y * y)); }
  geo.computeVertexNormals(); return geo;
}

export function buildTV(tex, _env) {
  const tv = new THREE.Group();
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x1d1d20, roughness: 0.46, metalness: 0.15, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const plate = new THREE.MeshPhysicalMaterial({ color: 0x2c2c31, roughness: 0.42, metalness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const brushed = new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.5, metalness: 0.92, roughnessMap: brushedTexture() });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.12, metalness: 1.0 });
  const black = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.6, metalness: 0.1 });
  const knurl = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.38, metalness: 0.85, flatShading: true });

  const cy = FEET + H / 2;
  // front shell
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, H, 1.0, 8, 0.32), plastic); shell.position.set(0, cy, 0); tv.add(shell);
  // tapered rear
  const rg = new RoundedBoxGeometry(W * 0.95, H * 0.93, 2.5, 8, 0.34); const rp = rg.attributes.position; const yb = -H * 0.93 / 2;
  for (let i = 0; i < rp.count; i++) { const z = rp.getZ(i); const t = THREE.MathUtils.clamp((1.25 - z) / 2.5, 0, 1); const e = t * t * (3 - 2 * t); rp.setX(i, rp.getX(i) * (1 - 0.40 * e)); rp.setY(i, yb + (rp.getY(i) - yb) * (1 - 0.34 * e)); }
  rg.computeVertexNormals();
  const rear = new THREE.Mesh(rg, plastic); rear.position.set(0, cy, -1.55); tv.add(rear);

  // face plate with screen opening
  const ps = rrect(W - 0.2, H - 0.2, 0.26); ps.holes.push(rrect(SW + 0.16, SH + 0.16, 0.24, SX, SOFF, THREE.Path));
  const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 20 });
  const face = new THREE.Mesh(pg, plate); face.position.set(0, cy, FRONT); tv.add(face);
  // brushed bezel ring
  const bs = rrect(SW + 0.46, SH + 0.46, 0.34, SX, SOFF); bs.holes.push(rrect(SW + 0.0, SH + 0.0, 0.16, SX, SOFF, THREE.Path));
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 5, curveSegments: 24 });
  const bezel = new THREE.Mesh(bg, brushed); bezel.position.set(0, cy, FRONT + 0.1); tv.add(bezel);
  // inner black lip
  const ls = rrect(SW + 0.12, SH + 0.12, 0.2, SX, SOFF); ls.holes.push(rrect(SW - 0.06, SH - 0.06, 0.14, SX, SOFF, THREE.Path));
  const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(ls, { depth: 0.08, bevelEnabled: false, curveSegments: 20 }), black); lip.position.set(0, cy, FRONT + 0.04); tv.add(lip);

  // glass
  const sg = bulge(new THREE.PlaneGeometry(SW + 0.04, SH + 0.04, 48, 32), SW, SH, 0.085);
  const smat = screenMaterial(tex);
  const screen = new THREE.Mesh(sg, smat); screen.position.set(SX, cy + SOFF, FRONT + 0.035); tv.add(screen);
  const gg = bulge(new THREE.PlaneGeometry(SW + 0.04, SH + 0.04, 48, 32), SW, SH, 0.085);
  const gloss = new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 1, roughness: 0.04, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.22 }));
  gloss.position.set(SX, cy + SOFF, FRONT + 0.04); tv.add(gloss);

  // control strip under the screen
  const py = cy - H / 2 + 0.47;
  const knob = (x, r, rot) => {
    const g = new THREE.Group();
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.28, 0.04, 48), black); skirt.rotation.x = Math.PI / 2; skirt.position.z = 0.02; g.add(skirt);
    const bgeo = new THREE.CylinderGeometry(r * 0.9, r, 0.17, 32).toNonIndexed(); bgeo.computeVertexNormals();
    const body = new THREE.Mesh(bgeo, knurl); body.rotation.x = Math.PI / 2; body.position.z = 0.12; g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.86, 0.03, 48), brushed); cap.rotation.x = Math.PI / 2; cap.position.z = 0.22; g.add(cap);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.032, r * 0.55, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENT) })); mark.position.set(0, r * 0.42, 0.237); g.add(mark);
    g.position.set(x, py, FRONT + 0.1); g.rotation.z = rot; return g;
  };
  tv.add(knob(1.18, 0.2, -0.6)); tv.add(knob(1.74, 0.2, 0.9));
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.4), new THREE.MeshStandardMaterial({ map: grilleTexture(), transparent: true, roughness: 0.7 }));
  grille.position.set(-0.05, py, FRONT + 0.105); tv.add(grille);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENT).multiplyScalar(2.0) }));
  led.position.set(-0.98, py, FRONT + 0.12); tv.add(led);

  // badge
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 96; const bx = bc.getContext('2d');
  bx.font = '400 92px "Jersey 10"'; bx.fillStyle = '#c9ccd0'; bx.textBaseline = 'middle'; bx.letterSpacing = '8px'; bx.fillText('CARTWAVE', 6, 50);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8;
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.16), new THREE.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0.9 }));
  badge.position.set(-1.62, py, FRONT + 0.105); tv.add(badge);

  // feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, FEET + 0.06, 24), black); f.position.set(sx * (sz < 0 ? W * 0.27 : W / 2 - 0.5), FEET / 2, sz * 0.28 - (sz < 0 ? 1.5 : 0)); tv.add(f); }

  // antenna
  const ab = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), plate); ab.position.set(0.0, FEET + H - 0.02, -0.35); ab.scale.y = 0.6; tv.add(ab);
  for (const s of [-1, 1]) {
    const rod = new THREE.Group();
    const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 2.5, 12), chrome); r1.position.y = 1.25; rod.add(r1);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), chrome); tip.position.y = 2.52; rod.add(tip);
    rod.position.set(0.0, FEET + H + 0.08, -0.35); rod.rotation.z = -s * 0.52; rod.rotation.x = -0.12; tv.add(rod);
  }
  tv.userData = { screen, smat, led };
  return tv;
}

function envScene(CL, CR) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x010102);
  const panel = (color, k, w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  panel(CL, 5, 9, 14, [-14, 3, -6]);
  panel(CR, 6, 9, 14, [14, 3, -6]);
  panel(0xffffff, 3.2, 12, 2.2, [0, 11, 6]);
  panel(0xffffff, 1.2, 3, 8, [-9, 2, 12]);
  return s;
}

function bendWord(geo, R, theta0, y, zc) {
  geo.computeBoundingBox(); const bb = geo.boundingBox; const cx = (bb.min.x + bb.max.x) / 2; const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) - cx, yy = p.getY(i), z = p.getZ(i); const th = theta0 + x / R; const r = R - z; p.setXYZ(i, r * Math.sin(th), y + yy, zc - r * Math.cos(th)); }
  geo.computeVertexNormals(); return geo;
}

export async function createScene(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const dpr = opts.dpr || Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;

  const CL = opts.colL ?? LIME, CR = opts.colR ?? BLUE, CV = opts.colV ?? VIOLET;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030305); scene.fog = new THREE.FogExp2(0x030305, 0.018);
  // The reflection map lives in a render target, which a lost WebGL context does
  // not give back: the story calls rebuildEnvironment() when the context returns.
  function rebuildEnvironment() {
    const pm = new THREE.PMREMGenerator(renderer);
    if (scene.environment) scene.environment.dispose();
    scene.environment = pm.fromScene(envScene(CL, CR), 0.03).texture;
    pm.dispose();
  }
  rebuildEnvironment(); scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(32, canvas.clientWidth / canvas.clientHeight, 0.1, 200);

  const loader = new THREE.TextureLoader();
  const loadTex = (u) => new Promise((res) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); res(t); }));
  const card = await makeTitleCard(); const textures = { title: card.texture };
  for (const n of opts.screens || []) textures[n] = await loadTex(`assets/screens/${n}.jpg`);

  const tv = buildTV(textures.title); scene.add(tv);

  // floor mirror
  const mirror = new Reflector(new THREE.PlaneGeometry(160, 160), { textureWidth: 512, textureHeight: 512, color: 0x55555e, clipBias: 0.003 });
  mirror.material.fragmentShader = mirror.material.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );', 'gl_FragColor = vec4( base.rgb * color, 1.0 );');
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0; scene.add(mirror);
  // floor haze over the mirror (fades reflection with distance, adds colour pools)
  const pool = (color, x, z, s, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m); return m; };
  const poolL = pool(CL, -4.0, -2.0, 13, 0.10), poolR = pool(CR, 4.0, -2.0, 13, 0.14);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 6), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.02, -0.5); const shadowHolder = new THREE.Group(); shadowHolder.add(shadow); scene.add(shadowHolder);

  // backdrop glows
  const glow = (color, x, y, z, s, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, y, z); scene.add(m); return m; };
  const glowL = glow(CL, -2.9, 2.9, -3.6, 10.5, opts.gL ?? 0.42), glowR = glow(CR, 3.0, 2.9, -3.6, 11.5, opts.gR ?? 0.6), glowV = glow(CV, 0.3, 0.8, -4.6, 8, 0.14);

  // lights
  const mk = (color, i, pos) => { const l = new THREE.SpotLight(color, i, 0, 0.7, 0.9, 0); l.position.set(...pos); l.target.position.set(0, 2, 0); scene.add(l, l.target); return l; };
  const rimL = mk(CL, 5.5, [-9, 6, -7]), rimR = mk(CR, 8, [9, 5.5, -7]);
  const key = mk(0xfff2e0, 2.1, [-4, 8, 10]);
  const topL = mk(0xffffff, 1.4, [0, 12, -2]);
  const screenLight = new THREE.PointLight(0xbfd8ff, 3.2, 9, 2); tv.add(screenLight); screenLight.position.set(SX, SY, 2.2);

  // words
  const words = new THREE.Group(); scene.add(words);
  const wordMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xeef4c8).multiplyScalar(0.95), transparent: true, opacity: 1, fog: false });
  if (opts.font) {
    const json = await new Promise((res, rej) => new TTFLoader().load(opts.font, res, undefined, rej));
    const font = new Font(json);
    const mkWord = (txt, th) => { const g = new TextGeometry(txt, { font, size: 2.35, depth: 0.25, curveSegments: 6, bevelEnabled: false }); bendWord(g, 13.5, th, 0.5, 6.2); g.translate(0, 0, -6.2); const m = new THREE.Mesh(g, wordMat); const pv = new THREE.Group(); pv.position.z = 6.2; pv.add(m); words.add(pv); return pv; };
    words.userData.l = mkWord(opts.words?.[0] || 'PRESS', -0.545); words.userData.r = mkWord(opts.words?.[1] || 'PLAY', 0.50);
  }

  // floating bits
  const bits = new THREE.Group(); scene.add(bits);
  { let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const cols = [0xc8d84f, 0xffb347, 0x6aa0ff, 0xf3f5ea];
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < (opts.bits ?? 60); i++) { const c = new THREE.Color(cols[Math.floor(rnd() * cols.length)]).multiplyScalar(1.3);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.25 + rnd() * 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      const sz = 0.03 + rnd() * 0.04; m.scale.set(sz, sz, 1); m.position.set((rnd() - 0.5) * 24, 0.3 + rnd() * 8, -6.5 + rnd() * 8); m.userData = { y: m.position.y, sp: 0.05 + rnd() * 0.12, ph: rnd() * 6.28, x: m.position.x }; bits.add(m); } }
  function tick(t) { for (const m of bits.children) { const u = m.userData; m.position.y = 0.3 + ((u.y + t * u.sp) % 8); m.position.x = u.x + Math.sin(t * 0.3 + u.ph) * 0.25; m.material.opacity = (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.9 + u.ph))) * bitsAmt; m.quaternion.copy(camera.quaternion); } }
  let bitsAmt = 1;

  const composer = new EffectComposer(renderer); composer.setPixelRatio(dpr); composer.setSize(canvas.clientWidth, canvas.clientHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(canvas.clientWidth, canvas.clientHeight), 0.24, 0.7, 0.82); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const state = {};
  function apply(s) {
    Object.assign(state, s);
    camera.fov = s.fov ?? 32; camera.position.set(...s.cam); camera.lookAt(...s.look); camera.updateProjectionMatrix();
    tv.position.set(...(s.tvPos || [0, 0, 0])); tv.rotation.y = s.tvRot || 0;
    shadowHolder.position.copy(tv.position); shadowHolder.rotation.y = tv.rotation.y;
    const w = s.words ?? 0; wordMat.opacity = Math.min(1, w * 1.4); words.visible = w > 0.01; words.position.y = 0;
    if (words.userData.l) { const k = (1 - w) * (1 - w); words.userData.l.rotation.y = k * 0.55; words.userData.r.rotation.y = -k * 0.55; }
    const g = s.glow ?? 1; glowL.material.opacity = (opts.gL ?? 0.42) * g; glowR.material.opacity = (opts.gR ?? 0.6) * g; glowV.material.opacity = 0.14 * g; poolL.material.opacity = 0.10 * g; poolR.material.opacity = 0.14 * g;
    for (const m of [glowL, glowR, glowV]) { m.position.x += 0; }
    const gs = s.glowSpread ?? 1; glowL.position.x = -2.9 * gs + tv.position.x * 0.9; glowR.position.x = 3.0 * gs + tv.position.x * 0.9; glowV.position.x = 0.3 + tv.position.x * 0.9;
    poolL.position.x = -4 * gs + tv.position.x; poolR.position.x = 4 * gs + tv.position.x;
    rimL.intensity = 5.5 * (s.rim ?? 1); rimR.intensity = 8 * (s.rim ?? 1); rimL.target.position.copy(tv.position).setY(2); rimR.target.position.copy(tv.position).setY(2);
    key.intensity = 1.1 * (s.key ?? 1); topL.intensity = 1.4 * (s.key ?? 1);
    const u = tv.userData.smat.uniforms; u.map.value = textures[s.screen || 'title']; u.mapB.value = textures[s.screenB || s.screen || 'title']; u.mixB.value = s.mixB || 0; u.gain.value = s.gain ?? 1.0; u.scan.value = s.scan ?? 0.22;
    const A = s.screen || 'title', Bn = s.screenB || A; u.vhsA.value = (A === 'title' ? 1 : 0) * (s.vhs ?? 1); u.vhsB.value = (Bn === 'title' ? 1 : 0) * (s.vhs ?? 1); u.chan.value = A === Bn ? 0 : Math.sin(Math.PI * (s.mixB || 0)); if (s.time !== undefined) u.time.value = s.time; if (s.card !== undefined) card.draw(s.card);
    bloom.strength = s.bloom ?? 0.24; bitsAmt = s.glow ?? 1; bits.visible = bitsAmt > 0.02;
  }
  function render(t = 0) { tick(t); composer.render(); }
  function setTime(t) { tv.userData.smat.uniforms.time.value = t; }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  // Render resolution, lowered by the story when frames come too slowly.
  function setPixelRatio(d) { renderer.setPixelRatio(d); composer.setPixelRatio(d); bloom.resolution.set(canvas.clientWidth, canvas.clientHeight); resize(); }
  return { apply, render, resize, setPixelRatio, rebuildEnvironment, tick, card, setTime, textures, tv, camera, scene, renderer, SX, SY };
}

export const SCREEN = { x: SX, y: SY, z: FRONT + 0.1, w: SW, h: SH };
