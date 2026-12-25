/** Ticking made on the fly: a short burst of filtered noise plus a tiny metallic ring, five times a second. */
export const startTicking = () => {
  const context = new AudioContext();
  const out = context.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(0.32, context.currentTime + 0.4);
  out.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate * 0.03, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;

  const strike = (time: number, tock: boolean) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = tock ? 3300 : 4300;
    filter.Q.value = 2.4;
    source.connect(filter).connect(out);
    source.start(time);
    const ring = context.createOscillator();
    const level = context.createGain();
    ring.frequency.value = tock ? 5100 : 6300;
    level.gain.setValueAtTime(0.05, time);
    level.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    ring.connect(level).connect(out);
    ring.start(time);
    ring.stop(time + 0.05);
  };

  let next = context.currentTime + 0.05;
  let count = 0;
  const timer = window.setInterval(() => {
    if (document.hidden) {
      next = context.currentTime + 0.05;
      return;
    }
    while (next < context.currentTime + 0.25) {
      strike(next, count++ % 2 === 1);
      next += 0.2;
    }
  }, 90);
  return () => {
    window.clearInterval(timer);
    out.gain.linearRampToValueAtTime(0, context.currentTime + 0.1);
    window.setTimeout(() => void context.close(), 160);
  };
};
