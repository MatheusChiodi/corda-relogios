import { Suspense, useEffect, useState, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree, type ThreeElements } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor, useGLTF, useTexture } from '@react-three/drei';
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { Watch } from '../data/watches';
import { maxPixelRatio, quality } from '../lib/device';
import { prefersReducedMotion } from '../lib/scroll';
import { readMoment } from '../lib/timeline';
import { readDaylight } from './daylight';
import { emptyPose, mixPose } from './poses';
import { windowGobo, type EngravingStyle } from './textures';
import { buildChain, PocketWatch } from './watch';

const high = quality === 'high';
const reduced = prefersReducedMotion();
/** Real centimeters turned into scene units: the watch radius (24 mm) is 1. */
const REAL_SCALE = 1 / 0.024;

// More taps than the stock filter: the shadow of a watch hand must be soft, not grainy.
if (high)
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/,
    `shadow = 0.0;
    for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi ) * radius, shadowCoord.z ) );
    shadow /= 12.0;`
  );

export type StageProps = {
  watch: Watch;
  initials: string;
  engraving: EngravingStyle;
  active: boolean;
  onReady: () => void;
};
type SceneProps = Omit<StageProps, 'active'>;

// Everything starts downloading at once, as soon as this chunk arrives.
const HDRI = '/hdri/brown_photostudio_02.hdr';
const TEXTURES = ['brown_leather', 'dark_wood'].map((id) => ['diff', 'nor_gl', 'arm'].map((map) => `/textures/${id}/${map}.webp`));
const MODELS = ['mantel_clock_01', 'vintage_pocket_watch', 'magnifying_glass_01'].map((id) => `/models/${id}.glb`);
useLoader.preload(HDRLoader, HDRI);
TEXTURES.forEach((urls) => useTexture.preload(urls));
MODELS.forEach((url) => useGLTF.preload(url, false, true));

/** Holds the scene until every file is in, so the watch is built only once. */
const Gate = (props: SceneProps) => {
  useLoader(HDRLoader, HDRI);
  useTexture(TEXTURES[0]);
  useTexture(TEXTURES[1]);
  useGLTF(MODELS, false, true);
  return <Scene {...props} />;
};

const Room = () => {
  const map = useLoader(HDRLoader, HDRI);
  useMemo(() => {
    map.mapping = THREE.UVMapping;
    map.needsUpdate = true;
  }, [map]);
  return (
    <Environment resolution={high ? 1024 : 512} frames={1}>
      <mesh scale={50} rotation-y={2.4}>
        <sphereGeometry args={[1, 48, 32]} />
        <meshBasicMaterial map={map} side={THREE.BackSide} color={[0.42, 0.42, 0.42]} toneMapped={false} />
      </mesh>
      {/* The desk, so the metal darkens where it faces down. */}
      <mesh rotation-x={-Math.PI / 2} position-y={-2.4}>
        <circleGeometry args={[34, 48]} />
        <meshBasicMaterial color="#0b1411" toneMapped={false} />
      </mesh>
      <Lightformer form="rect" intensity={3.6} color="#fff4e2" position={[-8, 7, -9]} scale={[7, 4, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.2} color="#ffe2b8" position={[11, 4.5, -3]} scale={[2, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.6} color="#dfeaf2" position={[-11, 3.5, 4]} scale={[1.6, 7, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.7} color="#ffffff" position={[0, 12, -4.5]} scale={[10, 6, 1]} target={[0, 0, 0]} />
    </Environment>
  );
};

const usePbr = (id: string, repeat: number) => {
  const [map, normalMap, arm] = useTexture([
    `/textures/${id}/diff.webp`, `/textures/${id}/nor_gl.webp`, `/textures/${id}/arm.webp`,
  ]);
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, normalMap, arm]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = high ? 16 : 6;
      t.needsUpdate = true;
    }
  }, [map, normalMap, arm, repeat]);
  return { map, normalMap, roughnessMap: arm, aoMap: arm };
};

const roundedRect = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - r);
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, h / 2);
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + r);
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

