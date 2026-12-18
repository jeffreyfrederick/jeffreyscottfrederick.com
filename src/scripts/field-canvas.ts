/**
 * Animates the background grid on a fixed canvas.
 *
 * Why JavaScript: the swell is a function of time evaluated across ~10k mesh
 * points; CSS can't animate that, and regenerating SVG per frame is too costly.
 *
 * Cost controls:
 * - draws at most 30 frames per second, only while the tab is visible;
 * - redraws only on scroll/resize when motion is reduced or data saving is on;
 * - culls lines and labels outside the viewport;
 * - the blurred frost strips are drawn at reduced resolution (they're blurred anyway).
 *
 * If anything here fails, the static SVG fallback stays visible.
 */
import { Field, FADE_STOPS, LABEL_OFFSETS, MESH_H, MESH_W, type LabelPlacement } from '../lib/field';

const FRAME_MS = 1000 / 30;
const LINE_RGB = '237 234 226';

/** Where the opening droplet lands (surface units: right of centre, mid-distance) and when (s). */
const DROP = { x: 1.6, z: 2.1, t0: 0 };

/**
 * `drop`: let a droplet hit the grid shortly after it starts, sending a
 * ripple across it. Only when motion is allowed; with reduced motion the
 * clock never advances, so the ripple never plays.
 */
