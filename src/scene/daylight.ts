import * as THREE from 'three';

type Light = { hour: number; sun: string; power: number; env: number; air: string; lamp: number; moon: number };

/** The light of the shop, hour by hour. */
const day: Light[] = [
  { hour: 6, sun: '#ffb27a', power: 5, env: 0.42, air: '#16231f', lamp: 0, moon: 0.5 },
  { hour: 8, sun: '#ffd3a3', power: 7.5, env: 0.62, air: '#1d2f29', lamp: 0, moon: 0.2 },
  { hour: 12, sun: '#fff1dc', power: 8, env: 0.8, air: '#25392f', lamp: 0, moon: 0 },
  { hour: 15, sun: '#ffe6bf', power: 7.6, env: 0.7, air: '#21342b', lamp: 0, moon: 0 },
  { hour: 17.6, sun: '#ffb870', power: 7, env: 0.5, air: '#1c2a22', lamp: 0.5, moon: 0.1 },
  { hour: 19, sun: '#ff9a5c', power: 1.5, env: 0.34, air: '#131e1b', lamp: 4.5, moon: 0.5 },
  { hour: 21, sun: '#ff9a5c', power: 0, env: 0.28, air: '#0f1917', lamp: 6, moon: 0.9 },
];
const colors = day.map((d) => ({ sun: new THREE.Color(d.sun), air: new THREE.Color(d.air) }));

export const daylight = {
  sun: new THREE.Color(), air: new THREE.Color(), position: new THREE.Vector3(), power: 0, env: 0, lamp: 0, moon: 0, turn: 0,
};

export const readDaylight = (hour: number) => {
  let i = day.findIndex((d) => hour < d.hour);
  if (i === -1) i = day.length - 1;
  i = Math.max(1, i);
  const a = day[i - 1];
  const b = day[i];
  const t = THREE.MathUtils.clamp((hour - a.hour) / (b.hour - a.hour), 0, 1);
  const mix = THREE.MathUtils.lerp;
  daylight.sun.lerpColors(colors[i - 1].sun, colors[i].sun, t);
  daylight.air.lerpColors(colors[i - 1].air, colors[i].air, t);
  daylight.power = mix(a.power, b.power, t);
  daylight.env = mix(a.env, b.env, t);
  daylight.lamp = mix(a.lamp, b.lamp, t);
  daylight.moon = mix(a.moon, b.moon, t);
  const along = THREE.MathUtils.clamp((hour - 5) / 14.5, 0, 1);
  const arc = along * Math.PI;
  daylight.position.set(-Math.cos(arc) * 22, 7 + Math.sin(arc) * 15, -11 + Math.sin(arc) * 3);
  daylight.turn = (along - 0.5) * 2.2;
  return daylight;
};