const Desk = () => {
  const leather = usePbr('brown_leather', 0.2);
  const wood = usePbr('dark_wood', 5);
  const [pad, tooling] = useMemo(() => {
    const pad = new THREE.ExtrudeGeometry(roundedRect(19, 12.5, 0.5), {
      depth: 0.05, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 20,
    }).rotateX(-Math.PI / 2).translate(0, -0.1, 0);
    // Double gilt line pressed near the edge, as on old writing desks.
    const line = (w: number, width: number) => {
      const s = roundedRect(19 - w, 12.5 - w, 0.4);
      s.holes.push(roundedRect(19 - w - width * 2, 12.5 - w - width * 2, 0.4 - width));
      return new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2).translate(0, 0.003, 0);
    };
    return [pad, [line(0.9, 0.05), line(1.2, 0.018)]];
  }, []);
  return (
    <>
      <mesh geometry={pad} receiveShadow castShadow position={[0, 0, 0.3]}>
        <meshPhysicalMaterial {...leather} color="#1f8259" roughness={1} normalScale={[0.8, 0.8]} specularIntensity={0.3} />
      </mesh>
      {tooling.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow position={[0, 0, 0.3]}>
          <meshStandardMaterial color="#a87b35" metalness={0.9} roughness={0.5} normalMap={leather.normalMap} />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.1} receiveShadow>
        <planeGeometry args={[90, 70]} />
        <meshPhysicalMaterial {...wood} color="#7a5236" roughness={0.85} specularIntensity={0.4} clearcoat={0.12} clearcoatRoughness={0.35} />
      </mesh>
    </>
  );
};

type PropProps = Pick<ThreeElements['group'], 'position' | 'rotation'> & { id: string };

const Prop = ({ id, ...props }: PropProps) => {
  const { scene } = useGLTF(`/models/${id}.glb`, false, true) as unknown as { scene: THREE.Group };
  useMemo(() => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = o.material as THREE.MeshPhysicalMaterial;
      const clear = /glass|lense/.test(material.name);
      o.castShadow = !clear;
      o.receiveShadow = true;
      if (!clear) return;
      material.transmission = 0;
      material.transparent = true;
      material.opacity = 0.14;
      material.roughness = 0.03;
      material.metalness = 0;
      material.depthWrite = false;
    });
  }, [scene]);
  return (
    <group {...props}>
      <primitive object={scene} scale={REAL_SCALE} />
    </group>
  );
};

