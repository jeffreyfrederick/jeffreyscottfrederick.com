// The /cartwave/ page's scroll story: the stops, what moves between them and
// which loop plays.
//
// Two modes. Pinned (wider than 760px): scrolling moves the camera through the
// stops. Flow (phones): the TV sits at the top, facing front, the title card
// assembles and then the app plays; the stops' text is ordinary text below.
import * as THREE from 'three';
import { createScene } from './scene.js';

const SY = 2.645;
const VID = ['playing', 'draw-notes', 'computer-keyboard', 'capture', 'studio-nes-switch', 'fix-list-apply'];
const wide = { cam: [0, 2.9, 22.8], look: [0, 3.0, 0] };
const right = { cam: [0, 2.9, 11.6], look: [0, 2.55, 0], tvPos: [3.1, 0, 0], tvRot: -0.42, glowSpread: 0.8 };
const left = { cam: [0, 2.9, 11.6], look: [0, 2.55, 0], tvPos: [-3.1, 0, 0], tvRot: 0.42, glow: 0.8, glowSpread: 0.7 };
const base = { fov: 32, tvPos: [0, 0, 0], tvRot: 0, words: 0, glow: 1, rim: 1, key: 1, glowSpread: 1, scan: 0.22, bloom: 0.24, gain: 1 };
// at: where the stop sits in the scroll (0..1); hold: how long the picture rests there
const STOPS = [
  { at: 0.000, hold: 0.025, ui: 'u-none', s: { cam: [0, SY, 3.95], look: [0, SY, 0.6], screen: 'title', glow: 0, rim: 0.15, key: 0.15, scan: 0.34, bloom: 0.3 } },
  { at: 0.085, hold: 0.000, ui: 'u-none', s: { cam: [0.15, SY - 0.45, 8.4], look: [0.1, SY - 0.55, 0.6], screen: 'title', glow: 0.35, rim: 0.7, key: 0.8 } },
  { at: 0.170, hold: 0.015, ui: 'u-hint', s: { cam: [0.5, 3.0, 13], look: [0, 2.65, 0], screen: 'title' } },
  { at: 0.270, hold: 0.010, ui: 'u-none', s: { ...wide, screen: 'title', words: 1 } },
  { at: 0.320, hold: 0.060, ui: 'u-intro', s: { ...wide, screen: 'playing', words: 1 } },
  { at: 0.480, hold: 0.050, ui: 'u-studio', s: { ...right, screen: 'playing' } },
  { at: 0.620, hold: 0.030, ui: 'u-f0', s: { ...left, screen: 'playing' } },
  { at: 0.680, hold: 0.030, ui: 'u-f1', s: { ...left, screen: 'draw-notes' } },
  { at: 0.740, hold: 0.030, ui: 'u-f2', s: { ...left, screen: 'computer-keyboard' } },
  { at: 0.800, hold: 0.030, ui: 'u-f3', s: { ...left, screen: 'capture' } },
  { at: 0.860, hold: 0.030, ui: 'u-f4', s: { ...left, screen: 'studio-nes-switch' } },
  { at: 0.920, hold: 0.025, ui: 'u-f5', s: { ...left, screen: 'fix-list-apply' } },
  { at: 1.000, hold: 0.000, ui: 'u-export', s: { cam: [0, 4.4, 15.5], look: [0.4, 2.5, 0], tvPos: [3.3, 0, 0], tvRot: -0.8, rim: 0.6, glowSpread: 0.8, screen: 'playing' } },
].map((x) => ({ ...x, s: { ...base, ...x.s } }));
// Phones: the whole TV, centred and facing front, without the words.
const PHONE = { ...base, cam: [0, 3.15, 11.8], look: [0, 3.05, 0], screen: 'title' };
// A loop starts loading when the scroll is this close to a stop that shows it.
const NEAR = 0.1;
// Reduced motion holds the tape at this moment: no roll, tear or burst, and its
// noise band clear of the name.
const CALM = 5.6;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function mix(A, B, t) {
  const o = {};
  for (const k of Object.keys(A)) { const a = A[k], b = B[k]; if (Array.isArray(a)) o[k] = a.map((v, i) => lerp(v, b[i], t)); else if (typeof a === 'number') o[k] = lerp(a, b, t); }
  o.screen = A.screen; o.screenB = B.screen; o.mixB = A.screen === B.screen ? 0 : clamp((t - 0.3) / 0.4);
  return o;
}
function stateAt(p) {
  let i = 0; while (i < STOPS.length - 1 && p >= STOPS[i + 1].at) i++;
  const A = STOPS[i], B = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const a = A.at + A.hold, b = B.at;
  const t = A === B || p <= a ? 0 : ease(clamp((p - a) / (b - a)));
  return { st: mix(A.s, B.s, t), i, t, A, B, raw: A === B || p <= a ? 0 : clamp((p - a) / (b - a)) };
}
// Reduced motion: the camera jumps to the nearer stop instead of gliding.
function snapAt(p) {
  const { A, B, raw } = stateAt(p);
  const S = raw < 0.5 ? A : B;
  return { st: mix(S.s, S.s, 0), A: S, B: S, raw: 0 };
}

