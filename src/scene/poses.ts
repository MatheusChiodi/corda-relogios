import { MathUtils } from 'three';

/**
 * Camera script. Angles in radians around the watch: `az` 0 looks from six
 * o'clock, `el` is the height above the desk. `x`/`y` slide the subject across
 * the frame (fractions of the screen) to leave room for the text.
 */
export type Pose = {
  az: number;
  el: number;
  dist: number;
  fov: number;
  target: [number, number, number];
  focus: [number, number, number];
  /** Depth in focus, in watch radii. */
  range: number;
  blur: number;
  x: number;
  y: number;
  lid: number;
  explode: number;
  /** Dims reflections and sun, for angles that face a softbox. */
  light?: number;
};

type Entry = Pose & { portrait?: Partial<Pose> };

const poses: Record<string, Entry> = {
  abertura: {
    az: 0.42, el: 0.74, dist: 9.6, fov: 25, target: [0.05, 0.25, 0], focus: [0.1, 0.3, 0.3], range: 3, blur: 4,
    x: 0.2, y: 0.05, lid: 1, explode: 0,
    portrait: { dist: 13.5, el: 0.86, x: 0.01, y: -0.2, target: [0, 0.2, 0] },
  },
  mostrador: {
    az: -0.3, el: 0.56, dist: 4.1, fov: 24, target: [0.05, 0.28, -0.05], focus: [0.1, 0.29, 0.1], range: 1.1, blur: 5,
    x: 0.27, y: 0.02, lid: 1, explode: 0,
    portrait: { dist: 5, x: 0, y: -0.16 },
  },
  coroa: {
    az: 1.62, el: 0.4, dist: 3.5, fov: 24, target: [1.1, 0.2, 0], focus: [1.2, 0.22, 0], range: 0.7, blur: 5,
    x: 0.23, y: 0.02, lid: 1, explode: 0,
    portrait: { dist: 4.8, x: 0, y: -0.16 },
  },
  corrente: {
    az: 2.25, el: 0.42, dist: 4.4, fov: 24, target: [1.95, 0.05, 0.55], focus: [1.98, 0.08, 0.6], range: 0.8, blur: 5,
    x: 0.13, y: 0.04, lid: 1, explode: 0,
    portrait: { dist: 5.8, x: 0, y: -0.16 },
  },
  fechado: {
    az: 0.12, el: 0.5, dist: 9.4, fov: 25, target: [0, 0.35, 0], focus: [0, 0.3, 0.3], range: 2.4, blur: 3.5,
    x: 0.16, y: 0.1, lid: 1, explode: 0,
    portrait: { dist: 14.5, x: 0, y: -0.12 },
  },
  camadas: {
    az: 0.34, el: 0.3, dist: 10.6, fov: 25, target: [0, 1.36, 0], focus: [0, 1.3, 0.3], range: 3.4, blur: 3,
    x: 0.17, y: 0, lid: 1, explode: 1,
    portrait: { dist: 15.5, x: 0, y: -0.13 },
  },
  engrenagens: {
    az: 0.62, el: 0.72, dist: 4.1, fov: 25, target: [0.05, 0.92, 0.1], focus: [0.1, 0.95, 0.15], range: 1.7, blur: 3.5,
    x: 0.2, y: 0, lid: 1, explode: 1.7, light: 0.5,
    portrait: { dist: 6.4, x: 0, y: -0.16 },
  },
  montagem: {
    az: -0.2, el: 0.62, dist: 8.4, fov: 25, target: [0, 0.3, 0], focus: [0, 0.3, 0.2], range: 2.4, blur: 3.5,
    x: 0.17, y: 0, lid: 1, explode: 0,
    portrait: { dist: 13.5, x: 0, y: -0.18 },
  },
  colecao: {
    az: 0.24, el: 0.95, dist: 8.9, fov: 25, target: [0.1, 0.25, 0], focus: [0, 0.3, 0.1], range: 2.4, blur: 3.5,
    x: 0.25, y: 0.03, lid: 1, explode: 0,
    portrait: { dist: 13.5, x: 0, y: -0.27 },
  },
  gravacao: {
    az: -0.06, el: 1.12, dist: 5.6, fov: 25, target: [0.04, 0.4, 0], focus: [0, 0.43, 0], range: 1.4, blur: 3.5,
    x: 0.22, y: 0, lid: 0, explode: 0,
    portrait: { dist: 9, x: 0, y: -0.2 },
  },
  reserva: {
    az: -0.3, el: 0.6, dist: 6.6, fov: 25, target: [0.05, 0.3, 0], focus: [0, 0.4, 0.2], range: 1.8, blur: 4,
    x: 0.23, y: 0.02, lid: 0, explode: 0,
    portrait: { dist: 13, x: 0, y: -0.3 },
  },
};

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const keys = ['az', 'el', 'dist', 'fov', 'range', 'blur', 'x', 'y', 'lid', 'explode'] as const;

export const mixPose = (out: Pose, from: string, to: string, t: number, portrait: boolean) => {
  const pick = (id: string): Pose => {
    const entry = poses[id] ?? poses.abertura;
    return portrait && entry.portrait ? { ...entry, ...entry.portrait } : entry;
  };
  const a = pick(from);
  const b = pick(to);
  const k = ease(MathUtils.clamp(t, 0, 1));
  for (const key of keys) out[key] = MathUtils.lerp(a[key], b[key], k);
  out.light = MathUtils.lerp(a.light ?? 1, b.light ?? 1, k);
  for (let i = 0; i < 3; i++) {
    out.target[i] = MathUtils.lerp(a.target[i], b.target[i], k);
    out.focus[i] = MathUtils.lerp(a.focus[i], b.focus[i], k);
  }
  return out;
};

export const emptyPose = (): Pose => ({
  ...poses.abertura, target: [0, 0, 0], focus: [0, 0, 0],
});