const chainPath = [
  [1.56, 0.075, 0], [1.72, 0.055, 0.1], [2.0, 0.055, 0.5], [2.05, 0.055, 1.1], [1.65, 0.055, 1.62], [0.95, 0.055, 1.85],
  [0.2, 0.055, 1.78], [-0.5, 0.055, 1.95], [-1.0, 0.055, 2.5], [-1.9, 0.055, 2.85], [-2.9, 0.055, 2.5], [-3.6, 0.055, 1.7],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

/** A frame loop with priority takes over rendering: here, to draw nothing yet. */
const Hold = () => {
  useFrame(() => {}, 1);
  return null;
};

/** Where each layer rests when the watch is fully open: glass, hands, dial, movement, case. */
const layerHeights = [2.68, 2.28, 1.79, 0.86, 0.2];

const Scene = ({ watch, initials, engraving, onReady }: SceneProps) => {
  const { gl, scene, camera, size } = useThree();
  const model = useMemo(() => new PocketWatch(gl, watch, high), [gl]); // eslint-disable-line react-hooks/exhaustive-deps
  const chain = useMemo(() => buildChain(chainPath, model.metal), [model]);
  const gobo = useMemo(windowGobo, []);
  const sun = useRef<THREE.SpotLight>(null!);
  const lamp = useRef<THREE.SpotLight>(null!);
  const moon = useRef<THREE.DirectionalLight>(null!);
  const dof = useRef<DepthOfFieldEffect>(null);
  const state = useRef({
    pose: emptyPose(), shown: watch, wanted: watch, shut: 0, intro: reduced ? 1 : 0, frames: 0,
    px: 0, py: 0, focus: new THREE.Vector3(), point: new THREE.Vector3(), labelled: false,
  }).current;

  useEffect(() => () => model.dispose(), [model]);

  const labels = useMemo(() => [...document.querySelectorAll<HTMLElement>('[data-layer]')], []);

  useLayoutEffect(() => {
    scene.background = new THREE.Color('#16231f');
    scene.fog = new THREE.Fog('#16231f', 22, 62);
  }, [gl, scene]);

  useEffect(() => {
    state.wanted = watch;
  }, [watch, state]);

  useEffect(() => {
    model.engraver.draw(initials, engraving, state.shown.look.lid);
  }, [model, initials, engraving, state]);

  // Shaders are compiled in parallel, off the render loop, before the first frame.
  const [compiled, setCompiled] = useState(false);
  useEffect(() => {
    let live = true;
    const start = async () => {
      while (live && !scene.environment) await new Promise(requestAnimationFrame);
      if (!live) return;
      const target = high ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
      gl.setRenderTarget(target);
      const done = gl.compileAsync(scene, camera);
      gl.setRenderTarget(null);
      await done;
      target?.dispose();
      if (live) setCompiled(true);
    };
    void start();
    return () => {
      live = false;
    };
  }, [gl, scene, camera]);

  useFrame((root, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (!compiled) return;
    state.frames++;
    if (state.frames === 4) onReady();
    if (state.frames === 90) console.log('tri', gl.info.render.triangles, gl.info.render.calls);
    if (state.frames > 6 && state.intro < 1) state.intro = Math.min(1, state.intro + delta / 2.6);
    const intro = 1 - (1 - state.intro) ** 3;

    // Changing watches: the lid shuts, the watch is swapped underneath, the lid opens.
    if (state.wanted !== state.shown) {
      state.shut = reduced ? 1 : Math.min(1, state.shut + delta * 3.2);
      if (state.shut === 1) {
        state.shown = state.wanted;
        model.setWatch(state.shown, reduced);
        model.engraver.draw(initials, engraving, state.shown.look.lid);
      }
    } else state.shut = reduced ? 0 : Math.max(0, state.shut - delta * 1.9);
    const shut = THREE.MathUtils.smootherstep(state.shut, 0, 1);

    const moment = readMoment();
    const portrait = size.width / size.height < 0.95;
    const pose = mixPose(state.pose, moment.from, moment.to, moment.t, portrait);
    const light = readDaylight(moment.hours);

    const follow = 1 - Math.exp(-delta * 3);
    state.px += ((reduced ? 0 : root.pointer.x) - state.px) * follow;
    state.py += ((reduced ? 0 : root.pointer.y) - state.py) * follow;

    const drift = reduced ? 0 : (moment.scroll - 0.5) * 0.16;
    const az = pose.az + state.px * 0.07 + drift + (1 - intro) * 0.35;
    const el = THREE.MathUtils.clamp(pose.el - state.py * 0.04, 0.12, 1.5);
    const dist = pose.dist * (1 + (1 - intro) * 0.16);
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(
      pose.target[0] + Math.sin(az) * Math.cos(el) * dist,
      pose.target[1] + Math.sin(el) * dist,
      pose.target[2] + Math.cos(az) * Math.cos(el) * dist
    );
    cam.fov = pose.fov;
    cam.near = 0.4;
    cam.far = 90;
    cam.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    cam.setViewOffset(size.width, size.height, -pose.x * size.width, -pose.y * size.height, size.width, size.height);

    model.update(
      { hours: moment.hours, explode: pose.explode, lid: pose.lid * (0.12 + 0.88 * intro) * (1 - shut) },
      reduced ? 21 : root.clock.elapsedTime,
      delta
    );
    // Drawn once while still hidden by the poster, so opening the watch never stutters.
    if (state.frames < 4) model.warmUp();

    const shown = THREE.MathUtils.smoothstep(pose.explode, 0.82, 1) * (1 - THREE.MathUtils.smoothstep(pose.explode, 1, 1.12));
    if (shown > 0 || state.labelled) {
      cam.updateMatrixWorld();
      labels.forEach((label, i) => {
        const reach = i === 4 ? 1.62 : 0.95;
        state.point.set(Math.cos(az) * reach, layerHeights[i], -Math.sin(az) * reach).project(cam);
        label.style.opacity = String(shown);
        label.style.transform = `translate(${((state.point.x + 1) / 2) * size.width}px, ${((1 - state.point.y) / 2) * size.height}px)`;
      });
      state.labelled = shown > 0;
    }

    const dawn = 0.12 + 0.88 * intro;
    sun.current.position.copy(light.position);
    sun.current.color.copy(light.sun);
    sun.current.intensity = light.power * dawn * (0.4 + 0.6 * pose.light!);
    lamp.current.intensity = light.lamp;
    moon.current.intensity = light.moon * 0.6;
    scene.environmentIntensity = light.env * pose.light! * (0.45 + 0.55 * intro);
    scene.environmentRotation.set(0, light.turn, 0);
    (scene.background as THREE.Color).copy(light.air);
    scene.fog!.color.copy(light.air);

    if (dof.current) {
      dof.current.target = state.focus.set(...pose.focus);
      dof.current.cocMaterial.worldFocusRange = pose.range;
      dof.current.bokehScale = pose.blur;
    }
  });

  return (
    <>
      <Room />
      <primitive object={model.group} />
      <primitive object={chain} />
      <Desk />
      <Prop id="mantel_clock_01" position={[-9.5, -0.1, -15]} rotation={[0, 0.42, 0]} />
      <Prop id="vintage_pocket_watch" position={[-4.6, 0.28, -3.6]} rotation={[-Math.PI / 2, 0, 0.7]} />
      <Prop id="magnifying_glass_01" position={[9.2, 0.55, 0.6]} rotation={[-Math.PI / 2, 0, 0.5]} />
      <spotLight
        ref={sun} castShadow map={gobo} angle={0.24} penumbra={0.5} decay={0} distance={0}
        shadow-mapSize={high ? [3072, 3072] : [1024, 1024]} shadow-radius={high ? 5.5 : 2.5}
        shadow-bias={-0.0004} shadow-normalBias={0.012} shadow-camera-near={8} shadow-camera-far={48}
      />
      <spotLight ref={lamp} position={[7, 9, 5]} angle={0.5} penumbra={1} decay={0} color="#ffb566" />
      <directionalLight ref={moon} position={[-9, 8, -6]} color="#8fb0c4" />
      {!compiled && <Hold />}
      {high && compiled && (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <DepthOfField ref={dof} worldFocusRange={2} bokehScale={4} resolutionScale={0.5} target={[0, 0, 0]} />
          <Bloom mipmapBlur intensity={0.12} luminanceThreshold={3} luminanceSmoothing={0.6} />
          <ToneMapping mode={ToneMappingMode.AGX} />
          <Vignette offset={0.28} darkness={0.55} />
          <Noise premultiply opacity={0.05} />
        </EffectComposer>
      )}
    </>
  );
};

export default function Stage({ active, ...props }: StageProps) {
  const best = Math.min(window.devicePixelRatio, maxPixelRatio);
  const [pixelRatio, setPixelRatio] = useState(best);
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={pixelRatio}
      frameloop={active ? 'always' : 'never'}
      gl={{ antialias: !high, powerPreference: 'high-performance', stencil: false, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.15 }}
      camera={{ fov: 25, near: 0.4, far: 90, position: [0, 6, 8] }}
      eventSource={document.documentElement}
      eventPrefix="client"
    >
      {/* A slower graphics card gives up pixels before it gives up frames. */}
      <PerformanceMonitor
        bounds={() => [48, 58]}
        flipflops={3}
        onChange={({ factor }) => setPixelRatio(Math.round(best * (0.6 + 0.4 * factor) * 20) / 20)}
        factor={1}
      />
      <Suspense fallback={null}>
        <Gate {...props} />
      </Suspense>
    </Canvas>
  );
}
