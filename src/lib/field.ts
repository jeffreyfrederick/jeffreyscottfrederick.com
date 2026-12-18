/**
 * Geometry for the perspective grid ("field"), shared by the build-time SVG
 * fallback (/field.svg) and the animated canvas in BackgroundField.astro.
 *
 * All coordinates are in a 1440 × 4400 mesh space; callers scale them to the screen.
 * `t` is time in seconds and drives a slow swell of the surface.
 */

export const MESH_W = 1440;
export const MESH_H = 4400;

/** Undulation amplitude ("swell") and line strength from the reference. */
const SWELL = 2;
const STRENGTH = 0.7;

// Camera: horizon line, eye height, focal length, near-plane offset, centre.
const H = 250;
const CAM_H = 0.8;
const F = 640;
const Z0 = 0.5;
const CX = 720;

/**
 * A droplet landing on the surface at (x, z) at time `t0`: a ring of waves
 * spreads from the impact, thinning as it widens and dying away over a few
 * seconds. Used once, as the home page opens.
 */
export type Ripple = { x: number; z: number; t0: number };

const RIPPLE = {
  /** Initial height of the dent, in surface units (the camera sits at 0.8). */
  amp: 0.17,
  /** Ring speed (units/s), wavelength, packet width and decay time (s). */
  speed: 2.5,
  wavelength: 1.5,
  width: 1.35,
  decay: 1.6,
  /** After this many seconds the ripple is flat enough to stop computing. */
  life: 6,
};

function rippleHeight(x: number, z: number, t: number, r: Ripple): number {
  const age = t - r.t0;
  if (age <= 0 || age >= RIPPLE.life) return 0;
  const d = Math.hypot(x - r.x, z - r.z);
  const front = d - RIPPLE.speed * age;
  const envelope = Math.exp(-((front / RIPPLE.width) ** 2));
  if (envelope < 1e-4) return 0;
  // Negative first: the droplet pushes the surface down, then it rebounds in rings.
  return (
    -RIPPLE.amp *
    Math.exp(-age / RIPPLE.decay) *
    envelope *
    Math.cos((2 * Math.PI * front) / RIPPLE.wavelength) /
    Math.sqrt(1 + d)
  );
}

function surface(x: number, z: number, t: number, ripple: Ripple | null): number {
  const A = SWELL;
  return (ripple ? rippleHeight(x, z, t, ripple) : 0) + (
    A * 0.06 * Math.sin(1.3 * x + 0.9 * z + t * 0.6) +
    A * 0.04 * Math.sin(0.7 * x - 1.6 * z + t * 0.4) +
    A * 0.34 * Math.exp(-((x - 3) ** 2) / 3) * (0.55 + 0.45 * Math.sin(0.7 * z - 0.4 + t * 0.5)) * Math.min(1, z / 2.5)
  );
}

// Below the hero the floor keeps coming toward the viewer and bends smoothly
// downward, so the same mesh runs the full height of the page.
const Z_NEAR = 0.25;
const S_REF = F / (Z_NEAR + Z0);
const S_MAX = F / Z0;
const BEND = 9;

/** A sample on the surface: `v` is depth z (mode 0) or extension progress e (mode 1). */
type Sample = { x: number; mode: 0 | 1; v: number };

/** Project a sample to mesh space. `t = null` projects the flat (un-swollen) grid. */
function project(s: Sample, t: number | null, ripple: Ripple | null = null): [number, number] {
  if (s.mode === 0) {
    const sc = F / (s.v + Z0);
    const h = t === null ? 0 : surface(s.x, s.v, t, ripple);
    return [CX + s.x * sc, H + (CAM_H - h) * sc];
  }
  const sc = S_REF + s.v * (S_MAX - S_REF);
  const z = F / sc - Z0;
  const h = t === null ? 0 : surface(s.x, z, t, ripple);
  return [CX + s.x * sc, H + CAM_H * S_REF + CAM_H * (sc - S_REF) * (1 + BEND * s.v) - h * sc];
}

function baseY(e: number): number {
  const s = S_REF + e * (S_MAX - S_REF);
  return H + CAM_H * S_REF + CAM_H * (s - S_REF) * (1 + BEND * e);
}

