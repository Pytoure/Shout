// Bande-son originale (libre de droits), synthétisée : 120 BPM, la mineur.
// Écrit soundtrack.wav (stéréo, 44,1 kHz, 16 bits).
const fs = require("fs");
const path = require("path");

const SR = 44100;
const DURATION = 46;
const N = SR * DURATION;
const L = new Float32Array(N);
const R = new Float32Array(N);
const BEAT = 0.5;
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function add(start, dur, fn, gain = 1, pan = 0) {
  const s0 = Math.floor(start * SR), n = Math.floor(dur * SR);
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = 0; i < n && s0 + i < N; i += 1) {
    if (s0 + i < 0) continue;
    const v = fn(i / SR);
    L[s0 + i] += v * gl;
    R[s0 + i] += v * gr;
  }
}

// Instruments
const kick = (t) => Math.sin(2 * Math.PI * (45 * t + (110 / 18) * (1 - Math.exp(-18 * t)))) * Math.exp(-7 * t);
const clap = (() => { let lp = 0; return (t) => { const n = rand(); lp += 0.35 * (n - lp); return (n - lp) * Math.exp(-14 * t) * (t < 0.012 || t > 0.02 ? 1 : 0.4); }; })();
const hat = (() => { let prev = 0; return (t) => { const n = rand(); const hp = n - prev; prev = n; return hp * Math.exp(-45 * t); }; })();
const bass = (f) => (t) => {
  const env = Math.min(1, t * 80) * Math.exp(-2.2 * t);
  return (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * 2 * f * t) + 0.15 * Math.sin(2 * Math.PI * 3 * f * t)) * env;
};
const pluck = (f) => (t) => {
  const env = Math.exp(-6 * t);
  return (Math.sin(2 * Math.PI * f * t) * 0.7 + Math.sin(2 * Math.PI * 2.01 * f * t) * 0.25 + Math.sin(2 * Math.PI * 3 * f * t) * 0.1) * env;
};
const pad = (fs_, dur) => (t) => {
  const env = Math.min(1, t / 0.6) * Math.min(1, (dur - t) / 0.8);
  return fs_.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 1.003 * t), 0) / fs_.length * env;
};
const riser = (dur) => { let lp = 0; return (t) => { const x = t / dur; const n = rand(); lp += (0.02 + 0.5 * x * x) * (n - lp); return lp * x * x * 1.6; }; };
const impact = (t) => kick(t) * 1.2 + rand() * Math.exp(-3.5 * t) * 0.35;
const pop = (f) => (t) => Math.sin(2 * Math.PI * (f + 600 * t) * t) * Math.exp(-30 * t);
const whoosh = (dur) => { let lp = 0; return (t) => { const x = t / dur; const n = rand(); lp += (0.05 + 0.4 * Math.sin(Math.PI * x)) * (n - lp); return lp * Math.sin(Math.PI * x); }; };

// Progression la mineur – fa – do – sol (2 s par accord)
const CHORDS = [
  { root: 45, notes: [57, 60, 64] }, // Am
  { root: 41, notes: [53, 57, 60] }, // F
  { root: 48, notes: [55, 60, 64] }, // C
  { root: 43, notes: [55, 59, 62] }, // G
];
const chordAt = (t) => CHORDS[Math.floor(t / 2) % 4];

// 0–9 s : tension (nappe sombre, battement de cœur)
add(0, 9.2, pad([freq(45), freq(52), freq(57)], 9.2), 0.18);
for (let t = 3; t < 9; t += 1) { add(t, 0.4, kick, 0.55); add(t + 0.25, 0.4, kick, 0.3); }
add(7.0, 2.0, riser(2.0), 0.5);
add(9, 2.5, impact, 0.9);

// 9–37 s : le groove (produit)
for (let t = 9; t < 37; t += BEAT) {
  add(t, 0.45, kick, 0.75);
  if (Math.round((t - 9) / BEAT) % 2 === 1) add(t, 0.25, clap, 0.32);
  add(t + 0.25, 0.08, hat, 0.12, 0.3);
  add(t, 0.08, hat, 0.07, -0.3);
}
for (let t = 9; t < 37; t += 0.25) {
  const c = chordAt(t);
  const step = Math.round(t / 0.25) % 8;
  if ([0, 3, 6].includes(step)) add(t, 0.45, bass(freq(c.root)), 0.32);
  add(t, 0.4, pluck(freq(c.notes[step % 3] + 12)), 0.075, step % 2 ? 0.35 : -0.35);
}
for (let t = 9; t < 37; t += 2) add(t, 2.1, pad(chordAt(t).notes.map(freq), 2.1), 0.09);

// 37–41 s : respiration (valeurs), puis montée
for (let t = 37.5; t < 41; t += 1) add(t, 0.3, clap, 0.35);
add(37.5, 3.6, pad([freq(57), freq(60), freq(64), freq(69)], 3.6), 0.16);
add(39.6, 1.4, riser(1.4), 0.45);

// 41–46 s : final
add(41, 2.5, impact, 0.95);
add(41, 5, pad([freq(45), freq(57), freq(60), freq(64), freq(71)], 5), 0.2);
for (let t = 41; t < 44; t += BEAT) add(t, 0.45, kick, 0.5 * (1 - (t - 41) / 3.2));
[41, 42.5, 44].forEach((t, i) => add(t, 0.6, pluck(freq(69 + [0, 3, 7][i])), 0.18));

// Bruitages calés sur l'image
[0.05, 0.27, 0.49, 0.71, 0.93, 1.15, 1.75, 2.05, 2.35].forEach((t, i) => add(t, 0.12, pop(500 + i * 40), 0.25));
[3, 6.2, 12.5, 19.5, 25.5, 31.5, 37.5].forEach((t) => add(t - 0.25, 0.5, whoosh(0.5), 0.35));
[16, 16.6, 17.3].forEach((t) => add(t, 0.12, pop(900), 0.22));
add(17.6, 0.3, pop(700), 0.3);
[20.6, 21.6, 22.6, 29.1, 29.9, 30.7, 32.4, 33.4, 34.4, 35.6].forEach((t) => add(t, 0.15, pop(1100), 0.2));
[37.6, 38.6, 39.6, 43.6].forEach((t) => add(t, 0.15, pop(650), 0.25));

// Mastering : normalisation, compression douce, fondu de sortie
let peak = 0;
for (let i = 0; i < N; i += 1) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8);
buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i += 1) {
  const fade = Math.min(1, (N - i) / (SR * 1.2));
  const s = (x) => Math.tanh((x / peak) * 1.6) * 0.89 * fade;
  buf.writeInt16LE(Math.round(s(L[i]) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(s(R[i]) * 32767), 46 + i * 4);
}
const out = process.argv[2] || path.join(__dirname, "soundtrack.wav");
fs.writeFileSync(out, buf);
console.log("✅", out);
