// A pocket synthesiser: three small sounds made from raw oscillators —
// the scan's answering ping, the discovery chime, the low-fuel warning.
// No audio files, nothing loaded; the context wakes on the first key or
// click, as browsers require.

let context = null;
let master = null;

export function wakeAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = 0.16;
  master.connect(context.destination);
}

function tone(freqFrom, freqTo, seconds, type, delay = 0) {
  if (!context || !master) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(0.9, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function playScanPing() {
  tone(840, 1420, 0.22, 'sine');
}

export function playDiscoveryChime() {
  tone(660, 660, 0.16, 'triangle');
  tone(990, 990, 0.3, 'triangle', 0.13);
}

export function playWarningBuzz() {
  tone(150, 110, 0.28, 'square');
}