/** Rows in the extension march down the page with a gently growing gap. */
function extensionRows(): number[] {
  const out: number[] = [];
  const yRef = baseY(0);
  const yEnd = baseY(1);
  let e = 0;
  let y0 = yRef;
  for (;;) {
    const target = y0 + 144 + (y0 - yRef) * 0.02;
    if (target > yEnd) break;
    let lo = e;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (baseY(mid) < target) lo = mid;
      else hi = mid;
    }
    e = hi;
    y0 = baseY(e);
    out.push(e);
  }
  return out;
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  // Accumulate like the reference so the sample positions match exactly.
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}

export type FieldLine = {
  samples: Sample[];
  opacity: number;
  /** Projected points, refilled by `update()`: x0, y0, x1, y1, … */
  points: Float64Array;
  minY: number;
  maxY: number;
};

export type FieldLabel = {
  /** Text for the square's number (bottom-right) and its row number (top-left). */
  n: string;
  r: string;
  /** Corners: bottom-right, bottom-left, top-right, top-left. */
  corners: [Sample, Sample, Sample, Sample];
  /** Flat-grid y of the bottom-right corner, for cheap culling. */
  y: number;
};

export type LabelPlacement = {
  /** Canvas/SVG transform (a, b, c, d, e, f) for each of the two labels. */
  num: [number, number, number, number, number, number];
  row: [number, number, number, number, number, number];
  opacity: number;
};

export const LABEL_OPACITY = STRENGTH * 0.26;

/** Mesh-space vertical mask: fades the grid in below the horizon and out at the bottom. */
export const FADE_STOPS: [number, number][] = [
  [0.057, 0],
  [0.091, 1],
  [0.94, 0.85],
  [1, 0],
];

export class Field {
  readonly lines: FieldLine[] = [];
  readonly labels: FieldLabel[] = [];
  /** An optional droplet ripple travelling across the surface. */
  ripple: Ripple | null = null;

  constructor() {
    const ext = extensionRows();
    const Z_MAX = 8;
    const zs = range(0.25, Z_MAX, 0.2);
    const xsRow = range(-7, 7.001, 0.2);
    const xsCol = range(-7, 7.001, 0.25);

    const add = (samples: Sample[], opacity: number) =>
      this.lines.push({ samples, opacity: Math.min(1, opacity), points: new Float64Array(samples.length * 2), minY: 0, maxY: 0 });

    for (const z of zs) {
      const near = 1 - z / Z_MAX;
      add(xsRow.map((x) => ({ x, mode: 0, v: z })), STRENGTH * (0.08 + 0.42 * near * near));
    }
    for (const e of ext) add(xsRow.map((x) => ({ x, mode: 1, v: e })), STRENGTH * 0.26);
    const zDesc = [...zs].reverse();
    for (const x of xsCol) {
      const col: Sample[] = zDesc.map((z) => ({ x, mode: 0, v: z }));
      for (let j = 1; j <= 60; j++) col.push({ x, mode: 1, v: j / 60 });
      add(col, STRENGTH * 0.26 * (1 - Math.abs(x) / 8));
    }

    // Number the grid squares: rows top to bottom, columns left to right.
    // Which squares get a number is decided once, on the flat grid.
    const rows: { mode: 0 | 1; v: number }[] = [
      ...zDesc.map((v) => ({ mode: 0 as const, v })),
      ...ext.map((v) => ({ mode: 1 as const, v })),
    ];
    const at = (ri: number, ci: number): Sample => ({ x: xsCol[ci], ...rows[ri] });
    const rowNo = new Map<number, number>();
    const pad = (n: number) => String(n).padStart(2, '0');

    for (let ri = 0; ri + 1 < rows.length; ri++) {
      for (let ci = 0; ci + 1 < xsCol.length; ci++) {
        const tl = project(at(ri, ci), null);
        const bl = project(at(ri + 1, ci), null);
        const br = project(at(ri + 1, ci + 1), null);
        const w = br[0] - bl[0];
        const h = bl[1] - tl[1];
        if (w < 44 || h < 22 || br[0] - 30 < 0 || br[0] > MESH_W || br[1] < 330 || br[1] > 4380) continue;
        const r = ri + 1;
        const c = ci + 1;
        if (!rowNo.has(r)) rowNo.set(r, rowNo.size);
        this.labels.push({
          n: pad(this.labels.length),
          r: pad(rowNo.get(r)!),
          corners: [at(r, c), at(r, c - 1), at(r - 1, c), at(r - 1, c - 1)],
          y: br[1],
        });
      }
    }
  }

