import * as THREE from 'three';
import type { Watch } from '../data/watches';
import * as G from './geometry';
import * as T from './textures';

export type WatchPose = { hours: number; lid: number; explode: number };

const smooth = (t: number, from = 0, to = 1) => THREE.MathUtils.smoothstep(t, from, to);
const LID_HINGE = new THREE.Vector3(-0.985, 0.325, 0);
const SECONDS_Z = 0.885 * T.SECONDS_OFFSET;

/**
 * The pocket watch. One unit is the case radius (24 mm). It lies on its back:
 * +Y leaves the dial, -Z is twelve o'clock and +X is three, where the crown sits.
 */
export class PocketWatch {
  readonly group = new THREE.Group();
  readonly engraver: T.LidEngraver;
  /** Tip of the bow, where the chain starts. */
  readonly metal: THREE.MeshPhysicalMaterial;
  readonly glass: THREE.MeshPhysicalMaterial;

  private lid = new THREE.Group();
  private bezel = new THREE.Group();
  private hands = new THREE.Group();
  private dial = new THREE.Group();
  private movement = new THREE.Group();
  private hour = new THREE.Group();
  private minute = new THREE.Group();
  private second = new THREE.Group();
  private works: Record<string, THREE.Group> = {};
  private spring!: THREE.Mesh;

  private lidMetal: THREE.MeshPhysicalMaterial;
  private innerMetal: THREE.MeshPhysicalMaterial;
  private enamel: THREE.MeshPhysicalMaterial;
  private handMetal: THREE.MeshPhysicalMaterial;
  private dials = new Map<string, THREE.Texture>();
  private targetMetal = new THREE.Color();
  private high: boolean;

