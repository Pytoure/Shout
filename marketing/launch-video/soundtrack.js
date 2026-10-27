// Bande-son originale de la vidéo de lancement (libre de droits), produite par synthèse.
// 100 BPM, fa mineur (Fm – Db – Ab – Eb). Pensée pour accueillir une voix off :
// les médiums (1–4 kHz) restent dégagés et une version « voix off » abaisse la musique
// automatiquement sur chaque réplique de voiceover.json.
//
// Usage : node soundtrack.js <dossier>  → music.wav, sfx.wav, mix.wav, mix-voix-off.wav (avant normalisation)
const fs = require("fs");
const path = require("path");

const SR = 48000;
const DURATION = 43.2;
const N = Math.ceil(SR * DURATION);
const BAR = 2.4;
const BEAT = BAR / 4;
const OUT = path.resolve(process.argv[2] || __dirname);
const VO = JSON.parse(fs.readFileSync(path.join(__dirname, "voiceover.json"), "utf8"));

// ------------------------------------------------------------------ Bus de mixage
const bus = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const music = bus(); // instruments
const sfx = bus(); // bruitages
const verbSend = bus(); // envoi vers la réverbération
const sideSrc = new Float32Array(N); // enveloppe de la grosse caisse (sidechain)

let seed = 1234567;
const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const dB = (x) => Math.pow(10, x / 20);

