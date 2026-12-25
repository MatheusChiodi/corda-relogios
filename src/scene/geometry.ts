import * as THREE from 'three';

type P = [number, number];

/** Replaces each corner of a polyline by a small fillet, so edges catch light like machined metal. */
const fillet = (points: P[], radius: number, closed: boolean, steps = 6) => {
  const out: THREE.Vector2[] = [];
  const n = points.length;
  points.forEach((p, i) => {
    const current = new THREE.Vector2(...p);
    if (!closed && (i === 0 || i === n - 1)) return void out.push(current);
    const a = new THREE.Vector2(...points[(i - 1 + n) % n]).sub(current);
    const b = new THREE.Vector2(...points[(i + 1) % n]).sub(current);
    const r = Math.min(radius, a.length() * 0.45, b.length() * 0.45);
    const start = current.clone().add(a.setLength(r));
    const end = current.clone().add(b.setLength(r));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      out.push(
        new THREE.Vector2(
          (1 - t) ** 2 * start.x + 2 * t * (1 - t) * current.x + t * t * end.x,
          (1 - t) ** 2 * start.y + 2 * t * (1 - t) * current.y + t * t * end.y
        )
      );
    }
  });
  return out;
};

/** Planar mapping seen from above: u to the right (3h), v up (12h). */
export const planarUv = (geometry: THREE.BufferGeometry, radius: number) => {
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / (2 * radius) + 0.5;
    uv[i * 2 + 1] = -position.getZ(i) / (2 * radius) + 0.5;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
};

/** Turned part. The profile goes from the bottom, along the outside, to the top. */
export const turned = (points: P[], radius = 0.012, segments = 160) =>
  new THREE.LatheGeometry(fillet(points, radius, false), segments);

/** Turned ring with vertical ridges, as in coin edges and crowns. */
export const fluted = (
  radiusAt: (t: number) => number,
  height: number,
  ridges: number,
  depth: number,
  rows = 14
) => {
  const around = ridges * 8;
  const geometry = new THREE.CylinderGeometry(1, 1, height, around, rows, true);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) / height + 0.5;
    const angle = Math.atan2(position.getZ(i), position.getX(i));
    const mask = Math.min(1, Math.sin(Math.PI * t) * 2.6);
    const r = radiusAt(t) - depth * mask * (0.5 + 0.5 * Math.cos(angle * ridges)) ** 1.6;
    position.setX(i, Math.cos(angle) * r);
    position.setZ(i, Math.sin(angle) * r);
  }
  geometry.computeVertexNormals();
  return geometry;
};

const lieFlat = (shape: THREE.Shape, depth: number, bevel: number, curveSegments = 24) => {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0005, depth - bevel * 2),
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments,
  });
  geometry.translate(0, 0, bevel);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
};

/** Wheel with rounded teeth, crossed out into spokes. `r` is the pitch radius. */
export const gear = (r: number, teeth: number, spokes: number, depth = 0.026) => {
  const module = (2 * r) / teeth;
  const outer = r + module * 0.75;
  const root = r - module * 0.95;
  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();
  const at = (radius: number, angle: number): P => [Math.cos(angle) * radius, Math.sin(angle) * radius];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    if (i === 0) shape.moveTo(...at(root, a - step * 0.27));
    else shape.lineTo(...at(root, a - step * 0.27));
    shape.lineTo(...at(r, a - step * 0.23));
    shape.lineTo(...at(outer - module * 0.18, a - step * 0.13));
    shape.lineTo(...at(outer, a));
    shape.lineTo(...at(outer - module * 0.18, a + step * 0.13));
    shape.lineTo(...at(r, a + step * 0.23));
    shape.lineTo(...at(root, a + step * 0.27));
  }
  shape.closePath();
  if (spokes) {
    const rim = root - Math.max(0.02, r * 0.09);
    const hub = r * 0.26;
    const half = r * 0.05;
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * Math.PI * 2;
      const a1 = ((i + 1) / spokes) * Math.PI * 2;
      const points: P[] = [];
      const outerInset = half / rim;
      const innerInset = half / hub;
      for (let s = 0; s <= 12; s++) points.push(at(rim, a0 + outerInset + ((a1 - a0 - 2 * outerInset) * s) / 12));
      for (let s = 0; s <= 6; s++) points.push(at(hub, a1 - innerInset - ((a1 - a0 - 2 * innerInset) * s) / 6));
      shape.holes.push(new THREE.Path(points.map(([x, y]) => new THREE.Vector2(x, y))));
    }
  }
  return lieFlat(shape, depth, Math.min(0.0035, module * 0.12), 8);
};

/** Escape wheel: 15 raked teeth. */
export const escapeWheel = (r: number, depth = 0.02) => {
  const shape = new THREE.Shape();
  const teeth = 15;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const point = (radius: number, offset: number): P => [
      Math.cos(a + offset) * radius,
      Math.sin(a + offset) * radius,
    ];
    if (i === 0) shape.moveTo(...point(r * 0.7, 0));
    else shape.lineTo(...point(r * 0.7, 0));
    shape.lineTo(...point(r * 0.76, 0.12));
    shape.lineTo(...point(r, 0.28));
    shape.lineTo(...point(r * 0.99, 0.33));
    shape.lineTo(...point(r * 0.7, 0.2));
  }
  shape.closePath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.16, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return lieFlat(shape, depth, 0.002, 12);
};