  constructor(renderer: THREE.WebGLRenderer, watch: Watch, high: boolean) {
    this.high = high;
    const worn = T.wornRoughness();
    const wornFine = worn.clone();
    wornFine.repeat.set(3, 1);
    wornFine.needsUpdate = true;
    this.engraver = new T.LidEngraver(renderer, high ? 2048 : 1024);
    this.engraver.draw('', 'italic', watch.look.lid);

    this.metal = new THREE.MeshPhysicalMaterial({ metalness: 1, roughnessMap: wornFine });
    this.innerMetal = new THREE.MeshPhysicalMaterial({
      metalness: 1,
      roughnessMap: worn,
      anisotropy: 0.75,
      anisotropyMap: T.circularBrushing(),
    });
    this.lidMetal = new THREE.MeshPhysicalMaterial({
      metalness: 1,
      roughnessMap: worn,
      normalMap: this.engraver.normal.texture,
      map: this.engraver.patina.texture,
    });
    this.enamel = new THREE.MeshPhysicalMaterial({
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.09,
    });
    this.handMetal = new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 0.4 });
    this.glass = high
      ? new THREE.MeshPhysicalMaterial({
          transmission: 1,
          thickness: 0.03,
          ior: 1.5,
          roughness: 0,
          specularIntensity: 1,
        })
      : new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.13, roughness: 0.02, metalness: 0 });

    this.buildCase();
    this.buildLid();
    this.buildFace();
    this.buildMovement(worn);
    this.setWatch(watch, true);
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.material !== this.glass;
      o.receiveShadow = true;
    });
  }

  private add(parent: THREE.Object3D, geometry: THREE.BufferGeometry | THREE.BufferGeometry[], material: THREE.Material) {
    const list = Array.isArray(geometry) ? geometry : [geometry];
    return list.map((g) => {
      const mesh = new THREE.Mesh(g, material);
      parent.add(mesh);
      return mesh;
    })[0];
  }

  private buildCase() {
    const body = G.turned(
      [
        [0, 0], [0.6, 0.004], [0.86, 0.018], [0.955, 0.06], [0.985, 0.115], [0.985, 0.13],
        [0.968, 0.135], [0.968, 0.255], [0.985, 0.26], [0.985, 0.285], [0.962, 0.305],
        [0.925, 0.305], [0.925, 0.27], [0.9, 0.262], [0.9, 0.1], [0.885, 0.085], [0, 0.085],
      ],
      0.014
    );
    this.add(this.group, body, this.metal);
    const pearl = T.perlage();
    pearl.repeat.set(4.4, 4.4);
    const floor = new THREE.MeshPhysicalMaterial({ color: '#c9a566', metalness: 1, roughness: 0.38, normalMap: pearl });
    this.add(this.group, G.planarUv(new THREE.CircleGeometry(0.88, 96).rotateX(-Math.PI / 2).translate(0, 0.0865, 0), 1), floor);
    this.add(this.group, G.fluted(() => 0.992, 0.118, 210, 0.011).translate(0, 0.195, 0), this.metal);

    // Pendant, crown and bow at three o'clock.
    const side = new THREE.Group();
    side.position.set(0.95, 0.19, 0);
    side.rotation.z = -Math.PI / 2;
    this.add(
      side,
      G.turned([[0.13, 0], [0.13, 0.05], [0.085, 0.075], [0.075, 0.14], [0.1, 0.16], [0.1, 0.185], [0.05, 0.195], [0, 0.195]], 0.012, 64),
      this.metal
    );
    this.add(
      side,
      G.fluted((t) => 0.062 + 0.056 * Math.sin(Math.PI * (0.16 + t * 0.7)) ** 0.7, 0.13, 30, 0.013, 24).translate(0, 0.275, 0),
      this.metal
    );
    this.add(side, G.turned([[0, 0.335], [0.074, 0.335], [0.074, 0.342], [0.05, 0.356], [0, 0.36]], 0.006, 48), this.metal);
    this.add(side, G.turned([[0, 0.205], [0.08, 0.205], [0.08, 0.215], [0, 0.215]], 0.003, 48), this.metal);
    this.group.add(side);

    const bow = new THREE.Group();
    bow.position.set(1.06, 0.19, 0);
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = -2.55 + (i / 40) * 5.1;
      points.push(new THREE.Vector3(0.235 + Math.cos(a) * 0.27, 0, Math.sin(a) * (0.235 - 0.02 * Math.cos(a))));
    }
    this.add(bow, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 120, 0.026, 20), this.metal);
    for (const z of [-1, 1]) {
      const knob = this.add(bow, new THREE.SphereGeometry(0.04, 32, 20), this.metal);
      knob.position.set(0.012, 0, z * 0.132);
    }
    bow.rotation.z = -0.27;
    this.group.add(bow);
  }

  private buildLid() {
    this.lid.position.copy(LID_HINGE);
    const outside = G.turned(
      [[0.955, -0.012], [0.985, -0.012], [0.985, 0.012], [0.955, 0.034], [0.86, 0.066], [0.6, 0.098], [0.3, 0.109], [0, 0.112]],
      0.05,
      200
    );
    G.planarUv(outside, 0.985).translate(0.985, 0, 0);
    this.add(this.lid, outside, this.lidMetal);
    const inside = G.turned(
      [[0, 0.092], [0.3, 0.089], [0.6, 0.078], [0.86, 0.046], [0.93, 0.02], [0.945, -0.012], [0.955, -0.012]],
      0.03,
      160
    );
    G.planarUv(inside, 0.985).translate(0.985, 0, 0);
    this.add(this.lid, inside, this.innerMetal);
    // Hinge knuckles and thumb catch.
    for (let i = -2; i <= 2; i++) {
      const knuckle = this.add(this.lid, new THREE.CapsuleGeometry(0.024, 0.052, 6, 20).rotateX(Math.PI / 2), this.metal);
      knuckle.position.set(-0.012, -0.014, i * 0.082);
    }
    const lip = this.add(this.lid, G.plate([[0, -0.09], [0.03, -0.055], [0.03, 0.055], [0, 0.09]], 0.02, 0.02, 0.006), this.metal);
    lip.position.set(0.985 * 2 - 0.012, -0.01, 0);
    this.group.add(this.lid);
  }

  private buildFace() {
    const bezel = G.turned(
      [[0.9, 0.286], [0.955, 0.306], [0.955, 0.318], [0.93, 0.336], [0.905, 0.34], [0.893, 0.33], [0.893, 0.286], [0.9, 0.286]],
      0.007,
      200
    );
    this.add(this.bezel, bezel, this.metal);
    const glass = this.add(
      this.bezel,
      G.turned([[0, 0.352], [0.45, 0.346], [0.75, 0.332], [0.892, 0.312], [0.892, 0.326], [0.75, 0.35], [0.45, 0.365], [0, 0.371]], 0.03, 128),
      this.glass
    );
    glass.renderOrder = 2;
    this.group.add(this.bezel);

    const dial = G.turned([[0, 0.262], [0.88, 0.262], [0.888, 0.266], [0.888, 0.272], [0.876, 0.277], [0, 0.2775]], 0.004, 200);
    this.add(this.dial, G.planarUv(dial, 0.888), this.enamel);
    this.group.add(this.dial);

    this.second.position.set(0, 0.281, SECONDS_Z);
    this.add(this.second, G.secondHand(0.185), this.handMetal);
    this.hour.position.y = 0.288;
    this.minute.position.y = 0.302;
    this.add(this.minute, new THREE.CylinderGeometry(0.02, 0.022, 0.016, 32).translate(0, 0.01, 0), this.metal);
    this.hands.add(this.hour, this.minute, this.second);
    this.group.add(this.hands);
  }

  private buildMovement(worn: THREE.Texture) {
    const brushing = T.circularBrushing();
    const brass = new THREE.MeshPhysicalMaterial({
      color: '#d9ab58', metalness: 1, roughness: 0.42, roughnessMap: worn, anisotropy: 0.7, anisotropyMap: brushing,
    });
    const stripes = T.genevaStripes();
    stripes.repeat.set(5, 5);
    stripes.rotation = 0.5;
    const bridge = new THREE.MeshPhysicalMaterial({
      color: '#d8d3c6', metalness: 1, roughness: 0.36, normalMap: stripes, normalScale: new THREE.Vector2(0.8, 0.8),
    });
    const pearl = T.perlage();
    pearl.repeat.set(4.4, 4.4);
    const base = new THREE.MeshPhysicalMaterial({ color: '#c79c55', metalness: 1, roughness: 0.4, normalMap: pearl });
    const steel = new THREE.MeshPhysicalMaterial({
      color: '#c9ccd0', metalness: 1, roughness: 0.3, roughnessMap: worn, anisotropy: 0.8, anisotropyMap: brushing,
    });
    const blued = new THREE.MeshPhysicalMaterial({ color: '#1a2f74', metalness: 1, roughness: 0.2 });
    const gold = new THREE.MeshPhysicalMaterial({ color: '#e3b04f', metalness: 1, roughness: 0.16 });
    const ruby = new THREE.MeshPhysicalMaterial({
      color: '#a00f2c', roughness: 0.06, clearcoat: 1, ior: 1.76, emissive: '#3a0008', emissiveIntensity: 0.5,
    });

    const m = this.movement;
    const plate = G.turned([[0, 0], [0.85, 0], [0.86, 0.008], [0.86, 0.03], [0.85, 0.038], [0, 0.038]], 0.006, 160);
    this.add(m, G.planarUv(plate, 1), base);

    const wheel = (name: string, x: number, z: number, y: number, r: number, teeth: number, spokes: number, material: THREE.Material, pinion = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      this.add(g, G.planarUv(G.gear(r, teeth, spokes), r), material);
      if (pinion) this.add(g, G.planarUv(G.gear(pinion, 10, 0, 0.05), pinion).translate(0, -0.03, 0), steel);
      this.add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.16, 20).translate(0, -0.01, 0), steel);
      this.works[name] = g;
      m.add(g);
      return g;
    };
    const jewel = (x: number, z: number, y: number, r = 0.034) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      this.add(g, G.turned([[r * 0.98, -0.006], [r * 1.5, -0.006], [r * 1.5, 0.004], [r * 1.3, 0.007], [r * 0.98, 0.003]], 0.002, 48), gold);
      this.add(g, G.turned([[r, -0.006], [r, 0.001], [r * 0.8, 0.004], [r * 0.36, -0.003], [r * 0.3, -0.008]], 0.004, 48), ruby);
      this.add(g, new THREE.SphereGeometry(r * 0.3, 20, 12).translate(0, -0.004, 0), steel);
      m.add(g);
    };
    const fix = (x: number, z: number, y: number, r = 0.036, turn = x * 9) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = turn;
      this.add(g, G.screw(r, 0.018), blued);
      m.add(g);
    };

    const C = [0, 0] as const;
    const B = [-0.37, -0.26] as const;
    const Th = [0.303, -0.175] as const;
    const F = [0.5, 0.03] as const;
    const E = [0.44, 0.268] as const;
    const L = [0.1, 0.44] as const;
    wheel('barrel', B[0], B[1], 0.052, 0.385, 88, 0, brass);
    wheel('center', C[0], C[1], 0.082, 0.3, 72, 5, brass, 0.066);
    wheel('third', Th[0], Th[1], 0.066, 0.235, 64, 5, brass, 0.052);
    wheel('fourth', F[0], F[1], 0.086, 0.2, 60, 4, brass, 0.046);
    const escape = new THREE.Group();
    escape.position.set(E[0], 0.07, E[1]);
    this.add(escape, G.planarUv(G.escapeWheel(0.115), 0.115), steel);
    this.add(escape, G.planarUv(G.gear(0.04, 8, 0, 0.05), 0.04), steel);
    this.works.escape = escape;
    m.add(escape);

    // Bridges.
    const top = 0.128;
    const thick = 0.03;
    const at = (deg: number, r: number): [number, number] => {
      const a = (deg * Math.PI) / 180;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const rim: [number, number][] = [];
    for (let d = 158; d <= 288; d += 5) rim.push(at(d, 0.835));
    rim.push([0.13, -0.52], [0.02, -0.16], [-0.12, 0.03], [-0.3, 0.13], [-0.62, 0.2]);
    this.add(m, G.plate(rim, thick, 0.05, 0.007, [[B[0], B[1], 0.12]]).translate(0, top, 0), bridge);
    this.add(m, G.arm([0.33, -0.7], [Th[0], Th[1]], 0.105, 0.075, thick).translate(0, top, 0), bridge);
    this.add(m, G.arm([0.755, -0.17], [F[0], F[1]], 0.095, 0.072, thick).translate(0, top, 0), bridge);
    this.add(m, G.arm([0.745, 0.31], [E[0], E[1]], 0.09, 0.066, thick).translate(0, top, 0), bridge);
    for (const [x, z] of [[0.33, -0.7], [0.755, -0.17], [0.745, 0.31]] as const)
      this.add(m, new THREE.CylinderGeometry(0.075, 0.08, top - 0.03, 40).translate(x, top / 2 + 0.015, z), base);

    const face = top + thick;
    jewel(-0.07, -0.02, face, 0.036);
    jewel(Th[0], Th[1], face);
    jewel(F[0], F[1], face);
    jewel(E[0], E[1], face, 0.028);
    fix(0.33, -0.73, face);
    fix(0.775, -0.18, face);
    fix(0.765, 0.32, face);
    fix(...at(166, 0.7), face, 0.042);
    fix(...at(280, 0.7), face, 0.042);
    fix(...at(222, 0.77), face, 0.03);

    // Winding wheels over the barrel bridge.
    const ratchet = new THREE.Group();
    ratchet.position.set(B[0], face + 0.002, B[1]);
    this.add(ratchet, G.planarUv(G.gear(0.225, 54, 0, 0.022), 0.225), steel);
    this.add(ratchet, G.screw(0.058, 0.032).map((g) => g.translate(0, 0.018, 0)), blued);
    this.works.ratchet = ratchet;
    m.add(ratchet);
    const crown = new THREE.Group();
    crown.position.set(-0.09, face + 0.002, -0.485);
    this.add(crown, G.planarUv(G.gear(0.128, 31, 0, 0.022), 0.128), steel);
    this.add(crown, G.screw(0.042, 0.03).map((g) => g.translate(0, 0.018, 0)), blued);
    this.works.crown = crown;
    m.add(crown);

    // Balance, hairspring and cock.
    const balance = new THREE.Group();
    balance.position.set(L[0], 0.1, L[1]);
    const R = 0.285;
    this.add(balance, G.turned([[R - 0.028, 0], [R, 0], [R, 0.026], [R - 0.028, 0.026], [R - 0.028, 0]], 0.004, 128), gold);
    const spoke = new THREE.Shape();
    spoke.moveTo(-R + 0.01, -0.012);
    spoke.lineTo(R - 0.01, -0.012);
    spoke.lineTo(R - 0.01, 0.012);
    spoke.lineTo(-R + 0.01, 0.012);
    this.add(balance, new THREE.ExtrudeGeometry(spoke, { depth: 0.012, bevelSize: 0.002, bevelThickness: 0.002 }).rotateX(-Math.PI / 2).translate(0, 0.006, 0), gold);
    const screwGeometry = new THREE.CapsuleGeometry(0.0125, 0.016, 4, 14).rotateZ(Math.PI / 2);
    const weights = new THREE.InstancedMesh(screwGeometry, gold, 16);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * Math.PI * 2;
      matrix.makeRotationY(-a).setPosition(Math.cos(a) * (R + 0.011), 0.013, Math.sin(a) * (R + 0.011));
      weights.setMatrixAt(i, matrix);
    }
    balance.add(weights);
    this.add(balance, new THREE.CylinderGeometry(0.012, 0.012, 0.09, 20).translate(0, 0.02, 0), steel);
    this.works.balance = balance;
    m.add(balance);
    this.spring = this.add(m, G.hairspring(0.028, 0.155, 9), blued);
    this.spring.position.set(L[0], 0.143, L[1]);
    this.add(m, G.arm([-0.36, 0.63], [L[0], L[1]], 0.125, 0.08, 0.028).translate(0, 0.162, 0), bridge);
    this.add(m, new THREE.CylinderGeometry(0.1, 0.105, 0.132, 40).translate(-0.36, 0.1, 0.63), base);
    jewel(L[0], L[1], 0.19, 0.034);
    fix(-0.38, 0.645, 0.19, 0.044);

    const fork = new THREE.Group();
    fork.position.set(0.325, 0.074, 0.345);
    this.add(fork, G.arm([0, 0], [-0.13, 0.055], 0.016, 0.014, 0.014), steel);
    this.add(fork, G.arm([0, 0], [0.05, -0.09], 0.016, 0.012, 0.014), steel);
    this.add(fork, G.arm([0, 0], [0.085, 0.05], 0.016, 0.012, 0.014), steel);
    this.works.fork = fork;
    m.add(fork);
    // Movement is built bridges up, but sits bridges down inside the case.
    this.group.add(m);
  }

  setWatch(watch: Watch, instant = false) {
    const { look } = watch;
    this.targetMetal.set(look.metal);
    for (const material of [this.metal, this.lidMetal, this.innerMetal]) {
      if (instant) material.color.copy(this.targetMetal);
      material.roughness = look.roughness * (material === this.innerMetal ? 2 : 1.55);
    }
    if (!this.dials.has(watch.id)) this.dials.set(watch.id, T.dialTexture(watch, this.high ? 2048 : 1024));
    const first = !this.enamel.map;
    this.enamel.map = this.dials.get(watch.id)!;
    if (first) this.enamel.needsUpdate = true;
    this.handMetal.color.set(look.hands);
    this.handMetal.metalness = look.handsMetal;
    const build = (group: THREE.Group, length: number, wide: number) => {
      const old = group.children.filter((c) => c.userData.hand) as THREE.Mesh[];
      old.forEach((c) => {
        c.geometry.dispose();
        group.remove(c);
      });
      for (const g of G.handShape(look.handStyle, length, wide)) {
        const mesh = new THREE.Mesh(g, this.handMetal);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.hand = true;
        group.add(mesh);
      }
    };
    build(this.hour, 0.49, 0.036);
    build(this.minute, 0.78, 0.026);
  }

  /** `time` is wall time in seconds; it only drives the parts that never stop. */
  update(pose: WatchPose, time: number, delta: number) {
    for (const material of [this.metal, this.lidMetal, this.innerMetal])
      material.color.lerp(this.targetMetal, 1 - Math.exp(-delta * 9));

    const { hours, lid, explode } = pose;
    const turn = hours * Math.PI * 2;
    this.hour.rotation.y = -turn / 12;
    this.minute.rotation.y = -turn;
    const beat = time * 5;
    const step = Math.floor(beat) + smooth(beat % 1, 0, 0.35);
    this.second.rotation.y = (-step / 5 / 60) * Math.PI * 2;

    // Past 1, the upper layers leave the frame and uncover the works.
    const clear = Math.max(0, explode - 1) * 1.6;
    this.lid.rotation.z = lid * 2.02;
    this.bezel.position.y = smooth(explode, 0, 0.8) * 2.35 + clear;
    this.hands.position.y = smooth(explode, 0.06, 0.86) * 1.98 + clear;
    this.dial.position.y = smooth(explode, 0.12, 0.92) * 1.52 + clear;
    const rise = smooth(explode, 0.2, 1);
    this.movement.position.y = 0.262 + rise * 0.55;
    this.movement.rotation.x = Math.PI * (1 - smooth(explode, 0.36, 0.95));
    this.movement.visible = explode > 0.002;
    this.bezel.visible = lid > 0.01;
    if (!this.movement.visible) return;

    const w = this.works;
    const run = turn * 0.6 + step * 0.012;
    w.center.rotation.y = -run;
    w.barrel.rotation.y = run * (0.066 / 0.385);
    w.ratchet.rotation.y = w.barrel.rotation.y;
    w.crown.rotation.y = -w.barrel.rotation.y * (54 / 31);
    w.third.rotation.y = run * (0.3 / 0.052);
    w.fourth.rotation.y = -run * 6 - step * 0.05;
    w.escape.rotation.y = (step * Math.PI) / 15;
    const swing = Math.sin(beat * Math.PI);
    w.balance.rotation.y = swing * 2.3;
    w.fork.rotation.y = Math.tanh(Math.cos(beat * Math.PI) * 6) * 0.09;
    const breathe = 1 + swing * 0.045;
    this.spring.scale.set(breathe, 1, breathe);
    this.spring.rotation.y = swing * 0.35;
  }

  warmUp() {
    this.movement.visible = true;
  }

  dispose() {
    this.engraver.dispose();
    this.group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
  }
}

/** Chain laid along a curve, each link a quarter turn from the last. */
export const buildChain = (points: THREE.Vector3[], material: THREE.Material) => {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const pitch = 0.118;
  const count = Math.floor(curve.getLength() / pitch);
  const mesh = new THREE.InstancedMesh(G.chainLink(0.168, 0.096, 0.0165), material, count);
  const matrix = new THREE.Matrix4();
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const z = new THREE.Vector3();
  const roll = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const u = i / count;
    curve.getTangentAt(u, x);
    y.set(0, 1, 0);
    z.crossVectors(x, y).normalize();
    y.crossVectors(z, x);
    matrix.makeBasis(x, y, z);
    roll.makeRotationX((i % 2 ? 0.8 : -0.8) + Math.sin(i * 7.3) * 0.16);
    matrix.multiply(roll).setPosition(curve.getPointAt(u));
    mesh.setMatrixAt(i, matrix);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
