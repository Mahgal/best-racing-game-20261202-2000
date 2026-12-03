// All sound is synthesised in the browser: an engine hum that follows
// the revs, countdown beeps, a skid hiss while drifting and a short
// finish jingle. Nothing is loaded from a file.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(band).connect(skidGain).connect(ctx.destination);
    noise.start();
  }

  function beep(freq, seconds, gainValue) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    get muted() {
      return muted;
    },
    engine(speed01, drifting, racing) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 55 + speed01 * 165;
      engineGain.gain.value = racing ? 0.035 + speed01 * 0.03 : 0;
      skidGain.gain.value = drifting ? 0.05 : 0;
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.35 : 0.16, 0.08);
    },
    lap() {
      beep(660, 0.12, 0.06);
      setTimeout(() => beep(990, 0.16, 0.06), 110);
    },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 0.07), i * 130));
    },
    scrape() {
      beep(180, 0.07, 0.05);
    },
  };
}