export function startField(root: HTMLElement, { drop = false } = {}): void {
  const sharp = root.querySelector<HTMLCanvasElement>('.field__sharp');
  const ctx = sharp?.getContext('2d');
  if (!sharp || !ctx) return;

  const frosts = Array.from(root.querySelectorAll<HTMLCanvasElement>('.field__frost canvas')).flatMap((canvas) => {
    const c = canvas.getContext('2d');
    const fade = JSON.parse(canvas.dataset.fade ?? '[]') as [number, number][];
    return c ? [{ canvas, ctx: c, res: Number(canvas.dataset.res) || 1, labels: 'labels' in canvas.dataset, fade, left: 0 }] : [];
  });

  const field = new Field();
  if (drop) field.ripple = DROP;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 720px)');
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

  let vw = 0;
  let vh = 0;
  let dpr = 1;
  let scale = 1;

  function resize() {
    vw = root.clientWidth;
    vh = root.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Fill the width on desktop; on tall, narrow screens keep the grid large enough to read.
    scale = Math.max(vw / MESH_W, vh / 1100);
    sharp!.width = Math.round(vw * dpr);
    sharp!.height = Math.round(vh * dpr);
    for (const f of frosts) {
      f.left = f.canvas.getBoundingClientRect().left - root.getBoundingClientRect().left;
      f.canvas.width = Math.max(1, Math.round(f.canvas.clientWidth * dpr * f.res));
      f.canvas.height = Math.max(1, Math.round(vh * dpr * f.res));
    }
  }

  /** How far down the mesh the viewport is, in mesh units. */
  function meshOffset(): number {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const travel = Math.max(0, MESH_H - vh / scale);
    const y = Math.min(Math.max(window.scrollY, 0), maxScroll);
    // Scroll 1:1 with the page, but never so slowly that the end of the page
    // stops short of the end of the mesh.
    return Math.min(travel, Math.min(y / scale, (y / maxScroll) * travel));
  }

  type Target = {
    ctx: CanvasRenderingContext2D;
    left: number;
    width: number;
    res: number;
    labels: boolean;
    /** Horizontal feathering as [position 0–1, alpha] stops across the canvas. */
    fade?: [number, number][];
  };

  /**
   * Render the grid into one canvas. Every layer, including the blurred frost
   * strips, is drawn as vectors at its own resolution. (Shrinking a copy of
   * the sharp canvas instead drops hairlines between pixels, which the blur
   * then smears into visible aliasing.)
   */
  function render(target: Target, off: number, placements: (LabelPlacement & { n: string; r: string })[]) {
    const c = target.ctx;
    const d = dpr * target.res;
    const k = d * scale;
    const ox = (vw / 2 - target.left) * d - (MESH_W / 2) * k;
    const oy = -off * k;
    const top = off - 20;
    const bottom = off + vh / scale + 20;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);

    // Lines.
    c.setTransform(k, 0, 0, k, ox, oy);
    c.lineWidth = 1 / scale;
    for (const line of field.lines) {
      if (line.maxY < top || line.minY > bottom) continue;
      const p = line.points;
      c.strokeStyle = `rgb(${LINE_RGB} / ${line.opacity})`;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
      c.stroke();
    }

    // Fade the mesh in below the horizon and out at the very bottom.
    const fade = c.createLinearGradient(0, 0, 0, MESH_H);
    for (const [o, a] of FADE_STOPS) fade.addColorStop(o, `rgb(0 0 0 / ${a})`);
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(-ox / k - 10, top, target.width / scale + 20, bottom - top);
    c.globalCompositeOperation = 'source-over';

    if (target.labels) drawLabels(c, k, ox, oy, placements);
    if (target.fade?.length) feather(c, target.fade);
  }

  function feather(c: CanvasRenderingContext2D, stops: [number, number][]) {
    const { width, height } = c.canvas;
    const g = c.createLinearGradient(0, 0, width, 0);
    for (const [o, a] of stops) g.addColorStop(o, `rgb(0 0 0 / ${a})`);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = g;
    c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = 'source-over';
  }

  function drawLabels(
    c: CanvasRenderingContext2D,
    k: number,
    ox: number,
    oy: number,
    placements: (LabelPlacement & { n: string; r: string })[],
  ) {
    // Square numbers, laid flat on the grid.
    c.font = '8px "JetBrains Mono", ui-monospace, monospace';
    c.fillStyle = `rgb(${LINE_RGB})`;
    const place = (m: LabelPlacement['num']) =>
      c.setTransform(k * m[0], k * m[1], k * m[2], k * m[3], k * m[4] + ox, k * m[5] + oy);
    for (const { num, row, opacity, n, r } of placements) {
      c.globalAlpha = opacity;
      place(num);
      c.textAlign = 'right';
      c.fillText(n, LABEL_OFFSETS.num.x, LABEL_OFFSETS.num.y);
      place(row);
      c.textAlign = 'left';
      c.fillText(r, LABEL_OFFSETS.row.x, LABEL_OFFSETS.row.y);
    }
    c.globalAlpha = 1;
  }

  function draw(t: number) {
    const off = meshOffset();
    const top = off - 20;
    const bottom = off + vh / scale + 20;

    field.update(t);
    const placements: (LabelPlacement & { n: string; r: string })[] = [];
    for (const label of field.labels) {
      if (label.y < top - 60 || label.y > bottom + 60) continue;
      const placed = field.placeLabel(label, t);
      if (placed.opacity >= 0.001) placements.push({ ...placed, n: label.n, r: label.r });
    }

    render({ ctx: ctx!, left: 0, width: vw, res: 1, labels: true }, off, placements);
    if (!narrow.matches) {
      for (const f of frosts) {
        render({ ctx: f.ctx, left: f.left, width: f.canvas.clientWidth, res: f.res, labels: f.labels, fade: f.fade }, off, placements);
      }
    }
  }

  let t = 0;
  let lastNow = 0;
  let lastDraw = -Infinity;
  let raf = 0;
  let dirty = true;

  const moving = () => !reduceMotion.matches && !saveData && !document.hidden;

  function tick(now: number) {
    raf = 0;
    const live = moving();
    if (live) {
      if (lastNow) t += Math.min(now - lastNow, 100) / 1000;
      lastNow = now;
    } else {
      lastNow = 0;
    }
    if (dirty || (live && now - lastDraw >= FRAME_MS)) {
      draw(t);
      lastDraw = now;
      dirty = false;
      root.classList.add('is-live');
    }
    if (live) request();
  }

  function request() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function invalidate() {
    dirty = true;
    request();
  }

  resize();
  request();

  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      resize();
      invalidate();
    });
  });
  window.addEventListener('scroll', invalidate, { passive: true });
  document.addEventListener('visibilitychange', invalidate);
  reduceMotion.addEventListener('change', invalidate);
  narrow.addEventListener('change', () => {
    resize();
    invalidate();
  });
  // Page height changes (fonts loading, content) shift the scroll mapping.
  new ResizeObserver(invalidate).observe(document.body);
  // Labels use JetBrains Mono; redraw once it's available.
  document.fonts?.ready.then(invalidate);
}
