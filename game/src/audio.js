// All sound is synthesised with WebAudio: no audio files, nothing loaded over the
// network. The context is created on the first user gesture, so autoplay rules
// never block the page; M toggles mute.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  // A minor-key bass walk, one note per beat, quiet under the effects.
  const BASS = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42];

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, volume, lowpass) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(880, 0.08, 'square', 0.08, 220);
    },
    explosion(big) {
      noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1400);
      tone(big ? 120 : 180, 0.3, 'sawtooth', 0.18, 40);
    },
    pickup(combo) {
      const base = 520 * Math.pow(1.059, Math.min(combo, 8));
      tone(base, 0.09, 'sine', 0.22);
      tone(base * 1.5, 0.12, 'sine', 0.18);
    },
    volatile() {
      tone(220, 0.25, 'sawtooth', 0.2, 880);
    },
    powerup() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.12, 'triangle', 0.2), i * 70);
      });
    },
    hit() {
      noise(0.35, 0.45, 700);
      tone(160, 0.35, 'sawtooth', 0.25, 50);
    },
    waveClear() {
      [392, 494, 587, 784].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.16, 'triangle', 0.22), i * 90);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.3, 'triangle', 0.22), i * 160);
      });
    },
    startMusic() {
      if (musicTimer || !ensure()) return;
      musicTimer = window.setInterval(() => {
        if (muted) return;
        const freq = BASS[musicStep % BASS.length];
        musicStep += 1;
        tone(freq, 0.42, 'triangle', 0.1);
        tone(freq * 2, 0.2, 'sine', 0.04);
      }, 460);
    },
    stopMusic() {
      if (musicTimer) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