/**
 * Starts the story. `media` is the folder of the loops and stills, `font` the
 * address of the 3D words' font. `alive()` turns false if the page gave up on
 * 3D while this was loading; then nothing is shown.
 */
export async function start({ media, font, alive }) {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const story = $('#story'), canvas = $('#stage');
  const blocks = [...document.querySelectorAll('[data-ui]')];
  const topbar = $('#topbar');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const flow = () => root.classList.contains('flow');

  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const cw = await createScene(canvas, { dpr, font, screens: [], words: ['PRESS', 'PLAY'], colL: 0xffa01e, colR: 0x2f6bff, colV: 0x7a4dff, gL: 0.5 });
  if (!alive()) { cw.renderer.dispose(); return false; }

  // Each loop: its still (a picture, for reduced motion and until the loop has
  // a frame) and its video, both loaded only when their stop is near.
  const maxAniso = cw.renderer.capabilities.getMaxAnisotropy();
  const pictures = new THREE.TextureLoader();
  const slots = Object.fromEntries(VID.map((n) => [n, { still: null, asked: false, video: null, tex: null }]));
  function want(n) {
    const s = slots[n];
    if (!s.asked) {
      s.asked = true;
      pictures.load(`${media}/${n}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; s.still = t; });
    }
    if (still.matches || s.video) return;
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    for (const [ext, type] of [['webm', 'video/webm'], ['mp4', 'video/mp4']]) {
      const src = document.createElement('source'); src.src = `${media}/${n}.${ext}`; src.type = type; v.append(src);
    }
    v.load();
    const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    s.video = v; s.tex = t;
  }
  const moving = (n) => !still.matches && slots[n].video && slots[n].video.readyState >= 2;
  const ready = (n) => n === 'title' || moving(n) || !!slots[n].still;
  // What the screen shows for a name: the loop once it has a frame, else its still.
  function pick(n) { if (n === 'title') return; const s = slots[n]; const t = moving(n) ? s.tex : s.still; if (t) cw.textures[n] = t; }

  let target = 0, cur = 0, last = performance.now();
  let t0 = performance.now();
  // A browser that moves the scene to another graphics card loses its context
  // for a moment. Cover it with the loader, and start the title card again.
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('live'));
  canvas.addEventListener('webglcontextrestored', () => {
    cw.rebuildEnvironment();
    t0 = performance.now(); phoneSwitch = null;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('live')));
  });
  let phoneSwitch = null; // when the phone's TV changed channel to the app
  const measure = () => { const max = story.offsetHeight - window.innerHeight; target = clamp(window.scrollY / Math.max(1, max)); };
  addEventListener('scroll', measure, { passive: true });
  new ResizeObserver(() => { cw.resize(); measure(); }).observe(canvas);
  measure(); cur = target;

  // The links to a stop ("See how it works", "See what it does") scroll the story to it.
  const stopOf = { how: 'u-studio', features: 'u-f0' };
  const goTo = (ui, now) => {
    const s = STOPS.find((x) => x.ui === ui);
    scrollTo({ top: story.offsetTop + (s.at + s.hold / 2) * (story.offsetHeight - innerHeight), behavior: 'instant' });
    if (now) { measure(); cur = target; } // focus lands on the stop at once, without the glide
  };
  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a[href^="#"]');
    if (!a || flow() || !(a.hash.slice(1) in stopOf)) return;
    e.preventDefault();
    goTo(stopOf[a.hash.slice(1)]);
  });
  // Keyboard focus on a link in a stop that isn't showing scrolls the story to that stop.
  document.addEventListener('focusin', (e) => {
    const b = e.target instanceof Element && e.target.closest('[data-ui]');
    if (!b || flow() || Number(b.style.opacity || 0) > 0.6) return;
    goTo(b.dataset.ui, true);
  });

  // Draw only while the TV is on screen.
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  // Sound cues (sounds.ts plays them if the sound switch is on). Each fires once
  // when its moment arrives and again only after it has passed; none while the
  // scroll is moving fast.
  const cue = (name) => document.dispatchEvent(new CustomEvent('cartwave:cue', { detail: name }));
  const armed = { words: true, channel: true, 'studio-nes': true, export: true };
  const edge = (key, on, off, fast) => {
    if (on && key !== 'channel') console.log('DBG edge', key, armed[key], fast);
    if (armed[key] && on) { armed[key] = false; if (!fast) cue(key); } else if (!armed[key] && off) armed[key] = true;
  };
  // How much of a stop's text is showing (as showUI fades it).
  const shown = (info, k) => {
    const S = STOPS[k], { A, B, raw } = info;
    if (A === S && B === S) return 1;
    if (A === S) return 1 - clamp(raw / 0.3);
    if (B === S) return clamp((raw - 0.7) / 0.3);
    return 0;
  };
  const REEL = STOPS.slice(6, 12);
  let prevCur = 0;

  let wasFlow = null;
  const slow = []; const MIN_DPR = 0.75; let strikes = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now;
    const isFlow = flow();
    if (isFlow !== wasFlow) {
      wasFlow = isFlow;
      // Flow lays the stops' text out as ordinary text: drop what the pinned story set.
      for (const el of [...blocks, topbar]) el.removeAttribute('style');
      cw.resize(); measure(); cur = target;
    }
    const tt = now / 1000;
    const tc = still.matches ? 1e6 : (now - t0) / 1000 - 0.25;
    let st, info = null;
    if (isFlow) {
      // The title card assembles, then the TV changes channel to the app.
      want('playing');
      if (phoneSwitch === null && tc > cw.card.END + 1.2 && ready('playing')) phoneSwitch = tc;
      const m = phoneSwitch === null ? 0 : still.matches ? 1 : clamp((tc - phoneSwitch) / 0.7);
      st = { ...PHONE, cam: [...PHONE.cam], screen: m >= 1 ? 'playing' : 'title', screenB: 'playing', mixB: m >= 1 ? 0 : m };
    } else {
      cur = still.matches ? target : lerp(cur, target, 1 - Math.exp(-dt * 7));
      if (Math.abs(cur - target) < 0.00005) cur = target;
      for (const s of STOPS) if (s.s.screen !== 'title' && Math.abs(cur - s.at) < NEAR) want(s.s.screen);
      info = still.matches ? snapAt(cur) : stateAt(cur);
      st = info.st;
      if (visible) showUI(info);
      topbar.style.opacity = clamp((cur - 0.25) / 0.05).toFixed(3);
    }
    // Only the loop on screen plays.
    for (const n of VID) {
      const v = slots[n].video; if (!v) continue;
      const on = visible && ((st.screen === n && st.mixB < 1) || (st.screenB === n && st.mixB > 0));
      if (on && v.paused) v.play().catch(() => {}); else if (!on && !v.paused) v.pause();
    }
    if (!visible) return;
    pick(st.screen); pick(st.screenB);
    // A screen whose picture hasn't arrived yet keeps the one before it.
    if (!ready(st.screenB)) { st.screenB = st.screen; st.mixB = 0; }
    if (!ready(st.screen)) { st.screen = st.screenB; st.mixB = 0; }
    if (Math.random() < 0.03) console.log('DBG f', !!info, cur.toFixed(3), st.words.toFixed(2), visible);
    if (info) {
      // Fast: the story moving more than a quarter of its length a second, or
      // the smoothed scroll still far from where the visitor has scrolled to.
      const fast = Math.abs(cur - prevCur) / Math.max(dt, 1e-3) > 0.25 || Math.abs(target - cur) > 0.05;
      edge('words', st.words > 0.3, st.words < 0.05, fast);
      const reel = REEL.includes(info.A) && REEL.includes(info.B) && info.A !== info.B;
      edge('channel', reel && st.mixB > 0.05, st.mixB === 0, fast);
      edge('studio-nes', shown(info, 10) > 0.6, shown(info, 10) < 0.05, fast);
      edge('export', shown(info, 12) > 0.6, shown(info, 12) < 0.05, fast);
    }
    prevCur = cur;
    if (!still.matches) {
      // gentle idle float so the picture is never dead still
      st.tvRot += Math.sin(tt * 0.5) * 0.012; st.cam = [st.cam[0] + Math.sin(tt * 0.31) * 0.03, st.cam[1] + Math.cos(tt * 0.27) * 0.02, st.cam[2]];
    }
    cw.card.draw(tc); cw.setTime(still.matches ? CALM : tt);
    st.vhs = still.matches ? 0.5 : Math.min(1, 0.3 + Math.max(0, tc - cw.card.END) * 0.7);
    cw.apply(st); cw.render(still.matches ? 2.0 : tt);
    // Smooth first: two seconds in a row under 50 frames a second, draw fewer
    // pixels (down to 0.75 of a CSS pixel), never more. Skips the first second
    // and gaps from a hidden tab.
    if (now - t0 > 1000 && raw < 0.25) {
      slow.push(raw);
      if (slow.length === 60) {
        const avg = slow.reduce((a, b) => a + b) / 60; slow.length = 0;
        strikes = avg > 1 / 50 ? strikes + 1 : 0;
        if (strikes === 2 && dpr > MIN_DPR) { strikes = 0; dpr = Math.max(MIN_DPR, +(dpr * 0.8).toFixed(3)); cw.setPixelRatio(dpr); }
      }
    }
  }

  function showUI(info) {
    const { A, B, raw } = info;
    for (const el of blocks) {
      const id = el.dataset.ui; let o = 0, dy = 0;
      if (A.ui === id && B.ui === id) o = 1;
      else if (A.ui === id) { o = 1 - clamp(raw / 0.3); dy = -raw * 30; }
      else if (B.ui === id) { o = clamp((raw - 0.7) / 0.3); dy = (1 - clamp((raw - 0.55) / 0.45)) * 34; }
      el.style.opacity = o.toFixed(3); el.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
      el.style.setProperty('--dy', dy.toFixed(1) + 'px');
    }
  }

  requestAnimationFrame(frame);
  // The loader goes once two frames are drawn, unless the context was lost meanwhile.
  const gl = cw.renderer.getContext();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!gl.isContextLost()) root.classList.add('live'); }));
  return true;
}
