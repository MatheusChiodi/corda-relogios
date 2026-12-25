import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Watch } from '../data/watches';

const makeCanvas = (size: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext('2d')!] as const;
};

/** Deterministic noise, so the scratches are the same on every visit. */
const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const finish = (texture: THREE.Texture, color = false) => {
  texture.anisotropy = 16;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

/** Roughness with hairline scratches and the faint smudge of a thumb. */
export const wornRoughness = (seed = 7, scratches = 900) => {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size);
  const rnd = random(seed);
  ctx.fillStyle = 'rgb(150,150,150)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 60 + rnd() * 200;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd() > 0.5 ? '255,255,255' : '70,70,70';
    g.addColorStop(0, `rgba(${tone},${0.1 + rnd() * 0.14})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < scratches; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const a = rnd() * Math.PI * 2;
    const l = 10 + rnd() ** 3 * 190;
    ctx.strokeStyle = `rgba(255,255,255,${0.06 + rnd() * 0.26})`;
    ctx.lineWidth = 0.5 + rnd() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5 + rnd() * 14,
      y + Math.sin(a) * l * 0.5 + rnd() * 14,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l
    );
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return finish(texture);
};

/** Direction of circular brushing, for anisotropic reflections. */
export const circularBrushing = () => {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = Math.atan2(y - size / 2 + 0.5, x - size / 2 + 0.5) + Math.PI / 2;
      const i = (y * size + x) * 4;
      data[i] = (Math.cos(a) * 0.5 + 0.5) * 255;
      data[i + 1] = (Math.sin(a) * 0.5 + 0.5) * 255;
      data[i + 2] = data[i + 3] = 255;
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

const normalData = (size: number, normalAt: (x: number, y: number) => [number, number]) => {
  const data = new Uint8Array(size * size * 4);
  const n = new THREE.Vector3();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [dx, dy] = normalAt(x / size, y / size);
      n.set(-dx, -dy, 1).normalize();
      const i = (y * size + x) * 4;
      data[i] = (n.x * 0.5 + 0.5) * 255;
      data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return finish(texture);
};

/** Côtes de Genève: shallow parallel waves, each with a crisp edge. */
export const genevaStripes = () =>
  normalData(256, (x, y) => {
    const t = (x * 4) % 1;
    const grain = Math.sin(y * 256 * 2.1 + Math.sin(x * 90) * 2) * 0.02;
    return [(t - 0.5) * 0.42, grain];
  });

/** Perlage: overlapping circles left by a rotating abrasive peg. */
export const perlage = () =>
  normalData(512, (x, y) => {
    const cells = 8;
    let best: [number, number] = [0, 0];
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const cy = Math.floor(y * cells) + j;
        const cx = Math.floor(x * cells) + i;
        const dx = x * cells - cx - 0.5;
        const dy = y * cells - cy - 0.5;
        const d = Math.hypot(dx, dy);
        if (d < 0.68) {
          const wave = Math.sin(d * 44) * 0.07;
          best = [(dx / (d + 0.001)) * wave + dx * 0.07, (dy / (d + 0.001)) * wave + dy * 0.07];
        }
      }
    return best;
  });

const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export const dialTexture = (watch: Watch, size = 2048) => {
  const [canvas, ctx] = makeCanvas(size);
  const { dial, ink, accent, numerals } = watch.look;
  const c = size / 2;
  const rnd = random(watch.year);
  const at = (hour: number, r: number) => {
    const a = (hour / 12) * Math.PI * 2 - Math.PI / 2;
    return [c + Math.cos(a) * r * c, c + Math.sin(a) * r * c] as const;
  };
  ctx.fillStyle = dial;
  ctx.fillRect(0, 0, size, size);
  // Enamel ages toward the rim and never comes out of the kiln perfectly even.
  for (let i = 0; i < 26; i++) {
    const [x, y] = [rnd() * size, rnd() * size];
    const r = 160 + rnd() * 420;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(120,96,50,${rnd() * 0.05})`);
    g.addColorStop(1, 'rgba(120,96,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const rim = ctx.createRadialGradient(c, c, c * 0.8, c, c, c);
  rim.addColorStop(0, 'rgba(90,66,30,0)');
  rim.addColorStop(1, 'rgba(90,66,30,.2)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(60,44,20,${rnd() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rnd() * size, rnd() * size, 0.5 + rnd() * 1.3, 0, 7);
    ctx.fill();
  }
  // Two hairlines, the kind only a loupe finds.
  ctx.lineWidth = 0.9;
  for (const start of [1.35, 8.2]) {
    ctx.strokeStyle = 'rgba(70,52,28,.3)';
    ctx.beginPath();
    let [x, y] = at(start, 0.97);
    ctx.moveTo(x, y);
    for (let i = 0; i < 24; i++) {
      x += (c - x) * 0.025 + (rnd() - 0.5) * 9;
      y += (c - y) * 0.025 + (rnd() - 0.5) * 9;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const ring = (cx: number, cy: number, r: number, width: number) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ctx.strokeStyle = ctx.fillStyle = ink;
  const scale = size / 2048;
  ring(c, c, c * 0.945, 6 * scale);
  ring(c, c, c * 0.895, 6 * scale);
  for (let i = 0; i < 240; i++) {
    const main = i % 20 === 0;
    const minute = i % 4 === 0;
    if (!minute) continue;
    const [x0, y0] = at(i / 20, 0.895);
    const [x1, y1] = at(i / 20, 0.945);
    ctx.lineWidth = (main ? 19 : 7) * scale;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let h = 0; h < 12; h++) {
    if (h === 6) continue;
    if (numerals === 'roman') {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((h / 12) * Math.PI * 2);
      ctx.font = `700 ${250 * scale}px "Bona Nova"`;
      ctx.scale(h === 8 ? 0.62 : h === 7 || h === 4 ? 0.72 : 0.82, 1.16);
      ctx.fillText(romans[h], 0, (-c * 0.695) / 1.16);
      ctx.lineWidth = 4 * scale;
      ctx.strokeText(romans[h], 0, (-c * 0.695) / 1.16);
      ctx.restore();
    } else {
      ctx.font = `italic 400 ${270 * scale}px "Bona Nova"`;
      const label = String(h || 12);
      const [x, y] = at(h, 0.735);
      const m = ctx.measureText(label);
      const height = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent;
      ctx.fillText(label, x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y + height / 2);
    }
  }

  ctx.font = `italic 400 ${150 * scale}px "Bona Nova"`;
  ctx.fillText('Corda', c, c * 0.63);
  ctx.fillStyle = accent;
  ctx.font = `700 ${46 * scale}px "Bona Nova"`;
  ctx.letterSpacing = `${5 * scale}px`;
  ctx.fillText(`${watch.origin}, ${watch.year}`, c, c * 0.69);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = ink;

  // Small seconds at six.
  const sy = c + c * SECONDS_OFFSET;
  const sr = c * 0.235;
  const sunk = ctx.createRadialGradient(c - sr * 0.12, sy - sr * 0.16, sr * 0.82, c, sy, sr * 1.04);
  sunk.addColorStop(0, 'rgba(50,36,16,0)');
  sunk.addColorStop(0.9, 'rgba(50,36,16,.16)');
  sunk.addColorStop(1, 'rgba(50,36,16,.34)');
  ctx.fillStyle = sunk;
  ctx.beginPath();
  ctx.arc(c, sy, sr * 1.04, 0, 7);
  ctx.fill();
  ctx.fillStyle = ink;
  ring(c, sy, sr * 0.9, 5 * scale);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = sr * (i % 5 ? 0.83 : 0.74);
    ctx.lineWidth = (i % 5 ? 3.6 : 7) * scale;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, sy + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * sr * 0.9, sy + Math.sin(a) * sr * 0.9);
    ctx.stroke();
  }
  ctx.font = `700 ${50 * scale}px "Bona Nova"`;
  ctx.textBaseline = 'middle';
  for (const [n, a] of [['60', -90], ['15', 0], ['30', 90], ['45', 180]] as const) {
    const rad = (a * Math.PI) / 180;
    ctx.fillText(n, c + Math.cos(rad) * sr * 0.55, sy + Math.sin(rad) * sr * 0.57);
  }
  return finish(new THREE.CanvasTexture(canvas), true);
};

/** Center of the small seconds, as a fraction of the dial radius. */
export const SECONDS_OFFSET = 0.5;

export type EngravingStyle = 'italic' | 'roman' | 'crossed';

const drawEngraving = (canvas: HTMLCanvasElement, text: string, style: EngravingStyle) => {
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = 'none';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  if (!text) return;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.filter = `blur(${size / 900}px)`;
  const font = style === 'roman' ? '700' : 'italic 400';
  const letters = [...text];
  const box = size * (letters.length === 1 ? 0.6 : 0.88);
  const place = (value: string, cx: number, px: number, width: number, squeeze = 1) => {
    ctx.save();
    ctx.font = `${font} ${px}px "Bona Nova"`;
    ctx.textAlign = 'left';
    const m = ctx.measureText(value);
    const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const k = Math.min(1, width / (w * squeeze), (size * 0.62) / h);
    ctx.translate(cx, size / 2);
    ctx.scale(k * squeeze, k);
    ctx.fillText(value, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
    ctx.restore();
  };
  if (style === 'crossed' && letters.length > 1) {
    const step = (size * 0.4) / letters.length;
    letters.forEach((letter, i) =>
      place(letter, size / 2 + (i - (letters.length - 1) / 2) * step, size * 0.72, size * 0.6, 0.82)
    );
  } else place(text, size / 2, size * 0.72, box);
};

const lidShader = /* glsl */ `
  uniform sampler2D engraving;
  uniform int pattern;
  uniform bool patina;
  varying vec2 vUv;
  const float TAU = 6.2831853;
  const float CARTOUCHE = 0.43;

  float groove(float r, float at, float width) {
    float d = (r - at) / width;
    return -exp(-d * d);
  }
  float beads(vec2 p, float at, float count, float size) {
    float a = atan(p.y, p.x);
    float cell = (floor(a / TAU * count) + 0.5) / count * TAU;
    float d = length(p - at * vec2(cos(cell), sin(cell))) / size;
    return sqrt(max(0.0, 1.0 - d * d));
  }
  float guilloche(vec2 p, float r, float a) {
    if (pattern == 0) return sin(TAU * (r * 34.0 + 0.5 * sin(a * 24.0))) * 0.0024;
    if (pattern == 1) return abs(sin(a * 36.0 + r * 34.0) * sin(a * 36.0 - r * 34.0)) * 0.0065;
    if (pattern == 2) return sin(a * 150.0) * 0.0014 * smoothstep(0.3, 0.7, r);
    return sin(TAU * (r * 22.0 + 0.9 * sin(a * 8.0) + 0.24 * sin(a * 32.0))) * 0.0034;
  }
  float ink(vec2 p) {
    vec2 q = p / (CARTOUCHE * 1.72) + 0.5;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
    return texture2D(engraving, q).r;
  }
  float height(vec2 p) {
    float r = length(p);
    float a = atan(p.y, p.x);
    float h = 0.0;
    float field = smoothstep(CARTOUCHE + 0.055, CARTOUCHE + 0.075, r) * (1.0 - smoothstep(0.835, 0.85, r));
    h += guilloche(p, r, a) * field - 0.0025 * field;
    h += beads(p, CARTOUCHE + 0.03, 96.0, 0.0125) * 0.011;
    h += beads(p, 0.875, 190.0, 0.0125) * 0.011;
    h += (groove(r, CARTOUCHE, 0.006) + groove(r, 0.915, 0.006) + groove(r, 0.93, 0.004)) * 0.005;
    float letter = ink(p);
    // The graver leaves fine parallel lines at the bottom of each letter.
    float hatch = sin((p.x + p.y) * 330.0) * 0.0006;
    h += (hatch - 0.0075) * smoothstep(0.08, 0.92, letter);
    return h;
  }
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float e = 0.0011;
    if (patina) {
      float h = height(p);
      float around = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * TAU / 8.0;
        around += height(p + vec2(cos(a), sin(a)) * 0.009);
      }
      float cavity = clamp((around / 8.0 - h) * 210.0, 0.0, 1.0);
      float letter = smoothstep(0.1, 0.8, ink(p));
      float tone = mix(1.0, 0.34, max(cavity, letter * 0.92));
      gl_FragColor = vec4(tone, tone * mix(1.0, 0.93, cavity), tone * mix(1.0, 0.84, cavity), 1.0);
      return;
    }
    float dx = height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0));
    float dy = height(p + vec2(0.0, e)) - height(p - vec2(0.0, e));
    vec3 n = normalize(vec3(-dx / (2.0 * e), -dy / (2.0 * e), 1.0));
    gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
  }
`;

/** Normal and patina maps of the lid, redrawn on the GPU whenever the initials change. */
export class LidEngraver {
  readonly normal: THREE.WebGLRenderTarget;
  readonly patina: THREE.WebGLRenderTarget;
  private canvas = makeCanvas(1024)[0];
  private engraving = new THREE.CanvasTexture(this.canvas);
  private material: THREE.ShaderMaterial;
  private quad: FullScreenQuad;

  constructor(private renderer: THREE.WebGLRenderer, size: number) {
    const target = (s: number) => {
      const rt = new THREE.WebGLRenderTarget(s, s, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        depthBuffer: false,
      });
      rt.texture.anisotropy = 16;
      return rt;
    };
    this.normal = target(size);
    this.patina = target(size);
    this.material = new THREE.ShaderMaterial({
      uniforms: { engraving: { value: this.engraving }, pattern: { value: 0 }, patina: { value: false } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: lidShader,
      toneMapped: false,
      depthTest: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  draw(text: string, style: EngravingStyle, pattern: number) {
    drawEngraving(this.canvas, text, style);
    this.engraving.needsUpdate = true;
    this.material.uniforms.pattern.value = pattern;
    const previous = this.renderer.getRenderTarget();
    for (const [target, patina] of [[this.normal, false], [this.patina, true]] as const) {
      this.material.uniforms.patina.value = patina;
      this.renderer.setRenderTarget(target);
      this.quad.render(this.renderer);
    }
    this.renderer.setRenderTarget(previous);
  }

  dispose() {
    this.normal.dispose();
    this.patina.dispose();
    this.engraving.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}

/** Light through a paned window, projected by the sun. */
export const windowGobo = () => {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.filter = 'blur(7px)';
  const w = 128;
  const h = 150;
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(38 + col * (w + 26), 6 + row * (h + 24), w, h);
    }
  return finish(new THREE.CanvasTexture(canvas), true);
};