/** Flat plate with bevelled edge. Points are [x, z] as seen from above. */
export const plate = (points: P[], depth: number, corner: number, bevel = 0.007, holes: [number, number, number][] = []) => {
  const shape = new THREE.Shape(
    fillet(points.map(([x, z]) => [x, -z] as P), corner, true, 10)
  );
  for (const [x, z, r] of holes) {
    const hole = new THREE.Path();
    hole.absarc(x, -z, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return lieFlat(shape, depth, bevel, 32);
};

/** Bridge arm: wide foot at `from`, round eye at `to`. */
export const arm = (from: P, to: P, foot: number, eye: number, depth: number) => {
  const direction = new THREE.Vector2(to[0] - from[0], to[1] - from[1]);
  const length = direction.length();
  const angle = Math.atan2(-direction.y, direction.x);
  const shape = new THREE.Shape();
  shape.moveTo(0, -foot);
  shape.bezierCurveTo(length * 0.4, -foot * 0.9, length * 0.55, -eye * 0.55, length - eye * 0.85, -eye * 0.52);
  shape.absarc(length, 0, eye, -Math.PI * 0.83, Math.PI * 0.83, false);
  shape.bezierCurveTo(length * 0.55, eye * 0.55, length * 0.4, foot * 0.9, 0, foot);
  shape.absarc(0, 0, foot, Math.PI / 2, Math.PI * 1.5, false);
  const geometry = lieFlat(shape, depth, 0.006, 32);
  geometry.rotateY(angle);
  geometry.translate(from[0], 0, from[1]);
  return geometry;
};

/** Slotted screw head: two half moons over a sunken disc. */
export const screw = (r: number, height: number) => {
  const half = (side: 1 | -1) => {
    const gap = r * 0.13;
    const start = Math.asin(gap / r);
    const shape = new THREE.Shape();
    if (side === 1) shape.absarc(0, 0, r, start, Math.PI - start, false);
    else shape.absarc(0, 0, r, Math.PI + start, Math.PI * 2 - start, false);
    shape.closePath();
    return lieFlat(shape, height, r * 0.12, 24);
  };
  const base = new THREE.CylinderGeometry(r * 0.97, r * 0.97, height * 0.5, 32).translate(0, height * 0.25, 0);
  return [half(1), half(-1), base];
};

export const handShape = (style: string, length: number, wide: number) => {
  const s = new THREE.Shape();
  const eye = wide * 1.5;
  const circle = (cx: number, cy: number, r: number) => {
    const p = new THREE.Path();
    p.absarc(cx, cy, r, 0, Math.PI * 2, true);
    return p;
  };
  if (style === 'breguet') {
    const c = length * 0.72;
    const R = wide * 1.55;
    const w = wide * 0.42;
    const cut = Math.asin(w / R);
    const cut2 = Math.asin((w * 0.9) / R);
    s.moveTo(-w * 1.3, 0);
    s.lineTo(-w, c - R * Math.cos(cut));
    s.absarc(0, c, R, -Math.PI / 2 - cut, Math.PI / 2 + cut2, true);
    s.lineTo(0, length);
    s.lineTo(w * 0.9, c + R * Math.cos(cut2));
    s.absarc(0, c, R, Math.PI / 2 - cut2, -Math.PI / 2 + cut, true);
    s.lineTo(w * 1.3, 0);
    s.closePath();
    s.holes.push(circle(R * 0.12, c, R * 0.62));
  } else if (style === 'lance') {
    s.moveTo(-wide * 0.35, 0);
    s.lineTo(-wide * 1.0, length * 0.62);
    s.lineTo(0, length);
    s.lineTo(wide * 1.0, length * 0.62);
    s.lineTo(wide * 0.35, 0);
    s.closePath();
  } else {
    const c = length * 0.6;
    s.moveTo(-wide * 0.42, 0);
    s.lineTo(-wide * 0.3, c * 0.78);
    s.bezierCurveTo(-wide * 0.9, c * 0.8, -wide * 2.1, c * 0.95, -wide * 1.75, c * 1.13);
    s.bezierCurveTo(-wide * 1.35, c * 1.28, -wide * 0.45, c * 1.24, -wide * 0.24, c * 1.36);
    s.lineTo(0, length);
    s.lineTo(wide * 0.24, c * 1.36);
    s.bezierCurveTo(wide * 0.45, c * 1.24, wide * 1.35, c * 1.28, wide * 1.75, c * 1.13);
    s.bezierCurveTo(wide * 2.1, c * 0.95, wide * 0.9, c * 0.8, wide * 0.3, c * 0.78);
    s.lineTo(wide * 0.42, 0);
    s.closePath();
  }
  const hub = new THREE.Shape();
  hub.absarc(0, 0, eye, 0, Math.PI * 2, false);
  return [lieFlat(s, 0.0085, 0.0028, 32), lieFlat(hub, 0.0095, 0.0028, 32)];
};

export const secondHand = (length: number) => {
  const s = new THREE.Shape();
  s.moveTo(-0.0055, -length * 0.38);
  s.lineTo(-0.0022, length);
  s.lineTo(0.0022, length);
  s.lineTo(0.0055, -length * 0.38);
  s.closePath();
  const hub = new THREE.Shape();
  hub.absarc(0, 0, 0.018, 0, Math.PI * 2, false);
  return [lieFlat(s, 0.005, 0.0012), lieFlat(hub, 0.008, 0.002)];
};

export const hairspring = (inner: number, outer: number, turns: number) => {
  const points: THREE.Vector3[] = [];
  const total = turns * 40;
  for (let i = 0; i <= total; i++) {
    const t = i / total;
    const a = t * turns * Math.PI * 2;
    const r = inner + (outer - inner) * t;
    points.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 48, 0.0022, 5);
};

/** Oval chain link lying on the X axis. */
export const chainLink = (length: number, width: number, wire: number) => {
  const points: THREE.Vector3[] = [];
  const r = width / 2;
  const straight = length / 2 - r;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * r + Math.sign(Math.cos(a)) * straight, 0, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 40, wire, 10, true);
};