// Filtre biquad (formules RBJ), sans artefact
function biquad(type, f, q = 0.707) {
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const setF = (freq) => {
    const w = (2 * Math.PI * Math.min(freq, SR * 0.45)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let n0, n1, n2;
    if (type === "lp") { n0 = (1 - c) / 2; n1 = 1 - c; n2 = (1 - c) / 2; }
    else if (type === "hp") { n0 = (1 + c) / 2; n1 = -(1 + c); n2 = (1 + c) / 2; }
    else { n0 = al; n1 = 0; n2 = -al; } // passe-bande
    const a0 = 1 + al;
    b0 = n0 / a0; b1 = n1 / a0; b2 = n2 / a0; a1 = (-2 * c) / a0; a2 = (1 - al) / a0;
  };
  setF(f);
  return {
    setF,
    run(x) { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; },
  };
}
// Oscillateur en dents de scie à bande limitée (PolyBLEP) : pas de repliement, pas de « grésillement »
const blep = (t, dt) => (t < dt ? ((t /= dt), t + t - t * t - 1) : t > 1 - dt ? ((t = (t - 1) / dt), t * t + t + t + 1) : 0);

/** Écrit une voix dans un bus, avec panoramique à puissance constante et envoi de réverbération. */
function write(target, start, len, fn, { gain = 1, pan = 0, send = 0, side = 0 } = {}) {
  const s0 = Math.round(start * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * gain;
  const gr = Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * gain;
  const n = Math.round(len * SR);
  for (let i = 0; i < n; i += 1) {
    const k = s0 + i;
    if (k < 0) continue;
    if (k >= N) break;
    let v = fn(i / SR, i);
    if (side) v *= 1 - side * sideSrc[k];
    target.L[k] += v * gl; target.R[k] += v * gr;
    if (send) { verbSend.L[k] += v * gl * send; verbSend.R[k] += v * gr * send; }
  }
}
// Enveloppe sans clic : attaque, décroissance exponentielle, relâchement doux
const env = (t, len, { a = 0.004, d = 0, r = 0.06 } = {}) => {
  const att = t < a ? t / a : 1;
  const dec = d ? Math.exp(-t * d) : 1;
  const rel = t > len - r ? Math.max(0, (len - t) / r) : 1;
  return att * dec * rel;
};

// ------------------------------------------------------------------ Instruments
function piano(start, midi, len, vel = 0.7, opts = {}) {
  const f = mtof(midi);
  const B = 0.00035;
  const partials = Array.from({ length: 9 }, (_, i) => {
    const n = i + 1;
    return { f: f * n * Math.sqrt(1 + B * n * n), a: Math.pow(n, -1.15) * (n === 1 ? 1 : vel * 0.9), d: 0.9 + 0.75 * n + f / 900 };
  }).filter((p) => p.f < 9000);
  const lp = biquad("lp", 2600 + vel * 3200, 0.6);
  const ham = biquad("bp", 2200, 0.9);
  const total = len + 0.9;
  write(music, start, total, (t) => {
    let v = 0;
    for (const p of partials) v += p.a * Math.sin(2 * Math.PI * p.f * t) * Math.exp(-p.d * t);
    v += t < 0.012 ? ham.run(noise()) * 0.25 * (1 - t / 0.012) * vel : 0;
    const rel = t > len ? Math.exp(-(t - len) * 7) : 1;
    return lp.run(v) * 0.22 * vel * (t < 0.002 ? t / 0.002 : 1) * rel * (t > total - 0.05 ? (total - t) / 0.05 : 1);
  }, { pan: clampPan((midi - 62) / 30), send: 0.32, ...opts });
}
const clampPan = (p) => Math.max(-0.6, Math.min(0.6, p));

function pad(start, notes, len, { cutoff = 1400, gain = 0.07, attack = 0.6, release = 1.4, side = 0.35 } = {}) {
  notes.forEach((m, ni) => {
    [-7, 0, 7].forEach((cents, vi) => {
      const f = mtof(m) * Math.pow(2, cents / 1200);
      const dt = f / SR;
      let ph = (ni * 0.37 + vi * 0.21) % 1;
      const lp = biquad("lp", cutoff, 0.7);
      const lp2 = biquad("lp", cutoff * 1.4, 0.6);
      write(music, start, len + release, (t) => {
        ph += dt; if (ph >= 1) ph -= 1;
        const s = 2 * ph - 1 - blep(ph, dt);
        const a = t < attack ? Math.sin((t / attack) * Math.PI / 2) : 1;
        const r = t > len ? Math.max(0, 1 - (t - len) / release) : 1;
        return lp2.run(lp.run(s)) * a * r * r;
      }, { gain: gain / notes.length, pan: (vi - 1) * 0.5, send: 0.45, side });
    });
  });
}

function sub(start, midi, len, gain = 0.32) {
  const f = mtof(midi);
  write(music, start, len, (t) => {
    const v = Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(4 * Math.PI * f * t);
    return Math.tanh(v * 1.1) * env(t, len, { a: 0.03, r: 0.08 });
  }, { gain, side: 0.55 });
}

function kick(start, gain = 0.6, { mark = true } = {}) {
  const lp = biquad("lp", 3500, 0.7);
  let ph = 0;
  write(music, start, 0.5, (t) => {
    ph += (48 + 85 * Math.exp(-t * 28)) / SR;
    return lp.run(Math.sin(2 * Math.PI * ph)) * env(t, 0.5, { a: 0.0025, d: 7.5, r: 0.05 });
  }, { gain });
  if (mark) { const s0 = Math.round(start * SR); for (let i = 0; i < SR * 0.35 && s0 + i < N; i += 1) sideSrc[s0 + i] = Math.max(sideSrc[s0 + i], Math.exp(-i / (SR * 0.09))); }
}

function snap(start, gain = 0.16) {
  const bp = biquad("bp", 1700, 0.9), lp = biquad("lp", 6000, 0.7);
  write(music, start, 0.35, (t) => {
    const n = lp.run(bp.run(noise())) * env(t, 0.35, { a: 0.0015, d: 38, r: 0.05 });
    const body = Math.sin(2 * Math.PI * 205 * t) * env(t, 0.35, { a: 0.0015, d: 30, r: 0.05 }) * 0.35;
    return n * 1.6 + body;
  }, { gain, send: 0.55, pan: 0.05 });
}

function shaker(start, gain = 0.035, pan = 0.25) {
  const bp = biquad("bp", 6500, 0.7), lp = biquad("lp", 9000, 0.7);
  write(music, start, 0.12, (t) => lp.run(bp.run(noise())) * env(t, 0.12, { a: 0.006, d: 45, r: 0.03 }), { gain, pan, send: 0.1 });
}

// ------------------------------------------------------------------ Bruitages (doux, filtrés)
function whoosh(start, len = 0.7, gain = 0.12, dir = 1) {
  const bp = biquad("bp", 500, 1.1), lp = biquad("lp", 5000, 0.7);
  write(sfx, start, len, (t, i) => {
    const x = t / len;
    bp.setF(400 + 2600 * Math.sin(Math.PI * Math.min(1, x * 1.1)));
    return lp.run(bp.run(noise())) * Math.pow(Math.sin(Math.PI * x), 1.6) * 2.2;
  }, { gain, pan: 0, send: 0.25 });
  // léger déplacement stéréo
  void dir;
}
function riser(start, len, gain = 0.1) {
  const bp = biquad("bp", 300, 1.4), lp = biquad("lp", 7000, 0.7);
  write(sfx, start, len, (t) => {
    const x = t / len;
    bp.setF(250 + 5000 * x * x);
    return lp.run(bp.run(noise())) * x * x * 2.4 * (x > 0.97 ? (1 - x) / 0.03 : 1);
  }, { gain, send: 0.4 });
}
function impact(start, gain = 0.5) {
  let ph = 0;
  const lp = biquad("lp", 1200, 0.7);
  write(sfx, start, 2.8, (t) => {
    ph += (32 + 40 * Math.exp(-t * 6)) / SR;
    const boom = Math.sin(2 * Math.PI * ph) * env(t, 2.8, { a: 0.003, d: 1.6, r: 0.4 });
    const air = lp.run(noise()) * env(t, 2.8, { a: 0.003, d: 3.2, r: 0.4 }) * 0.5;
    return boom + air;
  }, { gain, send: 0.6 });
}
function bubble(start, gain = 0.06, f0 = 620) {
  let ph = 0;
  write(sfx, start, 0.16, (t) => {
    ph += (f0 + 520 * Math.min(1, t / 0.05)) / SR;
    return Math.sin(2 * Math.PI * ph) * env(t, 0.16, { a: 0.003, d: 26, r: 0.04 });
  }, { gain, send: 0.35, pan: 0.15 });
}
function chime(start, gain = 0.05) {
  [1318.5, 1975.5].forEach((f, i) => write(sfx, start + i * 0.09, 0.9, (t) => Math.sin(2 * Math.PI * f * t) * env(t, 0.9, { a: 0.003, d: 5, r: 0.1 }), { gain, send: 0.5, pan: i ? 0.2 : -0.2 }));
}
function tick(start, gain = 0.035) {
  const bp = biquad("bp", 2400, 2);
  write(sfx, start, 0.05, (t) => bp.run(noise()) * env(t, 0.05, { a: 0.001, d: 90, r: 0.01 }) * 2, { gain, send: 0.1 });
}

// ------------------------------------------------------------------ Arrangement
const CH = [
  { root: 41, v: [56, 60, 65] }, // Fm
  { root: 37, v: [56, 61, 65] }, // Db
  { root: 44, v: [56, 60, 63] }, // Ab
  { root: 39, v: [55, 58, 63] }, // Eb
];
const chordAtBar = (b) => CH[((b % 4) + 4) % 4];

// A — 0 à 9,6 s : intime (piano feutré, nappe sombre, pulsation qui monte)
for (let b = 0; b < 4; b += 1) {
  const c = chordAtBar(b % 2); // Fm / Db seulement : plus sombre
  pad(b * BAR, c.v.map((m) => m - 12), BAR, { cutoff: 700 + b * 180, gain: 0.05, attack: 0.9 });
  const arp = [c.v[0], c.v[1], c.v[2], c.v[1] + 12];
  arp.forEach((m, i) => piano(b * BAR + i * BEAT * (b === 3 ? 0.5 : 1), m, BEAT * 1.6, 0.42 + 0.05 * b));
  if (b === 3) arp.forEach((m, i) => piano(b * BAR + BAR / 2 + i * BEAT * 0.5, m + 12, BEAT, 0.35));
}
// pulsation de cœur à partir de « Et toi ? »
for (let t = 6.0; t < 8.4; t += BEAT * 2) { kick(t, 0.32, { mark: false }); kick(t + 0.22, 0.2, { mark: false }); }
sub(6.0, 29, 2.4, 0.18);
riser(7.2, 2.4, 0.11);

// B — 9,6 s : révélation
impact(9.6, 0.55);
pad(9.6, [53, 56, 60, 65, 68], BAR, { cutoff: 2600, gain: 0.09, attack: 0.25 });
[41, 53].forEach((m) => piano(9.6, m, 2.2, 0.8));
[65, 68, 72].forEach((m, i) => piano(9.6 + 0.02 * i, m, 2.0, 0.6));
sub(9.6, 29, 2.4, 0.26);

// C — 12 à 31,2 s : le groove (les médiums restent libres pour la voix)
for (let b = 5; b < 13; b += 1) {
  const t0 = b * BAR, c = chordAtBar(b);
  pad(t0, c.v, BAR, { cutoff: 1900, gain: 0.055, attack: 0.15, release: 0.6 });
  sub(t0, c.root, BAR + 0.06, 0.3); // légère superposition : basse liée, sans trou entre les mesures
  for (let q = 0; q < 4; q += 1) {
    kick(t0 + q * BEAT, 0.5);
    if (q % 2 === 1) snap(t0 + q * BEAT, 0.12);
    for (let s = 0; s < 4; s += 1) shaker(t0 + q * BEAT + s * BEAT / 4, s % 2 ? 0.022 : 0.032, s % 2 ? 0.3 : -0.2);
  }
  // piano : accord sur le premier temps, motif en contretemps
  c.v.forEach((m) => piano(t0, m, BEAT * 1.5, 0.5));
  [c.v[2] + 12, c.v[1] + 12, c.v[2] + 12, c.v[0] + 12].forEach((m, i) => piano(t0 + BEAT * (1.5 + i * 0.5), m, BEAT * 0.8, 0.32));
}

// D — 31,2 à 36 s : respiration sur les valeurs, puis montée
for (let b = 13; b < 15; b += 1) {
  const t0 = b * BAR, c = chordAtBar(b);
  pad(t0, [...c.v, c.v[0] + 12], BAR, { cutoff: 2400, gain: 0.08, attack: 0.4, side: 0.15 });
  sub(t0, c.root, BAR + 0.06, 0.24);
  [0, 2].forEach((q) => kick(t0 + q * BEAT, 0.42));
  c.v.forEach((m) => piano(t0, m + 12, BAR, 0.45));
}
[31.45, 32.65, 33.85].forEach((t) => snap(t, 0.13));
riser(34.8, 1.2, 0.1);

// E — 36 à 43,2 s : final
impact(36.0, 0.45);
const fin = [[41, [53, 56, 60, 65, 68]], [37, [53, 56, 61, 65, 68]], [44, [56, 60, 63, 68, 72]]];
fin.forEach(([root, v], i) => {
  const t0 = 36 + i * BAR;
  const last = i === 2;
  pad(t0, v, last ? 3.6 : BAR, { cutoff: 2800, gain: 0.08, attack: 0.2, release: last ? 2.2 : 0.8, side: last ? 0 : 0.3 });
  sub(t0, root, last ? 3.8 : BAR + 0.06, last ? 0.22 : 0.28);
  v.slice(0, 3).forEach((m) => piano(t0, m, last ? 3.4 : BEAT * 1.6, 0.58));
  if (!last) for (let q = 0; q < 4; q += 1) { kick(t0 + q * BEAT, 0.42); if (q % 2) snap(t0 + q * BEAT, 0.1); }
});
// mélodie finale (ligne simple, au-dessus de la voix)
[[36.0, 72], [36.6, 75], [37.2, 77], [37.8, 75], [38.4, 72], [39.0, 70], [39.6, 72], [40.8, 68]].forEach(([t, m]) => piano(t, m, 0.9, 0.42));

// Bruitages calés sur l'image
chime(0.6, 0.045); chime(0.92, 0.035);
whoosh(2.15, 0.75, 0.11);
whoosh(5.55, 0.9, 0.1);
whoosh(11.6, 0.9, 0.11);
[16.45, 21.25, 26.05].forEach((t) => whoosh(t, 0.75, 0.085));
whoosh(30.8, 0.9, 0.1);
whoosh(35.3, 0.8, 0.08);
[15.05, 15.45].forEach((t) => tick(t));
bubble(16.0, 0.07, 520);
[17.6, 18.5, 19.4, 23.7, 24.5, 25.3, 27.1, 28.0, 28.9, 29.9].forEach((t, i) => bubble(t, 0.055, 600 + (i % 3) * 60));
bubble(23.2, 0.07, 480);
[39.3, 41.3].forEach((t) => bubble(t, 0.06, 700));

// ------------------------------------------------------------------ Réverbération (Freeverb)
function freeverb(src, { room = 0.84, damp = 0.32, wet = 0.33 } = {}) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const alls = [556, 441, 341, 225];
  const scale = SR / 44100;
  const chan = (input, spread) => {
    const out = new Float32Array(N);
    const cs = combs.map((d) => ({ buf: new Float32Array(Math.round((d + spread) * scale)), i: 0, store: 0 }));
    const as = alls.map((d) => ({ buf: new Float32Array(Math.round((d + spread) * scale)), i: 0 }));
    for (let n = 0; n < N; n += 1) {
      const x = input[n] * 0.015;
      let s = 0;
      for (const c of cs) {
        const y = c.buf[c.i];
        c.store = y * (1 - damp) + c.store * damp;
        c.buf[c.i] = x + c.store * room;
        c.i = (c.i + 1) % c.buf.length;
        s += y;
      }
      for (const a of as) {
        const b = a.buf[a.i];
        a.buf[a.i] = s + b * 0.5;
        s = b - s;
        a.i = (a.i + 1) % a.buf.length;
      }
      out[n] = s * wet;
    }
    return out;
  };
  return { L: chan(src.L, 0), R: chan(src.R, 23) };
}
const verb = freeverb(verbSend);
// la queue de réverbération appartient à la musique (les bruitages y envoient peu)
for (let n = 0; n < N; n += 1) { music.L[n] += verb.L[n]; music.R[n] += verb.R[n]; }

// ------------------------------------------------------------------ Traitement de bus
function highpass(b, f = 28) {
  ["L", "R"].forEach((c) => { const h1 = biquad("hp", f, 0.707), h2 = biquad("hp", f, 0.707); for (let n = 0; n < N; n += 1) b[c][n] = h2.run(h1.run(b[c][n])); });
}
/** Compresseur doux (RMS), colle le mix sans pomper. */
function glue(b, { threshold = -20, ratio = 2.2, attack = 0.02, release = 0.18, makeup = 2 } = {}) {
  let e = 0;
  const ka = Math.exp(-1 / (attack * SR)), kr = Math.exp(-1 / (release * SR));
  for (let n = 0; n < N; n += 1) {
    const p = (b.L[n] * b.L[n] + b.R[n] * b.R[n]) / 2;
    e = p > e ? ka * e + (1 - ka) * p : kr * e + (1 - kr) * p;
    const lvl = 10 * Math.log10(e + 1e-12);
    const over = Math.max(0, lvl - threshold);
    const g = dB(-over * (1 - 1 / ratio) + makeup);
    b.L[n] *= g; b.R[n] *= g;
  }
}
/** Abaisse la musique pendant chaque réplique (ducking automatique, transitions lissées). */
function duck(b, amountDb, attack = 0.12, release = 0.35) {
  const target = new Float32Array(N);
  VO.forEach(({ start, end }) => { for (let n = Math.round((start - 0.1) * SR); n < Math.min(N, Math.round((end + 0.15) * SR)); n += 1) if (n >= 0) target[n] = 1; });
  let g = 0;
  const ka = 1 / (attack * SR), kr = 1 / (release * SR);
  const out = { L: new Float32Array(N), R: new Float32Array(N) };
  for (let n = 0; n < N; n += 1) {
    g += target[n] > g ? Math.min(ka, target[n] - g) : -Math.min(kr, g - target[n]);
    const lin = dB(amountDb * g);
    out.L[n] = b.L[n] * lin; out.R[n] = b.R[n] * lin;
  }
  return out;
}
function sum(...bs) {
  const o = { L: new Float32Array(N), R: new Float32Array(N) };
  bs.forEach(([b, gain]) => { for (let n = 0; n < N; n += 1) { o.L[n] += b.L[n] * gain; o.R[n] += b.R[n] * gain; } });
  return o;
}
function fadeOut(b, len = 1.4) {
  const s = N - Math.round(len * SR);
  for (let n = s; n < N; n += 1) { const g = Math.cos(((n - s) / (N - s)) * Math.PI / 2); b.L[n] *= g; b.R[n] *= g; }
}

highpass(music); highpass(sfx, 60);
glue(music);
fadeOut(music); fadeOut(sfx, 0.8);

function writeWav(file, b) {
  let peak = 0;
  for (let n = 0; n < N; n += 1) peak = Math.max(peak, Math.abs(b.L[n]), Math.abs(b.R[n]));
  const g = peak > 0 ? dB(-3) / peak : 1; // marge : la normalisation finale est faite par ffmpeg (loudnorm)
  const buf = Buffer.alloc(44 + N * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
  for (let n = 0; n < N; n += 1) {
    // léger tramage pour un 16 bits propre
    const d = (noise() + noise()) * 0.5 / 32768;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((b.L[n] * g + d) * 32767))), 44 + n * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((b.R[n] * g + d) * 32767))), 46 + n * 4);
  }
  fs.writeFileSync(path.join(OUT, file), buf);
  console.log("✅", path.join(OUT, file));
}

writeWav("music.wav", music);
writeWav("sfx.wav", sfx);
writeWav("mix.wav", sum([music, 1], [sfx, 0.9]));
writeWav("mix-voix-off.wav", sum([duck(music, -9), 1], [duck(sfx, -4), 0.9]));