  /** Re-project every line for time `t`. */
  update(t: number): void {
    for (const line of this.lines) {
      let minY = Infinity;
      let maxY = -Infinity;
      line.samples.forEach((s, i) => {
        const [x, y] = project(s, t, this.ripple);
        line.points[i * 2] = x;
        line.points[i * 2 + 1] = y;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      });
      line.minY = minY;
      line.maxY = maxY;
    }
  }

  /**
   * Where to draw a label at time `t`: a transform that lays the text flat on
   * its grid square (100 units = one square), capped at ~9 units tall.
   */
  placeLabel(label: FieldLabel, t: number): LabelPlacement {
    const [p, pl, pt, q] = label.corners.map((s) => project(s, t, this.ripple));
    const lay = (u: number[], v: number[], o: number[]) => {
      const depth = (Math.hypot(v[0], v[1]) / 100) * 8;
      const k = (depth > 9 ? 9 / depth : 1) / 100;
      return [u[0] * k, u[1] * k, v[0] * k, v[1] * k, o[0], o[1]] as LabelPlacement['num'];
    };
    const y = p[1];
    const fade = y < 400 ? Math.max(0, (y - 250) / 150) : y > 4130 ? Math.max(0, (4400 - y) / 270) : 1;
    return {
      num: lay([p[0] - pl[0], p[1] - pl[1]], [p[0] - pt[0], p[1] - pt[1]], p),
      row: lay([pt[0] - q[0], pt[1] - q[1]], [pl[0] - q[0], pl[1] - q[1]], q),
      opacity: LABEL_OPACITY * fade,
    };
  }
}

/** Label text offsets relative to each label's transform origin. */
export const LABEL_OFFSETS = { num: { x: -5, y: -5.5 }, row: { x: 5, y: 10.5 } } as const;

/** The resting field as a static SVG: the no-JavaScript and reduced-data fallback. */
export function buildFieldSvg(): string {
  const field = new Field();
  field.update(0);
  const n1 = (v: number) => v.toFixed(1);
  const vis = (x: number, y: number) => x >= -40 && x <= 1480 && y >= 150 && y <= 4450;

  const paths = field.lines
    .map((line) => {
      const p = line.points;
      const count = p.length / 2;
      let d = '';
      let pen = false;
      for (let i = 0; i < count; i++) {
        const near = [i - 1, i, i + 1].some((j) => j >= 0 && j < count && vis(p[j * 2], p[j * 2 + 1]));
        if (near) {
          d += (pen ? 'L' : 'M') + n1(p[i * 2]) + ' ' + n1(p[i * 2 + 1]);
          pen = true;
        } else pen = false;
      }
      return d ? `<path d="${d}" stroke-opacity="${line.opacity.toFixed(3)}"/>` : '';
    })
    .join('');

  const labels = field.labels
    .map((label) => {
      const { num, row, opacity } = field.placeLabel(label, 0);
      if (opacity < 0.001) return '';
      const m = (v: number[]) => v.map((n, i) => (i < 4 ? n.toFixed(4) : n1(n))).join(' ');
      const o = opacity.toFixed(3);
      return (
        `<text transform="matrix(${m(num)})" x="${LABEL_OFFSETS.num.x}" y="${LABEL_OFFSETS.num.y}" text-anchor="end" opacity="${o}">${label.n}</text>` +
        `<text transform="matrix(${m(row)})" x="${LABEL_OFFSETS.row.x}" y="${LABEL_OFFSETS.row.y}" opacity="${o}">${label.r}</text>`
      );
    })
    .join('');

  const stops = FADE_STOPS.map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MESH_W} ${MESH_H}" width="${MESH_W}" height="${MESH_H}">` +
    `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="${MESH_H}" gradientUnits="userSpaceOnUse">${stops}</linearGradient>` +
    `<mask id="m"><rect width="${MESH_W}" height="${MESH_H}" fill="url(#fade)"/></mask></defs>` +
    `<g mask="url(#m)" fill="none" stroke="#edeae2" stroke-width="1">${paths}</g>` +
    `<g fill="#edeae2" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="8" letter-spacing="0.48">${labels}</g>` +
    `</svg>`
  );
}
