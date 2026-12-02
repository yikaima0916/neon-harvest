const bassPattern = [36, 36, 43, 36, 39, 39, 46, 43, 34, 34, 41, 34, 31, 31, 38, 34];
const chords = [[48, 55, 58, 63], [51, 58, 62, 67], [46, 53, 57, 62], [43, 50, 53, 58]];
const note = midi => 440 * 2 ** ((midi - 69) / 12);

export function createAudio() {
  let context;
  let output;
  let musicBus;
  let noise;
  let muted = false;
  let lastMusicStep = -1;
  let lastExplosion = -Infinity;

  function start() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      output = context.createGain();
      output.gain.value = muted ? 0 : 0.68;
      output.connect(context.destination);
      musicBus = context.createGain();
      musicBus.gain.value = 0.45;
      musicBus.connect(output);
      noise = context.createBuffer(1, context.sampleRate * 0.24, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(from, to, at, length, volume, type, bus = output, attack = 0.008) {
    const osc = context.createOscillator();
    const envelope = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(envelope).connect(bus);
    osc.start(at);
    osc.stop(at + length + 0.01);
  }

  function burst(at, length, volume, from, to) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = noise;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    level.gain.setValueAtTime(volume, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(level).connect(output);
    source.start(at);
    source.stop(at + length);
  }

  function play({ type, detail }) {
    if (!context || muted) return;
    const now = context.currentTime;
    switch (type) {
      case 'laser':
        tone(410, 174, now, 0.052, 0.047, 'square');
        break;
      case 'kill':
        if (now - lastExplosion > 0.035) {
          burst(now, 0.15, 0.22, 3300, 190);
          tone(99, 39, now, 0.17, 0.14, 'triangle');
          lastExplosion = now;
        }
        break;
      case 'armor':
        tone(270, 160, now, 0.075, 0.09, 'triangle');
        break;
      case 'orb':
        tone(264, 200, now, 0.1, 0.018, 'sine');
        break;
      case 'pickup': {
        const pitch = note(70 + detail * 2);
        tone(pitch, pitch * 1.12, now, 0.15, 0.10, 'sine');
        break;
      }
      case 'graze':
        tone(690, 1035, now, 0.12, 0.062, 'triangle');
        break;
      case 'surge':
        [76, 81, 88].forEach((midi, i) => tone(note(midi), note(midi), now + i * 0.065, 0.31, 0.10, 'sine'));
        break;
      case 'sovereign':
        tone(118, 56, now, 0.48, 0.15, 'triangle');
        break;
      case 'sovereignDown':
        burst(now, 0.23, 0.27, 5100, 140);
        [60, 67, 72, 79].forEach((midi, i) => tone(note(midi), note(midi), now + i * 0.06, 0.30, 0.09, 'triangle'));
        break;
      case 'nova':
        burst(now, 0.23, 0.38, 7800, 160);
        for (const pitch of [65.4, 98, 155.6, 233.1]) tone(pitch, pitch * 4, now, 0.72, 0.11, 'triangle');
        break;
      case 'wave':
        tone(164.8, 164.8, now, 0.15, 0.105, 'triangle');
        tone(246.9, 246.9, now + 0.13, 0.26, 0.115, 'triangle');
        break;
      case 'hit':
        burst(now, 0.22, 0.36, 930, 75);
        tone(93, 36, now, 0.23, 0.21, 'sawtooth');
        break;
      case 'over':
        [63, 58, 55, 48].forEach((midi, i) => tone(note(midi), note(midi), now + i * 0.14, 0.53, 0.14, 'triangle'));
        break;
      case 'dry':
        tone(113, 98, now, 0.09, 0.04, 'sine');
        break;
    }
  }

  function music(time, active) {
    if (!context) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(active ? 0.45 : 0.0001, now, 0.075);
    if (!active || muted) return;
    const step = Math.floor(time / 0.29);
    if (step === lastMusicStep) return;
    lastMusicStep = step;
    const bass = note(bassPattern[step % bassPattern.length]);
    tone(bass, bass, now, 0.24, step % 4 === 0 ? 0.16 : 0.095, 'sine', musicBus);
    if (step % 4 === 0) {
      const chord = chords[Math.floor(step / 4) % chords.length];
      for (const midi of chord) tone(note(midi), note(midi) * 1.002, now, 1.55, 0.032, 'triangle', musicBus, 0.23);
    }
  }

  return {
    start, play, music,
    reset() { lastMusicStep = -1; },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (context) output.gain.setTargetAtTime(muted ? 0 : 0.68, context.currentTime, 0.025);
    },
  };
}
