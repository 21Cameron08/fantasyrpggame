/*
 * audio.js - 100% procedural Web Audio for the game: generative music, ambience beds and SFX.
 * Classic script (no modules). Defines exactly one global: GameAudio.
 *
 *   GameAudio.init()                         call from a click/touch/key handler (idempotent, cheap:
 *                                            safe to call on every gesture; also re-unlocks iOS)
 *   GameAudio.setVolumes({master, music, sfx})   each 0..1, any subset (ambience follows sfx)
 *   GameAudio.getVolumes()                   -> {master, music, sfx}
 *   GameAudio.setMusic(id)                   'title'|'village'|'tavern'|'forest'|'cave'|'boss'|null
 *   GameAudio.setCombat(on)                  drums + driving bass layer, synced to current track
 *   GameAudio.setAmbience({wind, birds, crickets, fire, water, crowd, cave, rain})  0..1, omitted = 0
 *   GameAudio.play(name, {vol, pitch, pan, weight, crit, surface})
 *   GameAudio.setPaused(bool)                ducks + muffles everything except UI sounds
 *
 * Everything silently no-ops when Web Audio is unavailable. Requests made before init() are remembered.
 */
const GameAudio = (() => {
  'use strict';

  const W = typeof window !== 'undefined' ? window : null;
  const DOC = typeof document !== 'undefined' ? document : null;
  const AC = W ? (W.AudioContext || W.webkitAudioContext || null) : null;

  // ------------------------------------------------------------------ constants
  const LOOKAHEAD = 0.15;     // seconds scheduled ahead
  const TICK_MS = 25;         // scheduler period
  const XFADE = 2.0;          // music crossfade
  const AMB_RAMP = 1.5;       // ambience ramps
  const MAX_VOICES = 40;      // concurrent SFX voices
  const RATE_WINDOW = 40, RATE_MAX = 3; // same-name one-shots per window (ms)
  const MUSIC_LVL = 0.86, SFX_LVL = 1.4, AMB_LVL = 0.42, UI_LVL = 1.26;
  const UI_SET = { uiOpen: 1, uiClose: 1, uiClick: 1, uiHover: 1, blip: 1, denied: 1 };
  // Per-SFX loudness trims (measured offline so the mix is balanced: hits/impacts on top, UI subtle).
  const LVL = {
    hit: 1.1, swing: 1.4, swingBig: 0.7, hitMetal: 1.2, enemyHurt: 5, enemyDie: 0.75, playerHurt: 1, dash: 2.8,
    slam: 0.85, spin: 1.5, charge: 0.55, chargeReady: 1.1, coin: 0.62, pickup: 1.4, itemRare: 0.75, levelUp: 0.67,
    questStart: 0.65, questUpdate: 0.9, questComplete: 0.66, uiOpen: 1.8, uiClose: 1.8, uiClick: 1.8, uiHover: 1.9,
    denied: 0.3, blip: 2.3, equip: 1.3, potion: 0.7, eat: 1, chestOpen: 0.8, door: 0.33, step: 1.3, arrow: 1.35,
    fireball: 0.87, explosion: 0.7, 'break': 2.6, mine: 1.3, splash: 1.45, heal: 0.65, block: 1.8, bossRoar: 0.56,
    teleport: 0.47, bell: 0.38, shatter: 1.7
  };
  const TRACK_LVL = { title: 1.0, village: 1.4, tavern: 1.0, forest: 2.0, cave: 1.1, boss: 0.9 };
  const COMBAT_LVL = 0.7;
  const AMB_KEYS = ['wind', 'birds', 'crickets', 'fire', 'water', 'crowd', 'cave', 'rain'];
  const BED_LVL = { wind: 0.3, birds: 1.0, crickets: 1.9, fire: 0.48, water: 0.5, crowd: 0.45, cave: 0.35, rain: 0.375 };
  const BED_WET = { wind: 0.1, birds: 0.3, crickets: 0.15, fire: 0.05, water: 0.1, crowd: 0.12, cave: 0.8, rain: 0.05 };

  // ------------------------------------------------------------------ state
  let ctx = null, ready = false, failed = false;
  const vol = { master: 0.8, music: 0.7, sfx: 0.9 };
  let paused = false, hidden = false;
  let wantMusic = null, wantCombat = false, wantAmb = {};
  let timer = null;
  let mix, duckF, duck, comp, limiter, masterG, musicBus, musicWet, sfxBus, sfxWet, uiBus, ambBus, ambWet, reverb;
  let combatBus, combatL, combatR;
  let canPan = false;
  let nW, nP, nB, silentBuf, crackleBuf = null, rainBuf = null;
  const curves = {};
  let tracks = [], current = null;
  const combat = { on: false, ramp: mkRamp(), until: 0, kx: [10], fill: false, enter: false };
  const idle = { id: null, stepDur: 0.125, steps: 16, meter: '44', step: 0, next: 0, chordRoot: 45, combatAmt: 1 };
  const beds = {};
  let voiceEnds = [];
  const recent = {};

  // ------------------------------------------------------------------ small utils
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function irand(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function chance(p) { return Math.random() < p; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function nowMs() { return (W && W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
  function mkRamp() { return { t0: 0, t1: 0, v0: 0, v1: 0 }; }
  function rampVal(r, t) {
    if (t >= r.t1) return r.v1;
    if (t <= r.t0) return r.v0;
    return r.v0 + (r.v1 - r.v0) * (t - r.t0) / (r.t1 - r.t0);
  }
  // Linear ramp from the analytically-known current value (no reliance on AudioParam.value).
  function rampTo(param, r, target, dur) {
    const t = ctx.currentTime, cur = rampVal(r, t);
    param.cancelScheduledValues(t);
    param.setValueAtTime(cur, t);
    param.linearRampToValueAtTime(target, t + dur);
    r.t0 = t; r.t1 = t + dur; r.v0 = cur; r.v1 = target;
  }

  // ------------------------------------------------------------------ voice builder (node cleanup)
  // Every node created while a builder is open is recorded; when the last-stopping source ends,
  // the whole voice is disconnected. Builders nest (inner instruments join the outer voice).
  let VB = null, vDepth = 0;
  function vBegin() { if (vDepth++ === 0) VB = { nodes: [], last: null, end: 0 }; }
  function reg(n) { if (VB) VB.nodes.push(n); return n; }
  function regSrc(s, t1) {
    if (VB) {
      VB.nodes.push(s);
      if (t1 != null && t1 >= VB.end) { VB.end = t1; VB.last = s; }
    }
    return s;
  }
  function vEnd() {
    if (vDepth <= 0) { vDepth = 0; VB = null; return 0; }
    if (--vDepth > 0) return 0;
    const b = VB; VB = null;
    if (!b) return 0;
    const list = b.nodes;
    const done = () => {
      for (let i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) { /* ignore */ } }
      list.length = 0;
    };
    if (b.last) b.last.onended = done; else done();
    return b.end;
  }
  function vCollect() { // close builder, hand back node list (for persistent beds)
    const b = VB; VB = null; vDepth = 0;
    return b ? b.nodes : [];
  }
  function vReset() {
    if (VB) {
      const list = VB.nodes;
      for (let i = 0; i < list.length; i++) {
        try { if (list[i].stop) list[i].stop(); } catch (e) { /* ignore */ }
        try { list[i].disconnect(); } catch (e) { /* ignore */ }
      }
    }
    VB = null; vDepth = 0;
  }

  // ------------------------------------------------------------------ node helpers
  function gain(v, dest) {
    const g = ctx.createGain(); g.gain.value = v;
    if (dest) g.connect(dest);
    return reg(g);
  }
  function filter(type, f, q, dest) {
    const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f;
    if (q != null) n.Q.value = q;
    if (dest) n.connect(dest);
    return reg(n);
  }
  function panner(p, dest) {
    if (!canPan) return dest;
    const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1);
    n.connect(dest);
    return reg(n);
  }
  function shaper(k, dest) {
    const n = ctx.createWaveShaper(); n.curve = curve(k);
    if (dest) n.connect(dest);
    return reg(n);
  }
  function softClipCurve() { // input u in [-1,1] represents x = 2u; linear below 0.7, smooth knee to 1.0
    const N = 4096, c = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (i * 2 / (N - 1) - 1) * 2, a = Math.abs(x);
      c[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3));
    }
    return c;
  }
  function curve(k) {
    if (curves[k]) return curves[k];
    const N = 2048, c = new Float32Array(N), th = Math.tanh(k);
    for (let i = 0; i < N; i++) { const x = i * 2 / (N - 1) - 1; c[i] = Math.tanh(k * x) / th; }
    curves[k] = c;
    return c;
  }
  function osc(type, f, dest, t0, t1) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    if (dest) o.connect(dest);
    o.start(t0);
    if (t1 != null) o.stop(t1);
    return regSrc(o, t1);
  }
  function noise(buf, dest, t0, t1, rate) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    if (dest) s.connect(dest);
    s.start(t0, Math.random() * Math.max(0, buf.duration - 0.1));
    if (t1 != null) s.stop(t1);
    return regSrc(s, t1);
  }
  function wet(node, amt, bus) { const w = gain(amt, bus || sfxWet); node.connect(w); return w; }

  // envelopes (gain never exp-ramped to 0; linear ramps used for true zero)
  function envPerc(p, t, a, peak, d) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d;
  }
  function envAR(p, t, a, peak, hold, r) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    if (hold > 0) p.setValueAtTime(peak, t + a + hold);
    p.linearRampToValueAtTime(0, t + a + hold + r);
    return t + a + hold + r;
  }
  function sweep(p, t, f0, f1, d) {
    p.setValueAtTime(Math.max(1, f0), t);
    p.exponentialRampToValueAtTime(Math.max(1, f1), t + Math.max(0.005, d));
  }
  // Noise burst through a (swept) filter. o: {buf,type,f,f1,sd,q,a,d,v,rate}
  function nburst(dest, t, o) {
    vBegin();
    const a = o.a || 0.002, end = t + a + o.d;
    const g = gain(0, dest); envPerc(g.gain, t, a, o.v, o.d);
    const fl = filter(o.type || 'bandpass', o.f, o.q == null ? 1 : o.q, g);
    if (o.f1) sweep(fl.frequency, t, o.f, o.f1, o.sd || (a + o.d));
    noise(o.buf || nW, fl, t, end + 0.02, o.rate);
    vEnd();
    return g;
  }
  // Pitched blip with optional sweep. o: {type,f,f1,sd,a,d,v}
  function tone(dest, t, o) {
    vBegin();
    const a = o.a || 0.002, end = t + a + o.d;
    const g = gain(0, dest); envPerc(g.gain, t, a, o.v, o.d);
    const s = osc(o.type || 'sine', o.f, g, t, end + 0.02);
    if (o.f1) sweep(s.frequency, t, o.f, o.f1, o.sd || o.d);
    vEnd();
    return s;
  }
  // Random sharp spikes on a gain param (crunches, splinters, debris) - one source for many clicks.
  function spikes(p, t, n, span, vmin, vmax, dmin, dmax) {
    let tt = t;
    p.setValueAtTime(0, t);
    for (let i = 0; i < n; i++) {
      tt += rand(0, span / n);
      const d = rand(dmin, dmax), v = rand(vmin, vmax) * (1 - 0.5 * i / n);
      p.setValueAtTime(0, tt);
      p.linearRampToValueAtTime(v, tt + 0.0008);
      p.linearRampToValueAtTime(0, tt + d);
      tt += d;
    }
    return tt;
  }

  // ------------------------------------------------------------------ buffers
  function makeNoise(kind, secs) {
    const sr = ctx.sampleRate, len = Math.floor(sr * secs), X = Math.floor(sr * 0.05);
    const tmp = new Float32Array(len + X);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0, peak = 0;
    for (let i = 0; i < tmp.length; i++) {
      const w = Math.random() * 2 - 1;
      let v;
      if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      } else if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02; v = last;
      } else v = w;
      tmp[i] = v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), k = 0.95 / (peak || 1);
    for (let i = 0; i < len; i++) d[i] = tmp[i] * k;
    // crossfade head with the generated overrun so the loop point is seamless
    for (let i = 0; i < X; i++) { const x = i / X; d[i] = (tmp[i] * x + tmp[len + i] * (1 - x)) * k; }
    return buf;
  }
  function makeIR(secs) {
    const sr = ctx.sampleRate, len = Math.floor(sr * secs), buf = ctx.createBuffer(2, len, sr);
    const pre = Math.floor(sr * 0.012), fade = Math.floor(sr * 0.004);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const x = (i - pre) / (len - pre);
        const env = Math.pow(1 - x, 3.2) * (i - pre < fade ? (i - pre) / fade : 1);
        lp += (Math.random() * 2 - 1 - lp) * (0.8 - 0.62 * x); // darker as it decays
        d[i] = lp * env;
      }
      for (let k = 0; k < 10; k++) { // a few early reflections
        const i = pre + Math.floor(rand(0.003, 0.08) * sr);
        if (i < len) d[i] += (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.5);
      }
    }
    return buf;
  }
  function impulseBuf(secs, rate, bigP, dShort, dBig, ampFn) {
    const sr = ctx.sampleRate, len = Math.floor(sr * secs), buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let t = 0;
    for (;;) {
      t += -Math.log(1 - Math.random()) / rate * sr;
      if (t >= len - sr * 0.06) break;
      const big = Math.random() < bigP;
      const n = big ? 1 : (Math.random() < 0.15 ? irand(2, 5) : 1);
      let tt = t;
      for (let c = 0; c < n; c++) {
        const amp = ampFn(big), dl = (big ? rand(dBig[0], dBig[1]) : rand(dShort[0], dShort[1])) * sr;
        let prev = 0;
        const L = Math.min(len - Math.floor(tt) - 1, Math.floor(dl * 6));
        for (let i = 0; i < L; i++) {
          const w = Math.random() * 2 - 1, v = w - prev * 0.6; prev = w;
          d[Math.floor(tt) + i] += amp * Math.exp(-i / dl) * v * 0.6;
        }
        tt += rand(0.002, 0.012) * sr;
      }
    }
    for (let i = 0; i < len; i++) d[i] = clamp(d[i], -1, 1);
    return buf;
  }
  function getCrackle() {
    if (!crackleBuf) crackleBuf = impulseBuf(5.3, 26, 0.07, [0.0004, 0.0025], [0.003, 0.01],
      (big) => big ? rand(0.5, 1) : Math.pow(Math.random(), 2) * 0.55 + 0.02);
    return crackleBuf;
  }
  function getRain() {
    if (!rainBuf) rainBuf = impulseBuf(4.1, 150, 0.03, [0.0002, 0.0012], [0.002, 0.005],
      (big) => big ? rand(0.3, 0.6) : Math.pow(Math.random(), 3) * 0.5 + 0.015);
    return rainBuf;
  }

  // ------------------------------------------------------------------ graph
  function build() {
    canPan = typeof ctx.createStereoPanner === 'function';
    nW = makeNoise('white', 3); nP = makeNoise('pink', 3); nB = makeNoise('brown', 3);
    silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);

    // mix -> pause lowpass -> pause duck -> master volume -> compressor -> soft-clip safety -> out
    // (uiBus joins at the master volume, so UI clicks stay clear while paused)
    const pre = ctx.createGain(); pre.gain.value = 0.5;      // shaper input range is +-1: map +-2 into it
    limiter = ctx.createWaveShaper(); limiter.curve = softClipCurve();
    pre.connect(limiter); limiter.connect(ctx.destination);
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 5;
    comp.attack.value = 0.003; comp.release.value = 0.25;
    comp.connect(pre);
    masterG = ctx.createGain(); masterG.connect(comp);
    duck = ctx.createGain(); duck.connect(masterG);
    duckF = ctx.createBiquadFilter(); duckF.type = 'lowpass'; duckF.frequency.value = 20000; duckF.Q.value = -3;
    duckF.connect(duck);
    mix = ctx.createGain(); mix.gain.value = 1; mix.connect(duckF);
    uiBus = ctx.createGain(); uiBus.connect(masterG);         // not ducked by pause

    reverb = ctx.createConvolver(); reverb.buffer = makeIR(2.2);
    const rv = ctx.createGain(); rv.gain.value = 0.9; reverb.connect(rv); rv.connect(mix);

    musicBus = ctx.createGain(); musicBus.connect(mix);
    musicWet = ctx.createGain(); musicWet.connect(reverb);
    sfxBus = ctx.createGain(); sfxBus.connect(mix);
    sfxWet = ctx.createGain(); sfxWet.connect(reverb);
    ambBus = ctx.createGain(); ambBus.connect(mix);
    ambWet = ctx.createGain(); ambWet.connect(reverb);

    combatBus = ctx.createGain(); combatBus.gain.value = 0; combatBus.connect(musicBus);
    const cw = ctx.createGain(); cw.gain.value = 0.12; combatBus.connect(cw); cw.connect(musicWet);
    if (canPan) {
      combatL = ctx.createStereoPanner(); combatL.pan.value = -0.3; combatL.connect(combatBus);
      combatR = ctx.createStereoPanner(); combatR.pan.value = 0.35; combatR.connect(combatBus);
    } else combatL = combatR = combatBus;
  }
  function applyVolumes(instant) {
    const t = ctx.currentTime, tc = instant ? 0.001 : 0.05;
    const m = vol.master * vol.master, mu = vol.music * vol.music, s = vol.sfx * vol.sfx;
    masterG.gain.setTargetAtTime(m, t, tc);
    musicBus.gain.setTargetAtTime(MUSIC_LVL * mu, t, tc);
    musicWet.gain.setTargetAtTime(MUSIC_LVL * mu, t, tc);
    sfxBus.gain.setTargetAtTime(SFX_LVL * s, t, tc);
    sfxWet.gain.setTargetAtTime(SFX_LVL * s, t, tc);
    uiBus.gain.setTargetAtTime(UI_LVL * s, t, tc);
    ambBus.gain.setTargetAtTime(AMB_LVL * s, t, tc);
    ambWet.gain.setTargetAtTime(AMB_LVL * s, t, tc);
  }
  function applyPause(instant) {
    const t = ctx.currentTime;
    duck.gain.setTargetAtTime(paused ? 0.25 : 1, t, instant ? 0.001 : (paused ? 0.1 : 0.2));
    duckF.frequency.setTargetAtTime(paused ? 900 : 20000, t, instant ? 0.001 : (paused ? 0.1 : 0.25));
  }
  function resumeCtx() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  }
  function unlock() { // iOS: start a silent buffer inside the gesture
    try {
      const s = ctx.createBufferSource(); s.buffer = silentBuf; s.connect(ctx.destination);
      s.onended = () => { try { s.disconnect(); } catch (e) { /* ignore */ } };
      s.start(0);
    } catch (e) { /* ignore */ }
  }
  function onVis() {
    if (!ctx) return;
    hidden = !!DOC.hidden;
    try {
      if (hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); }
      else resumeCtx();
    } catch (e) { /* ignore */ }
  }
  function onGesture() { if (ctx && !hidden && ctx.state !== 'running') { resumeCtx(); unlock(); } }

  // ------------------------------------------------------------------ music theory
  const SC = {
    major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10], phryg: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11]
  };
  function dm(sc, root, d) { const L = sc.length, o = Math.floor(d / L); return root + 12 * o + sc[d - o * L]; }
  function chordOf(sc, root, deg, n) { const r = []; for (let i = 0; i < (n || 3); i++) r.push(dm(sc, root, deg + 2 * i)); return r; }
  function voice(ch, lo) { // close voicing within [lo, lo+12)
    const out = [];
    for (let i = 0; i < ch.length; i++) { const m = lo + (((ch[i] - lo) % 12) + 12) % 12; if (out.indexOf(m) < 0) out.push(m); }
    return out.sort((a, b) => a - b);
  }
  function chordTones(ch, lo, octs) { let out = []; for (let o = 0; o < octs; o++) out = out.concat(voice(ch, lo + 12 * o)); return out; }
  function bassOct(m) { while (m > 45) m -= 12; while (m < 34) m += 12; return m; }
  function bassOct2(m) { while (m > 50) m -= 12; while (m < 39) m += 12; return m; }
  function nearestDeg(d, cd, ok) {
    let best = d, bd = 99;
    for (let x = d - 4; x <= d + 4; x++) {
      const r = (((x - cd) % 7) + 7) % 7;
      if (ok.indexOf(r) >= 0 && Math.abs(x - d) < bd) { bd = Math.abs(x - d); best = x; }
    }
    return best;
  }
  // Random-walk melody on scale degrees, chord tones on strong beats, resolves at the end.
  function genMelody(o) {
    const ev = new Array(o.bars * o.spb).fill(null);
    let d = irand(o.lo + 2, o.hi - 2);
    for (let b = 0; b < o.bars; b++) {
      const cd = o.chords[b % o.chords.length], last = b === o.bars - 1;
      const rh = last ? pick(o.ends) : pick(o.rhythms);
      let pos = 0;
      for (let i = 0; i < rh.length; i++) {
        if (i === 0 || chance(0.3)) d = nearestDeg(d + pick([-1, 0, 1]), cd, [0, 2, 4]);
        else d += pick([-2, -1, -1, 1, 1, 2, 0, 3, -3]);
        if (d > o.hi) d = o.hi - (d - o.hi);
        if (d < o.lo) d = o.lo + (o.lo - d);
        if (last && i === rh.length - 1) d = nearestDeg(d, cd, [0, 2]);
        if (i === 0 || !chance(o.rest || 0.1)) ev[b * o.spb + pos] = { m: dm(o.sc, o.root, d), len: rh[i] };
        pos += rh[i];
      }
    }
    return ev;
  }

  // ------------------------------------------------------------------ instruments (music)
  function pluck(dest, t, m, v, dec, bright) {
    vBegin();
    const f = mtof(m); dec = dec || 1; bright = bright || 1;
    const g = gain(0, dest); envPerc(g.gain, t, 0.004, v, dec);
    const lp = filter('lowpass', 1000, 1.5, g);
    sweep(lp.frequency, t, Math.min(f * 9 * bright + 400, 14000), Math.min(f * 1.6 + 150, 8000), dec * 0.5);
    const end = t + 0.004 + dec + 0.03;
    osc('triangle', f, lp, t, end);
    osc('sawtooth', f * 1.004, gain(0.32, lp), t, end);
    vEnd();
  }
  function harp(dest, t, m, v, dec) {
    vBegin();
    const f = mtof(m); dec = dec || 2.2;
    const g = gain(0, dest); envPerc(g.gain, t, 0.003, v, dec);
    osc('sine', f, g, t, t + dec + 0.05);
    const g2 = gain(0, dest); envPerc(g2.gain, t, 0.002, v * 0.3, dec * 0.3);
    osc('triangle', f * 2, g2, t, t + dec * 0.3 + 0.05);
    vEnd();
  }
  const BELLP = [[1, 1, 1], [2, 0.32, 0.55], [2.76, 0.4, 0.38], [5.4, 0.16, 0.2], [8.93, 0.06, 0.1]];
  function bellF(dest, t, f, v, dec) {
    vBegin();
    dec = dec || 2;
    const g = gain(v * 0.5, dest);
    for (let i = 0; i < BELLP.length; i++) {
      const p = BELLP[i], ff = f * p[0];
      if (ff > 15000) continue;
      const pg = gain(0, g); envPerc(pg.gain, t, 0.0015, p[1], dec * p[2]);
      osc('sine', ff, pg, t, t + 0.0015 + dec * p[2] + 0.02);
    }
    vEnd();
  }
  function bellM(dest, t, m, v, dec) { bellF(dest, t, mtof(m), v, dec); }
  function pad(dest, t, ms, dur, v, o) {
    o = o || {};
    vBegin();
    const atk = Math.min(o.atk || 1, dur * 0.45), rel = Math.min(o.rel || 1.2, dur * 0.45);
    const hold = Math.max(0, dur - atk - rel), end = t + atk + hold + rel;
    const g = gain(0, dest); envAR(g.gain, t, atk, v / Math.sqrt(ms.length), hold, rel);
    const cut = o.cut || 1200;
    const lp = filter('lowpass', cut * 0.6, 0, g);
    lp.frequency.setValueAtTime(cut * 0.6, t);
    lp.frequency.linearRampToValueAtTime(cut, t + atk + hold * 0.5);
    lp.frequency.linearRampToValueAtTime(cut * 0.7, end);
    const a = panner(-0.45, lp), b = panner(0.45, lp), type = o.type || 'sawtooth', dt = type === 'sawtooth' ? 7.5 : 3.5;
    for (let i = 0; i < ms.length; i++) {
      const f = mtof(ms[i]);
      osc(type, f, a, t, end + 0.02).detune.value = -dt;
      osc(type, f, b, t, end + 0.02).detune.value = dt;
    }
    if (o.air) noise(nP, filter('bandpass', 2800, 0.6, gain(o.air, g)), t, end + 0.02);
    vEnd();
  }
  function lowNote(dest, t, m, dur, v) {
    vBegin();
    const f = mtof(m), atk = Math.min(1.5, dur * 0.3), rel = Math.min(2, dur * 0.4), hold = Math.max(0, dur - atk - rel);
    const g = gain(0, dest); const end = envAR(g.gain, t, atk, v, hold, rel) + 0.02;
    osc('sine', f, g, t, end);
    osc('triangle', f, gain(0.35, g), t, end);
    vEnd();
  }
  function flute(dest, t, m, dur, v) {
    vBegin();
    const f = mtof(m), a = Math.min(0.09, dur * 0.3), r = Math.min(0.18, dur * 0.4), hold = Math.max(0.01, dur - a - r);
    const end = t + a + hold + r;
    const g = gain(0, dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.linearRampToValueAtTime(v * 0.82, t + a + hold); g.gain.linearRampToValueAtTime(0, end);
    const o1 = osc('sine', f, g, t, end + 0.03), o2 = osc('triangle', f, gain(0.3, g), t, end + 0.03);
    sweep(o1.frequency, t, f * 0.985, f, 0.05); sweep(o2.frequency, t, f * 0.985, f, 0.05);
    const vib = gain(0, null); vib.connect(o1.frequency); vib.connect(o2.frequency);
    vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.4, dur));
    osc('sine', rand(4.8, 5.6), vib, t, end + 0.03);
    noise(nW, filter('bandpass', Math.min(f * 2, 9000), 1.5, gain(0.09, g)), t, end + 0.03);
    vEnd();
  }
  function fiddle(dest, t, m, dur, v, slide, dark) {
    vBegin();
    const f = mtof(m), a = Math.min(0.03, dur * 0.3), r = Math.min(0.07, dur * 0.4), hold = Math.max(0.005, dur - a - r);
    const end = t + a + hold + r;
    const g = gain(0, dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.linearRampToValueAtTime(v * 0.8, t + a + hold); g.gain.linearRampToValueAtTime(0, end);
    const bp = filter('bandpass', dark ? 900 : 1700, 0.6, g);
    const lp = filter('lowpass', dark ? 2200 : 5000, 0, bp);
    const o1 = osc('sawtooth', f, lp, t, end + 0.02), o2 = osc('sawtooth', f, lp, t, end + 0.02);
    o2.detune.value = 7;
    if (slide) { sweep(o1.frequency, t, f * 0.94, f, 0.07); sweep(o2.frequency, t, f * 0.94, f, 0.07); }
    const vib = gain(0, null); vib.connect(o1.frequency); vib.connect(o2.frequency);
    vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.3, dur));
    osc('sine', 5.8, vib, t, end + 0.02);
    vEnd();
  }
  function bassNote(dest, t, m, dur, v, br) {
    vBegin();
    const f = mtof(m); br = br || 1; dur = Math.max(0.04, dur);
    const g = gain(0, dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(v * 0.35, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    const lp = filter('lowpass', 1000, 4, g);
    sweep(lp.frequency, t, Math.min(f * 8 * br, 6000), f * 2, Math.max(0.05, dur * 0.8));
    osc('sawtooth', f, lp, t, t + dur + 0.07);
    osc('sine', f, gain(0.6, g), t, t + dur + 0.07);
    vEnd();
  }
  function oompah(dest, t, m, v) {
    vBegin();
    const f = mtof(m);
    const g = gain(0, dest); envPerc(g.gain, t, 0.01, v, 0.32);
    const lp = filter('lowpass', 900, 6, g); sweep(lp.frequency, t, 1400, 380, 0.2);
    const o = osc('square', f, lp, t, t + 0.36); sweep(o.frequency, t, f * 1.03, f, 0.04);
    osc('triangle', f, g, t, t + 0.36);
    vEnd();
  }
  function boing(dest, t, v) { // goblin jaw-harp
    vBegin();
    const d = 0.7, g = gain(0, dest); envPerc(g.gain, t, 0.005, v, d);
    const bp = filter('bandpass', 400, 8, g);
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(500, t + 0.35); bp.frequency.exponentialRampToValueAtTime(1100, t + 0.55);
    osc('sawtooth', 98, bp, t, t + d + 0.05);
    vEnd();
  }
  function stab(dest, t, ms, v, d) {
    vBegin();
    const g = gain(0, dest); envPerc(g.gain, t, 0.008, v / Math.sqrt(ms.length), d);
    const lp = filter('lowpass', 400, 5, g);
    lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(3200, t + 0.02);
    lp.frequency.exponentialRampToValueAtTime(700, t + d);
    for (let i = 0; i < ms.length; i++) {
      const f = mtof(ms[i]);
      osc('sawtooth', f, lp, t, t + d + 0.03).detune.value = -9;
      osc('sawtooth', f, lp, t, t + d + 0.03).detune.value = 9;
    }
    vEnd();
  }
  function brass(dest, t, m, dur, v) {
    vBegin();
    const f = mtof(m), end = t + dur + 0.14;
    const g = gain(0, dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03);
    g.gain.linearRampToValueAtTime(v * 0.72, t + 0.15); g.gain.setValueAtTime(v * 0.72, t + Math.max(0.16, dur));
    g.gain.linearRampToValueAtTime(0, end);
    const lp = filter('lowpass', f * 1.5, 2, g);
    lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.exponentialRampToValueAtTime(Math.min(f * 7, 9000), t + 0.04);
    lp.frequency.exponentialRampToValueAtTime(Math.min(f * 3.5, 6000), t + 0.22);
    osc('sawtooth', f, lp, t, end + 0.02).detune.value = -6;
    osc('sawtooth', f, lp, t, end + 0.02).detune.value = 6;
    vEnd();
  }
  function drone(dest, t, ms, dur, v, cut) {
    vBegin();
    const atk = 5, rel = 6, hold = Math.max(0, dur - atk - rel);
    const g = gain(0, dest); const end = envAR(g.gain, t, atk, v, hold, rel) + 0.02;
    const lp = filter('lowpass', cut, 3, g);
    osc('sine', rand(0.04, 0.09), gain(cut * 0.45, lp.frequency), t, end);
    for (let i = 0; i < ms.length; i++) {
      const f = mtof(ms[i]);
      osc('sawtooth', f, lp, t, end).detune.value = -6;
      osc('sawtooth', f, lp, t, end).detune.value = 5;
    }
    osc('sine', mtof(ms[0]), gain(0.9, g), t, end);
    vEnd();
  }
  function sigh(dest, t, f, v) {
    vBegin();
    const d = 6, g = gain(0, dest); envAR(g.gain, t, 2, v, 1.5, 2.5);
    const a = osc('sine', f, g, t, t + d + 0.05), b = osc('triangle', f * 1.06, gain(0.5, g), t, t + d + 0.05);
    sweep(a.frequency, t, f, f * 0.94, d); sweep(b.frequency, t, f * 1.06, f * 0.97, d);
    vEnd();
  }
  function whisper(dest, t, v) {
    vBegin();
    const g = gain(0, dest); envAR(g.gain, t, 1.5, v, 0.5, 1.8);
    const bp = filter('bandpass', 1000, 6, g); sweep(bp.frequency, t, 900, 2300, 3.8);
    noise(nP, bp, t, t + 3.9);
    vEnd();
  }
  function kick(dest, t, v) {
    vBegin();
    const g = gain(0, dest); envPerc(g.gain, t, 0.0015, v, 0.3);
    const o = osc('sine', 160, g, t, t + 0.34); sweep(o.frequency, t, 160, 42, 0.12);
    nburst(dest, t, { type: 'lowpass', f: 2500, q: 0, a: 0.0005, d: 0.012, v: v * 0.35 });
    vEnd();
  }
  function snare(dest, t, v) {
    vBegin();
    nburst(dest, t, { type: 'highpass', f: 1400, q: 0, a: 0.001, d: 0.17, v: v });
    tone(dest, t, { type: 'triangle', f: 210, f1: 160, sd: 0.05, a: 0.001, d: 0.09, v: v * 0.7 });
    vEnd();
  }
  function hat(dest, t, v, open) { nburst(dest, t, { type: 'highpass', f: 7500, q: 0, a: 0.0008, d: open ? 0.25 : 0.04, v: v }); }
  function handDrum(dest, t, v, tn) {
    vBegin();
    tn = tn || 1;
    tone(dest, t, { f: 210 * tn, f1: 105 * tn, sd: 0.05, a: 0.001, d: 0.2, v: v });
    nburst(dest, t, { type: 'bandpass', f: 900 * tn, q: 1.2, a: 0.0005, d: 0.03, v: v * 0.5 });
    vEnd();
  }
  function tom(dest, t, f, v) {
    vBegin();
    tone(dest, t, { f: f * 1.5, f1: f, sd: 0.06, a: 0.001, d: 0.35, v: v });
    nburst(dest, t, { type: 'lowpass', f: 1200, q: 0, a: 0.0005, d: 0.05, v: v * 0.4 });
    vEnd();
  }
  function crash(dest, t, v) {
    vBegin();
    nburst(dest, t, { type: 'highpass', f: 4500, q: 0, a: 0.002, d: 1.4, v: v });
    nburst(dest, t, { type: 'bandpass', f: 6500, q: 0.8, a: 0.002, d: 0.8, v: v * 0.5 });
    vEnd();
  }
  function boom(dest, t, v) {
    vBegin();
    tone(dest, t, { f: 70, f1: 32, sd: 0.8, a: 0.004, d: 1.6, v: v });
    nburst(dest, t, { buf: nB, type: 'lowpass', f: 220, q: 0, a: 0.01, d: 1.2, v: v * 0.8 });
    vEnd();
  }

  // ------------------------------------------------------------------ music tracks
  function makeTrack(id, bpm, stepsPerBar, beatsPerBar, wetAmt, root, meter) {
    const tr = {
      id: id, bpm: bpm, steps: stepsPerBar, meter: meter || '44',
      stepDur: 60 / bpm / (stepsPerBar / beatsPerBar),
      step: 0, next: 0, dying: false, fadeEnd: 0, killAt: Infinity,
      ramp: mkRamp(), chordRoot: root, combatAmt: 1, onStep: null, persist: []
    };
    const out = ctx.createGain(); out.gain.value = 0; out.connect(musicBus);
    const ws = ctx.createGain(); ws.gain.value = wetAmt; out.connect(ws); ws.connect(musicWet);
    tr.out = out; tr.C = out; tr.persist.push(out, ws);
    if (canPan) {
      tr.L = ctx.createStereoPanner(); tr.L.pan.value = -0.4; tr.L.connect(out);
      tr.R = ctx.createStereoPanner(); tr.R.pan.value = 0.4; tr.R.connect(out);
      tr.persist.push(tr.L, tr.R);
    } else tr.L = tr.R = out;
    tr.side = () => (Math.random() < 0.5 ? tr.L : tr.R);
    return tr;
  }

  const TRACKS = {};

  // Title: slow, majestic and mysterious. A aeolian pads with sparse harp/bell arpeggios.
  TRACKS.title = () => {
    const R = 45, sc = SC.aeolian;
    const tr = makeTrack('title', 60, 16, 4, 0.6, R);
    const PROGS = [[0, 5, 3, 4], [0, 5, 2, 6], [0, 3, 5, 6], [5, 6, 0, 0], [0, 6, 5, 4], [0, 2, 5, 6]];
    let prog = PROGS[0], chord = null, busy = 0;
    tr.onStep = (s, t) => {
      const st = s % 16, bar = (s / 16) | 0, D = tr.stepDur;
      if (st === 0 && bar % 2 === 0) {
        const k = (bar >> 1) % 4;
        if (k === 0 && bar > 0) prog = pick(PROGS);
        chord = chordOf(sc, R, prog[k], chance(0.35) ? 4 : 3);
        tr.chordRoot = chord[0];
        pad(tr.C, t, voice(chord, 55), 32 * D + 1, 0.075, { atk: 2.8, rel: 3.2, cut: 950 });
        lowNote(tr.C, t, bassOct(chord[0]), 32 * D + 0.5, 0.13);
        if (chance(0.3)) pad(tr.C, t + 2, [chord[0] + 24, chord[2] + 24], 6, 0.025, { atk: 2.5, rel: 2.5, cut: 3000, type: 'triangle' });
      }
      if (!chord) return;
      if (st % 4 === 0 && t > busy && chance(st === 0 ? 0.35 : 0.12)) {
        const tones = chordTones(chord, 64, 2), n = irand(3, 6), up = chance(0.7), sp = pick([2, 2, 3, 4]) * D;
        let idx = up ? irand(0, 2) : tones.length - 1 - irand(0, 2);
        for (let i = 0; i < n && idx >= 0 && idx < tones.length; i++, idx += up ? 1 : -1) {
          const dst = tr.side(), tt = t + i * sp;
          if (chance(0.75)) harp(dst, tt, tones[idx], rand(0.09, 0.14), 2.8);
          else bellM(dst, tt, tones[idx] + 12, rand(0.05, 0.08), 2.6);
        }
        busy = t + n * sp;
      }
      if (st === 8 && bar % 2 === 1 && chance(0.25)) bellM(tr.side(), t, Math.min(96, pick(chord) + 24), 0.06, 3.2);
      if (st === 0 && bar % 8 === 4 && chance(0.45)) { // slow, low flute call over the next 4 bars
        for (let i = 0; i < 4; i++) {
          const ch = chordOf(sc, R, prog[2 + (i >> 1)]);
          const m = pick(chordTones(ch, 62, 1));
          if (i === 3 && chance(0.4)) continue;
          flute(tr.C, t + i * 16 * D, m, 16 * D * 0.9, 0.06);
        }
      }
    };
    return tr;
  };

  // Village: pastoral F lydian, plucked arpeggios + occasional flute tune, 84 bpm.
  TRACKS.village = () => {
    const R = 53, sc = SC.lydian;
    const tr = makeTrack('village', 84, 16, 4, 0.32, R);
    const PROGS = [[0, 1, 0, 4], [0, 1, 5, 4], [0, 5, 1, 4], [0, 2, 1, 0], [5, 4, 0, 1], [0, 4, 5, 1], [0, 6, 5, 4], [0, 1, 2, 4]];
    const ARPS = [[0, 2, 4, 5, 4, 2, 1, 2], [0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 5], [0, 3, 1, 4, 2, 5, 3, 4],
      [0, 1, 2, 4, 5, 4, 2, 1], [0, 2, 3, 5, 3, 2, 1, -1], [0, -1, 2, 3, -1, 2, 4, 3]];
    const RH = [[4, 4, 8], [2, 2, 4, 8], [6, 2, 8], [4, 4, 4, 4], [8, 4, 4], [4, 2, 2, 8], [12, 4], [8, 8], [6, 2, 4, 4]];
    const ENDS = [[8, 8], [16], [4, 12]];
    let prog = PROGS[0], arp = ARPS[0], mel = null, chord = null, tones = null;
    tr.onStep = (s, t) => {
      const st = s % 16, bar = (s / 16) | 0, D = tr.stepDur, pb = bar % 4;
      if (st === 0) {
        if (pb === 0) {
          if (bar > 0) prog = pick(PROGS);
          arp = pick(ARPS);
          mel = (bar >= 4 && chance(0.6)) ? genMelody({ bars: 4, spb: 16, sc: sc, root: R + 12, chords: prog, lo: 3, hi: 11, rhythms: RH, ends: ENDS, rest: 0.08 }) : null;
          if (chance(0.2)) bellM(tr.side(), t + D * 2, dm(sc, R + 24, prog[0]) + 12, 0.05, 2.5);
        } else if (chance(0.25)) arp = pick(ARPS);
        chord = chordOf(sc, R, prog[pb]);
        tones = voice(chord, 55).concat(voice(chord, 67));
        tr.chordRoot = chord[0];
        pad(tr.C, t, voice(chord, 60), 16 * D + 0.6, 0.05, { atk: 0.9, rel: 1.2, cut: 1400 });
        pluck(tr.C, t, bassOct2(chord[0]), 0.3, 1.8, 0.6);
      }
      if (!chord) return;
      if (st === 8 && chance(0.65)) pluck(tr.C, t, bassOct2(chord[0] + 7), 0.2, 1.4, 0.6);
      if (st % 2 === 0) {
        const idx = arp[st >> 1];
        if (idx >= 0 && chance(0.93)) pluck(st % 4 === 0 ? tr.L : tr.R, t + rand(0, 0.01), tones[Math.min(idx, tones.length - 1)], st % 8 === 0 ? 0.2 : 0.15, 1.0, 1);
      }
      if (mel) { const e = mel[pb * 16 + st]; if (e) flute(tr.C, t, e.m, e.len * D * 0.95, 0.12); }
    };
    return tr;
  };

  // Tavern: jaunty G major jig in 6/8 (dotted quarter = 116), fiddle tune in AABB form,
  // oompah bass, strummed lute, hand drum, and the odd goblin jaw-harp boing.
  function genJig(prog, sc, base) {
    const ev = new Array(24).fill(null);
    const FIG = [[0, 1, 2], [0, -1, -2], [2, 1, 0], [0, 2, 4], [4, 2, 0], [0, 0, 1], [0, 'h', 1], [0, 'h', -1],
      [0, 1, 0], [0, -1, 0], [2, 'h', 0], [-2, -1, 0], [0, 4, 2], [0, 'h', 'h']];
    const LO = -1, HI = 11;
    let d = pick([2, 4, 7]);
    for (let b = 0; b < 4; b++) {
      const cd = prog[b];
      for (let g = 0; g < 2; g++) {
        const last = b === 3 && g === 1;
        const fig = last ? [0, 'h', 'h'] : pick(FIG);
        let a = last ? nearestDeg(d, cd, [0]) : nearestDeg(d + (g === 0 ? 0 : pick([-2, -1, 1, 2])), cd, [0, 2, 4]);
        let mx = -99, mn = 99;
        for (let k = 0; k < 3; k++) if (fig[k] !== 'h') { mx = Math.max(mx, fig[k]); mn = Math.min(mn, fig[k]); }
        if (a + mx > HI) a -= 7;
        if (a + mn < LO) a += 7;
        let lastIdx = -1;
        for (let k = 0; k < 3; k++) {
          const pos = b * 6 + g * 3 + k, f = fig[k];
          if (f === 'h') { if (lastIdx >= 0) ev[lastIdx].len++; continue; }
          ev[pos] = { m: dm(sc, base, a + f), len: 1 }; lastIdx = pos; d = a + f;
        }
      }
    }
    return ev;
  }
  TRACKS.tavern = () => {
    const R = 55, sc = SC.major;
    const tr = makeTrack('tavern', 116, 6, 2, 0.22, R, '68');
    const PA = [[0, 3, 0, 4], [0, 0, 3, 4], [0, 4, 0, 4], [0, 3, 4, 0]];
    const PB = [[3, 0, 3, 4], [5, 3, 0, 4], [0, 5, 3, 4], [3, 4, 0, 4], [3, 0, 4, 0]];
    const part = (P) => { const prog = pick(P); return { prog: prog, mel: genJig(prog, sc, R + 12) }; };
    let tune = null;
    tr.onStep = (s, t) => {
      const st = s % 6, bar = (s / 6) | 0, D = tr.stepDur, sec = (bar >> 2) % 4, pb = bar % 4;
      if (st === 0 && bar % 16 === 0) {
        if (!tune || chance(0.45)) tune = { A: part(PA), B: part(PB) };
        else if (chance(0.5)) tune.B = part(PB); else tune.A = part(PA);
      }
      if (!tune) return;
      const P = sec < 2 ? tune.A : tune.B, chord = chordOf(sc, R, P.prog[pb]);
      tr.chordRoot = chord[0];
      if (st === 0) oompah(tr.C, t, bassOct2(chord[0]), 0.3);
      if (st === 3) oompah(tr.C, t, bassOct2(chord[2]), 0.22);
      if (st === 2 || st === 5) {
        const vc = voice(chord, 57);
        for (let i = 0; i < vc.length; i++) pluck(i % 2 ? tr.L : tr.R, t + i * 0.009, vc[i], 0.08, 0.32, 0.8);
      }
      const hv = [0.42, 0, 0.15, 0.3, 0, 0.17][st];
      if (hv) handDrum(tr.R, t, hv, st === 0 ? 0.8 : 1);
      else if (chance(0.15)) handDrum(tr.R, t, 0.07, 1.25);
      const e = P.mel[pb * 6 + st];
      if (e) {
        fiddle(tr.C, t, e.m, e.len * D * 0.92, 0.13, chance(0.12));
        if (sec === 1 && chance(0.85)) flute(tr.L, t, e.m + 12, e.len * D * 0.9, 0.045);
        if (sec === 3) pluck(tr.R, t, e.m - 12, 0.1, 0.4);
      }
      if (bar % 16 === 15 && st === 3 && chance(0.45)) boing(tr.C, t, 0.5);
    };
    return tr;
  };

  // Forest: mysterious E dorian, sparse harp, airy pad, bell shimmers, 70 bpm.
  TRACKS.forest = () => {
    const R = 52, sc = SC.dorian;
    const tr = makeTrack('forest', 70, 16, 4, 0.5, R);
    const PROGS = [[0, 3, 0, 3], [0, 6, 3, 0], [0, 2, 6, 3], [0, 4, 6, 3], [0, 3, 2, 6], [0, 6, 4, 0]];
    const RH = [[8, 8], [4, 4, 8], [12, 4], [16], [6, 2, 8], [8, 4, 4]];
    const ENDS = [[16], [4, 12]];
    let prog = PROGS[0], chord = null, tones = null, mel = null;
    tr.onStep = (s, t) => {
      const st = s % 16, bar = (s / 16) | 0, D = tr.stepDur;
      if (st === 0 && bar % 2 === 0) {
        const k = (bar >> 1) % 4;
        if (k === 0) {
          if (bar > 0) prog = pick(PROGS);
          const ch8 = [prog[0], prog[0], prog[1], prog[1], prog[2], prog[2], prog[3], prog[3]];
          mel = (bar >= 8 && chance(0.35)) ? genMelody({ bars: 8, spb: 16, sc: sc, root: R + 12, chords: ch8, lo: 2, hi: 10, rhythms: RH, ends: ENDS, rest: 0.2 }) : null;
        }
        chord = chordOf(sc, R, prog[k], chance(0.5) ? 4 : 3);
        tones = chordTones(chord, 64, 2);
        tr.chordRoot = chord[0];
        pad(tr.C, t, voice(chord, 57), 32 * D + 1.5, 0.06, { atk: 2, rel: 2.5, cut: 1600, type: 'triangle', air: 0.5 });
        harp(tr.C, t, bassOct2(chord[0]), 0.22, 3.5);
      }
      if (!chord) return;
      if (st % 2 === 0 && chance(st % 8 === 0 ? 0.3 : 0.16)) {
        const m = chance(0.7) ? pick(tones) : dm(sc, R + 12, irand(5, 14));
        harp(tr.side(), t + rand(0, 0.015), m, rand(0.09, 0.16), 2.6);
        if (chance(0.15)) harp(tr.side(), t + 2 * D, pick(tones), rand(0.07, 0.12), 2.4);
      }
      if (st === 4 && bar % 2 === 1 && chance(0.28)) {
        const n = irand(5, 8), top = irand(8, 11);
        for (let i = 0; i < n; i++) bellM(tr.side(), t + i * 0.09 + rand(0, 0.02), dm(sc, R + 24, top - i), rand(0.025, 0.045), 2.2);
      }
      if (mel) { const e = mel[(bar % 8) * 16 + st]; if (e) flute(tr.C, t, e.m, e.len * D * 0.95, 0.08); }
    };
    return tr;
  };

  // Cave: dark D phrygian drone, distant dripping bells, sighs and deep booms. Sparse.
  TRACKS.cave = () => {
    const R = 38, sc = SC.phryg;
    const tr = makeTrack('cave', 60, 16, 4, 0.75, R);
    tr.onStep = (s, t) => {
      const st = s % 16, bar = (s / 16) | 0, D = tr.stepDur;
      if (st === 0 && bar % 4 === 0) {
        const second = chance(0.25) ? R + 1 : (chance(0.5) ? R + 7 : R + 12);
        drone(tr.C, t, [R, second], 64 * D + 6, 0.07, 300);
      }
      if (chance(0.045)) {
        const m = dm(sc, R + 36, irand(0, 10)), dst = tr.side();
        bellM(dst, t, m, rand(0.03, 0.07), rand(2, 3.5));
        if (chance(0.3)) bellM(dst, t + rand(0.3, 0.6), m, 0.02, 2);
      }
      if (st === 0 && bar % 8 === 6 && chance(0.4)) sigh(tr.C, t, mtof(pick([62, 63, 65, 68])), 0.04);
      if (st === 8 && chance(0.05)) boom(tr.C, t, 0.16);
      if (st === 0 && bar % 4 === 2 && chance(0.15)) whisper(tr.side(), t, 0.05);
    };
    return tr;
  };

  // Boss: D minor (harmonic V), 140 bpm driving ostinato, drums, brass stabs, menacing lead.
  TRACKS.boss = () => {
    const R = 38, _ = null;
    const tr = makeTrack('boss', 140, 16, 4, 0.22, R);
    tr.combatAmt = 0.45;
    const PROGS = [[0, 0, 5, 4], [0, 5, 3, 4], [0, 3, 5, 4], [0, 5, 6, 4], [0, 6, 5, 4], [0, 3, 0, 4]];
    const OST = [
      [0, _, 0, 0, 0, _, 0, 0, 0, _, 0, 0, 12, _, 10, _],
      [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 7, 0, 12, 0],
      [0, _, _, 0, _, _, 0, _, 0, _, _, 0, _, _, 12, _],
      [0, 12, 0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 7, _, 5, _],
      [0, _, 0, _, 0, _, 0, 12, 0, _, 0, _, 0, _, 1, _]
    ];
    const RH = [[8, 8], [4, 4, 8], [12, 4], [16], [6, 2, 8], [4, 4, 4, 4]];
    const ENDS = [[16], [8, 8]];
    const chordFor = (deg) => deg === 4 ? chordOf(SC.harm, R, 4) : chordOf(SC.aeolian, R, deg);
    let prog = PROGS[0], ost = OST[0], chord = null, mel = null, kx = [10], fill = false;
    tr.onStep = (s, t) => {
      const st = s % 16, bar = (s / 16) | 0, D = tr.stepDur, pb = bar % 4, phrase = bar >> 2;
      if (st === 0) {
        if (pb === 0) {
          if (bar > 0) prog = pick(PROGS);
          ost = pick(OST);
          mel = (phrase % 2 === 1 && chance(0.8)) ? genMelody({ bars: 4, spb: 16, sc: SC.harm, root: R + 24, chords: prog, lo: 0, hi: 9, rhythms: RH, ends: ENDS, rest: 0.05 }) : null;
          crash(tr.R, t, 0.13);
        }
        chord = chordFor(prog[pb]);
        tr.chordRoot = chord[0];
        kx = pick([[6], [10], [6, 10], [3, 10], [10, 14], [11]]);
        fill = pb === 3 && chance(0.5);
        stab(tr.C, t, voice(chord, 57), 0.1, 0.45);
        pad(tr.C, t, voice(chord, 50), 16 * D + 0.3, 0.035, { atk: 0.3, rel: 0.5, cut: 800 });
      }
      if (!chord) return;
      const o = ost[st];
      if (o != null) bassNote(tr.C, t, bassOct(chord[0]) + o, D * 0.9, st % 4 === 0 ? 0.26 : 0.2, 1.2);
      if (st === 0 || st === 8 || kx.indexOf(st) >= 0) kick(tr.C, t, 0.5);
      if (fill && st >= 12) tom(tr.C, t, [196, 165, 131, 110][st - 12], 0.3);
      else if (st === 4 || st === 12) snare(tr.C, t, 0.3);
      if (st % 2 === 0) hat(tr.R, t, st % 4 === 2 ? 0.1 : 0.07, false);
      if ((st === 6 || st === 10) && chance(0.2)) stab(tr.C, t, voice(chord, 57), 0.07, 0.2);
      if (mel) { const e = mel[pb * 16 + st]; if (e) fiddle(tr.L, t, e.m, e.len * D * 0.95, 0.09, false, true); }
    };
    return tr;
  };

  // ------------------------------------------------------------------ combat layer
  function combatStep(tr, s, t) {
    const factor = tr.stepDur > 0.2 ? 2 : 1, sub = tr.stepDur / factor;
    for (let k = 0; k < factor; k++) {
      const cs = s * factor + k, tt = t + k * sub;
      if (tr.meter === '68') combat68(cs, tt, sub, tr); else combat44(cs, tt, sub, tr);
    }
  }
  function combatEntry(t, a) {
    if (!combat.enter) return;
    combat.enter = false;
    crash(combatR, t, 0.16 * a);
  }
  function combat44(cs, t, sub, tr) {
    const i = cs % 16, bar = (cs / 16) | 0, a = tr.combatAmt, root = bassOct(tr.chordRoot);
    if (i === 0) {
      combat.kx = pick([[10], [3, 10], [6, 10], [10, 14], [3, 6, 10], [7, 10]]);
      combat.fill = bar % 4 === 3 && chance(0.5);
      if (bar % 8 === 0 && bar > 0) crash(combatR, t, 0.1 * a);
    }
    combatEntry(t, a);
    if (i === 0 || i === 8 || combat.kx.indexOf(i) >= 0) kick(combatBus, t, (i % 8 === 0 ? 0.6 : 0.45) * a);
    if (combat.fill && i >= 12) snare(combatL, t, (0.2 + 0.06 * (i - 12)) * a);
    else if (i === 4 || i === 12) snare(combatL, t, 0.4 * a);
    else if ((i === 7 || i === 15) && chance(0.2)) snare(combatL, t, 0.08 * a);
    if (i % 2 === 0) hat(combatR, t, (i % 4 === 2 ? 0.15 : 0.1) * a, false);
    else if (chance(0.6)) hat(combatR, t, 0.05 * a, false);
    if (i % 2 === 0) bassNote(combatBus, t, root + ((i === 6 || i === 14) ? 12 : 0), sub * 1.7, (i % 4 === 0 ? 0.3 : 0.22) * a, 1);
  }
  function combat68(cs, t, sub, tr) {
    const i = cs % 6, bar = (cs / 6) | 0, a = tr.combatAmt, root = bassOct(tr.chordRoot);
    if (i === 0 && bar % 8 === 0 && bar > 0) crash(combatR, t, 0.1 * a);
    combatEntry(t, a);
    if (i === 0) kick(combatBus, t, 0.6 * a);
    else if ((i === 2 && chance(0.3)) || (i === 5 && chance(0.3))) kick(combatBus, t, 0.4 * a);
    if (i === 3) snare(combatL, t, 0.4 * a);
    hat(combatR, t, (i % 3 === 0 ? 0.14 : 0.08) * a, false);
    bassNote(combatBus, t, root + (i === 2 || i === 5 ? 12 : 0), sub * 0.9, (i % 3 === 0 ? 0.3 : 0.2) * a, 1);
  }
  function combatAudible(now) { return combat.on || now < combat.until; }

  // ------------------------------------------------------------------ ambience beds
  const VOWELS = [[800, 1200], [400, 2000], [300, 2300], [450, 800], [330, 700], [600, 1700]];
  function stream(b, first, gap, fire) { b.streams.push({ next: first, gap: gap, fire: fire }); }
  const BEDS = {
    wind(b, t) {
      const body = gain(0.6, b.g), howl = gain(0.15, panner(0.4, b.g)), low = gain(0.3, b.g);
      const lp = filter('lowpass', 600, 0, body); noise(nP, lp, t, null);
      const bp = filter('bandpass', 800, 5, howl); noise(nP, bp, t, null, 0.97);
      noise(nB, filter('lowpass', 300, 0, low), t, null);
      stream(b, t, () => rand(1.2, 3.5), (tt) => {
        lp.frequency.setTargetAtTime(rand(300, 1400), tt, rand(0.6, 1.5));
        body.gain.setTargetAtTime(rand(0.25, 1), tt, rand(0.6, 1.4));
        bp.frequency.setTargetAtTime(rand(450, 1500), tt, rand(0.8, 1.6));
        howl.gain.setTargetAtTime(rand(0.02, 0.4), tt, rand(0.8, 1.5));
        low.gain.setTargetAtTime(rand(0.15, 0.45), tt, 1.2);
      });
    },
    birds(b, t) {
      stream(b, t + rand(0.2, 1.2), () => rand(0.35, 3.2) / (0.5 + 0.5 * b.level), (tt) => birdCall(b.g, tt));
    },
    crickets(b, t) {
      for (let i = 0; i < 3; i++) {
        const c = { f: rand(4200, 5400), per: rand(0.45, 0.9), pulses: irand(2, 4), pr: rand(0.022, 0.035), pan: rand(-0.8, 0.8), v: rand(0.4, 1) };
        stream(b, t + rand(0, 1), () => c.per * rand(0.9, 1.15) * (chance(0.08) ? 2.5 : 1), (tt) => cricket(b.g, tt, c));
      }
    },
    fire(b, t) {
      const rum = gain(0.5, b.g);
      noise(nB, filter('lowpass', 220, 0, rum), t, null);
      noise(nW, filter('highpass', 3000, 0, gain(0.025, b.g)), t, null);
      noise(getCrackle(), filter('highpass', 600, 0, gain(0.55, b.g)), t, null, 1);
      noise(getCrackle(), filter('highpass', 900, 0, gain(0.35, panner(0.45, b.g))), t, null, 0.83);
      stream(b, t + 0.2, () => rand(0.12, 0.5), (tt) => rum.gain.setTargetAtTime(rand(0.3, 0.75), tt, 0.15));
      stream(b, t + 0.5, () => rand(0.4, 2.8), (tt) => firePop(b.g, tt));
    },
    water(b, t) {
      const a = gain(0.45, b.g), bpA = filter('bandpass', 800, 0.7, a); noise(nP, bpA, t, null);
      const s = gain(0.12, b.g), bpS = filter('bandpass', 2600, 1.2, s); noise(nW, bpS, t, null);
      noise(nB, filter('lowpass', 350, 0, gain(0.35, b.g)), t, null);
      stream(b, t, () => rand(0.15, 0.6), (tt) => {
        bpA.frequency.setTargetAtTime(rand(500, 1300), tt, 0.12);
        a.gain.setTargetAtTime(rand(0.3, 0.6), tt, 0.1);
        bpS.frequency.setTargetAtTime(rand(1800, 3500), tt, 0.2);
      });
      stream(b, t, () => rand(0.03, 0.2), (tt) => bubble(b.g, tt));
    },
    crowd(b, t) {
      const lp = filter('lowpass', 1700, 0, b.g);
      noise(nB, filter('bandpass', 350, 0.7, gain(0.25, lp)), t, null);
      for (let i = 0; i < 3; i++) {
        const tg = gain(0, panner(rand(-0.6, 0.6), lp));
        const f1 = filter('bandpass', 700, 5, tg), f2 = filter('bandpass', 1300, 6, tg);
        const mixN = gain(1, null); mixN.connect(f1); mixN.connect(f2);
        const base = rand(100, 220) * (chance(0.4) ? 1.6 : 1); // some squeaky goblins
        const vo = osc('sawtooth', base, gain(0.5, mixN), t, null);
        noise(nP, gain(0.6, mixN), t, null);
        stream(b, t + rand(0, 0.3), () => rand(0.08, 0.22), (tt) => {
          tg.gain.setTargetAtTime(chance(0.25) ? 0 : rand(0.5, 1.6), tt, 0.03);
          const v = pick(VOWELS);
          f1.frequency.setTargetAtTime(v[0] * rand(0.9, 1.1), tt, 0.03);
          f2.frequency.setTargetAtTime(v[1] * rand(0.9, 1.1), tt, 0.03);
          vo.frequency.setTargetAtTime(base * rand(0.85, 1.2), tt, 0.05);
        });
      }
      stream(b, t + rand(2, 6), () => rand(4, 12), (tt) => laugh(b.g, tt));
      stream(b, t + rand(1, 4), () => rand(2, 7), (tt) => clink(b.g, tt));
    },
    cave(b, t) {
      const r = gain(0.8, b.g), lp = filter('lowpass', 140, 0, r); noise(nB, lp, t, null);
      stream(b, t, () => rand(2, 5), (tt) => {
        r.gain.setTargetAtTime(rand(0.5, 1), tt, 1.5);
        lp.frequency.setTargetAtTime(rand(90, 180), tt, 1.5);
      });
      stream(b, t + rand(0.3, 1.5), () => rand(0.6, 3.8), (tt) => drip(b.g, tt));
    },
    rain(b, t) {
      const h = gain(0.3, b.g);
      noise(nW, filter('highpass', 1500, 0, filter('lowpass', 9000, 0, h)), t, null);
      const body = gain(0.35, b.g);
      noise(nP, filter('lowpass', 1100, 0, body), t, null);
      noise(getRain(), gain(0.5, panner(-0.5, b.g)), t, null, 1);
      noise(getRain(), gain(0.4, panner(0.5, b.g)), t, null, 0.89);
      stream(b, t, () => rand(1.5, 4.5), (tt) => {
        h.gain.setTargetAtTime(rand(0.2, 0.4), tt, 1.2);
        body.gain.setTargetAtTime(rand(0.25, 0.45), tt, 1.2);
      });
    }
  };
  function birdCall(dest, t) {
    vBegin();
    const out = panner(rand(-0.85, 0.85), gain(rand(0.25, 1), dest));
    const sp = Math.random();
    if (sp < 0.3) { // tweets
      const n = irand(2, 5), f0 = rand(2600, 3800), up = rand(1.25, 1.6), dt = rand(0.08, 0.13), cd = rand(0.04, 0.07);
      const g = gain(0, out), o = osc('sine', f0, g, t, t + n * dt + 0.1);
      for (let i = 0; i < n; i++) {
        const tt = t + i * dt;
        o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f0 * up, tt + cd);
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.25, tt + 0.008); g.gain.linearRampToValueAtTime(0, tt + cd);
      }
    } else if (sp < 0.5) { // trill
      const f = rand(3500, 5200), d = rand(0.35, 0.9);
      const g = gain(0, out); envAR(g.gain, t, 0.04, 0.16, d - 0.12, 0.08);
      const o = osc('sine', f, g, t, t + d + 0.02);
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rand(0.85, 1.05), t + d);
      osc(chance(0.5) ? 'sine' : 'triangle', rand(22, 38), gain(rand(300, 700), o.frequency), t, t + d + 0.02);
    } else if (sp < 0.75) { // song
      const n = irand(4, 8), g = gain(0, out), o = osc('sine', 3000, g, t, t + n * 0.17 + 0.1);
      let tt = t;
      for (let i = 0; i < n; i++) {
        const nd = rand(0.05, 0.11), f1 = rand(2000, 4800), f2 = f1 * rand(0.7, 1.4);
        o.frequency.setValueAtTime(f1, tt); o.frequency.exponentialRampToValueAtTime(f2, tt + nd);
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.2, tt + 0.01); g.gain.linearRampToValueAtTime(0, tt + nd);
        tt += nd + rand(0.01, 0.05);
      }
    } else if (sp < 0.92) { // fee-bee whistle
      const f = rand(3400, 4200), g = gain(0, out), o = osc('sine', f, g, t, t + 0.8);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.03); g.gain.setValueAtTime(0.18, t + 0.27); g.gain.linearRampToValueAtTime(0, t + 0.32);
      g.gain.setValueAtTime(0, t + 0.37); g.gain.linearRampToValueAtTime(0.15, t + 0.41); g.gain.setValueAtTime(0.15, t + 0.66); g.gain.linearRampToValueAtTime(0, t + 0.72);
      o.frequency.setValueAtTime(f, t); o.frequency.setValueAtTime(f * 0.84, t + 0.345); o.frequency.linearRampToValueAtTime(f * 0.8, t + 0.72);
    } else { // dove
      const f = rand(480, 620), g = gain(0, out), o = osc('sine', f, g, t, t + 1.6);
      const N = [[0, 0.3], [0.42, 0.55], [1.05, 0.4]];
      for (let i = 0; i < N.length; i++) {
        const tt = t + N[i][0], d = N[i][1];
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.12, tt + 0.08); g.gain.linearRampToValueAtTime(0, tt + d);
        o.frequency.setValueAtTime(f * 1.05, tt); o.frequency.exponentialRampToValueAtTime(f, tt + 0.1);
      }
    }
    vEnd();
  }
  function cricket(dest, t, c) {
    vBegin();
    const g = gain(0, panner(c.pan, dest));
    osc('sine', c.f * rand(0.995, 1.005), g, t, t + c.pulses * c.pr + 0.02);
    for (let i = 0; i < c.pulses; i++) {
      const tt = t + i * c.pr, on = c.pr * 0.6;
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.12 * c.v, tt + on * 0.3); g.gain.linearRampToValueAtTime(0, tt + on);
    }
    vEnd();
  }
  function firePop(dest, t) {
    vBegin();
    const pn = panner(rand(-0.5, 0.5), dest);
    nburst(pn, t, { type: 'bandpass', f: rand(1200, 3500), q: 1.2, a: 0.0005, d: rand(0.01, 0.03), v: rand(0.25, 0.6) });
    if (chance(0.4)) nburst(pn, t + rand(0.02, 0.06), { type: 'bandpass', f: rand(1500, 4000), q: 1.2, a: 0.0005, d: 0.012, v: rand(0.1, 0.3) });
    vEnd();
  }
  function bubble(dest, t) {
    vBegin();
    const f = rand(350, 1100), d = rand(0.02, 0.06);
    tone(panner(rand(-0.6, 0.6), dest), t, { f: f, f1: f * rand(1.5, 2.4), sd: d, a: 0.003, d: d + 0.02, v: rand(0.03, 0.12) });
    vEnd();
  }
  function laugh(dest, t) {
    vBegin();
    const n = irand(3, 6), f0 = rand(170, 320) * (chance(0.5) ? 1.5 : 1), sp = rand(0.11, 0.15), end = t + n * sp + 0.1;
    const g = gain(0, panner(rand(-0.7, 0.7), dest));
    const b1 = filter('bandpass', 850, 3, g), b2 = filter('bandpass', 1300, 4, g);
    const mixN = gain(1, null); mixN.connect(b1); mixN.connect(b2);
    const o = osc('sawtooth', f0, mixN, t, end);
    noise(nP, gain(0.2, mixN), t, end);
    for (let i = 0; i < n; i++) {
      const tt = t + i * sp, f = f0 * (1 - i * 0.04);
      o.frequency.setValueAtTime(f * 1.08, tt); o.frequency.exponentialRampToValueAtTime(f * 0.92, tt + sp * 0.7);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.9 * (1 - i * 0.1), tt + 0.015); g.gain.linearRampToValueAtTime(0, tt + sp * 0.65);
    }
    vEnd();
  }
  function clink(dest, t) {
    vBegin();
    const pn = panner(rand(-0.7, 0.7), dest), f = rand(2400, 3400), v = rand(0.04, 0.1);
    tone(pn, t, { f: f, a: 0.001, d: 0.18, v: v });
    tone(pn, t, { f: f * 1.47, a: 0.001, d: 0.1, v: v * 0.6 });
    if (chance(0.5)) tone(pn, t + rand(0.05, 0.12), { f: f * 1.1, a: 0.001, d: 0.12, v: v * 0.6 });
    vEnd();
  }
  function drip(dest, t) {
    vBegin();
    const pn = panner(rand(-0.8, 0.8), dest), f = rand(1100, 2600);
    tone(pn, t, { f: f, f1: f * 0.55, sd: 0.05, a: 0.001, d: 0.14, v: rand(0.1, 0.3) });
    if (chance(0.3)) { const f2 = f * rand(0.9, 1.1); tone(pn, t + rand(0.08, 0.2), { f: f2, f1: f2 * 0.6, sd: 0.04, a: 0.001, d: 0.1, v: rand(0.05, 0.12) }); }
    vEnd();
  }
  function makeBed(key) {
    const t = ctx.currentTime + 0.02;
    const b = { key: key, level: 0, target: 0, ramp: mkRamp(), killAt: Infinity, nodes: [], streams: [] };
    b.g = ctx.createGain(); b.g.gain.value = 0; b.g.connect(ambBus);
    b.w = ctx.createGain(); b.w.gain.value = BED_WET[key]; b.g.connect(b.w); b.w.connect(ambWet);
    vBegin();
    try { BEDS[key](b, t); } catch (e) { b.nodes = vCollect(); destroyBed(b); throw e; }
    b.nodes = vCollect();
    return b;
  }
  function destroyBed(b) {
    for (let i = 0; i < b.nodes.length; i++) {
      const n = b.nodes[i];
      try { if (n.stop) n.stop(); } catch (e) { /* ignore */ }
      try { n.disconnect(); } catch (e) { /* ignore */ }
    }
    b.nodes.length = 0; b.streams.length = 0;
    try { b.g.disconnect(); b.w.disconnect(); } catch (e) { /* ignore */ }
  }
  function applyAmb() {
    const now = ctx.currentTime;
    for (let i = 0; i < AMB_KEYS.length; i++) {
      const k = AMB_KEYS[i], lv = wantAmb[k] || 0;
      let b = beds[k];
      if (lv > 0.001) {
        if (!b) { try { b = beds[k] = makeBed(k); } catch (e) { vReset(); continue; } }
        if (Math.abs(b.target - lv) > 0.001 || b.killAt !== Infinity) {
          rampTo(b.g.gain, b.ramp, lv * BED_LVL[k], AMB_RAMP);
          b.target = lv; b.level = lv; b.killAt = Infinity;
        }
      } else if (b && b.target > 0) {
        rampTo(b.g.gain, b.ramp, 0, AMB_RAMP);
        b.target = 0; b.level = 0; b.killAt = now + AMB_RAMP + 0.2;
      }
    }
  }

  // ------------------------------------------------------------------ scheduler
  function musicMuted() { return vol.music <= 0.001 || vol.master <= 0.001; }
  function runGrid(tr, now, horizon, isConductor) {
    if (tr.next < now - 0.25) { // stalled (throttled timer) - skip ahead rather than burst
      const missed = Math.ceil((now + 0.02 - tr.next) / tr.stepDur);
      tr.next += missed * tr.stepDur; tr.step += missed;
    }
    let guard = 0;
    while (tr.next < horizon && guard++ < 64) {
      const t = tr.next, s = tr.step;
      if (!musicMuted()) {
        if (tr.onStep) { try { tr.onStep(s, t); } catch (e) { vReset(); } }
        if (isConductor && combatAudible(now)) { try { combatStep(tr, s, t); } catch (e) { vReset(); } }
      }
      tr.step++; tr.next += tr.stepDur;
    }
  }
  function tick() {
    if (!ready) return;
    try {
      const now = ctx.currentTime, horizon = now + LOOKAHEAD;
      for (let i = tracks.length - 1; i >= 0; i--) {
        const tr = tracks[i];
        if (tr.dying) {
          if (now >= tr.killAt) {
            for (let j = 0; j < tr.persist.length; j++) { try { tr.persist[j].disconnect(); } catch (e) { /* ignore */ } }
            tracks.splice(i, 1);
            continue;
          }
          if (now >= tr.fadeEnd) continue;
        }
        runGrid(tr, now, horizon, tr === current);
      }
      if (!current && combatAudible(now)) runGrid(idle, now, horizon, true);
      for (const k in beds) {
        const b = beds[k];
        if (b.target <= 0 && now >= b.killAt) { destroyBed(b); delete beds[k]; continue; }
        for (let j = 0; j < b.streams.length; j++) {
          const st = b.streams[j];
          if (st.next < now - 0.3) st.next = now + 0.02;
          let guard = 0;
          while (st.next < horizon && guard++ < 50) {
            try { st.fire(st.next); } catch (e) { vReset(); }
            st.next += Math.max(0.01, st.gap());
          }
        }
      }
    } catch (e) { vReset(); }
  }

  function fadeOut(tr, d) {
    const now = ctx.currentTime;
    tr.dying = true;
    rampTo(tr.out.gain, tr.ramp, 0, d);
    tr.fadeEnd = now + d; tr.killAt = now + d + 0.5;
  }
  function switchTrack(id) {
    const now = ctx.currentTime;
    if (current) {
      if (current.id === id) return;
      idle.chordRoot = current.chordRoot;
      fadeOut(current, XFADE);
      current = null;
    }
    if (id && TRACKS[id]) {
      const tr = TRACKS[id]();
      tr.next = now + 0.08;
      rampTo(tr.out.gain, tr.ramp, TRACK_LVL[id] || 1, id === 'title' ? 3 : XFADE);
      tracks.push(tr); current = tr;
    }
    const dying = tracks.filter((x) => x.dying);
    while (dying.length > 2) { const d = dying.shift(); if (d.fadeEnd > now + 0.3) fadeOut(d, 0.3); }
  }

  // ------------------------------------------------------------------ SFX
  const SFX = Object.create(null);

  SFX.swing = (out, t, o, p) => {
    const w = clamp(num(o.weight, 0.3), 0, 1), r = p * rand(0.94, 1.06), d = 0.15 + 0.2 * w;
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55 - 0.1 * w, t + d * 0.38);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const bp = filter('bandpass', 1000, 2.6 - 1.4 * w, g);
    bp.frequency.setValueAtTime((700 - 300 * w) * r, t);
    bp.frequency.exponentialRampToValueAtTime((3000 - 1500 * w) * r, t + d * 0.4);
    bp.frequency.exponentialRampToValueAtTime((1100 - 500 * w) * r, t + d);
    noise(nW, bp, t, t + d + 0.02);
    if (w < 0.7) nburst(out, t + d * 0.2, { type: 'highpass', f: 5000 * r, q: 0, a: d * 0.2, d: d * 0.4, v: 0.14 * (1 - w) });
    if (w > 0.3) nburst(out, t, { buf: nP, type: 'lowpass', f: 500 * r, q: 0, a: d * 0.4, d: d * 0.6, v: 0.35 * w });
  };
  SFX.swingBig = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05), d = 0.42;
    let dst = out;
    if (canPan && o.pan == null) {
      dst = panner(-0.5, out);
      dst.pan.setValueAtTime(-0.5, t); dst.pan.linearRampToValueAtTime(0.5, t + d);
    }
    const g = gain(0, dst);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.75, t + d * 0.4); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const bp = filter('bandpass', 500, 1.1, g);
    bp.frequency.setValueAtTime(350 * r, t); bp.frequency.exponentialRampToValueAtTime(1500 * r, t + d * 0.42);
    bp.frequency.exponentialRampToValueAtTime(450 * r, t + d);
    noise(nW, bp, t, t + d + 0.02);
    nburst(dst, t, { buf: nP, type: 'lowpass', f: 380 * r, q: 0, a: d * 0.4, d: d * 0.6, v: 0.7 });
    tone(dst, t + d * 0.15, { f: 110 * r, f1: 55 * r, sd: d * 0.8, a: d * 0.3, d: d * 0.55, v: 0.3 });
  };
  SFX.hit = (out, t, o, p) => {
    const w = clamp(num(o.weight, 0.5), 0, 1), r = p * rand(0.93, 1.07), crit = !!o.crit;
    const sh = shaper(2.5, gain(0.85, out));
    tone(sh, t, { f: (170 - 50 * w) * r, f1: (48 - 8 * w) * r, sd: 0.11, a: 0.001, d: 0.16 + 0.1 * w, v: 0.85 });
    nburst(sh, t, { type: 'lowpass', f: 4000 * r, f1: 700 * r, sd: 0.08, q: 0, a: 0.001, d: 0.08 + 0.04 * w, v: 0.75 });
    nburst(out, t, { type: 'bandpass', f: 1400 * r, q: 1.4, a: 0.0005, d: 0.035, v: 0.5 });
    tone(out, t, { type: 'triangle', f: 320 * r, f1: 160 * r, sd: 0.05, a: 0.001, d: 0.06, v: 0.25 });
    if (crit) {
      out.gain.value *= 1.3;
      nburst(out, t, { type: 'highpass', f: 3500, q: 0, a: 0.0005, d: 0.07, v: 0.55 });
      tone(out, t + 0.005, { type: 'triangle', f: 1900 * r, f1: 1500 * r, sd: 0.2, a: 0.001, d: 0.28, v: 0.12 });
      tone(out, t + 0.005, { f: 2850 * r, a: 0.001, d: 0.22, v: 0.08 });
      tone(sh, t, { f: 420 * r, f1: 110 * r, sd: 0.08, a: 0.001, d: 0.12, v: 0.4 });
      wet(out, 0.25);
    }
  };
  SFX.hitMetal = (out, t, o, p) => {
    const r = p * rand(0.96, 1.04), f = 540 * r;
    const P = [[1, 0.3, 0.7], [2.32, 0.22, 0.5], [3.67, 0.17, 0.35], [4.81, 0.12, 0.25], [6.1, 0.08, 0.18], [1.007, 0.18, 0.6]];
    for (let i = 0; i < P.length; i++) tone(out, t, { f: f * P[i][0], a: 0.001, d: P[i][2], v: P[i][1] });
    nburst(out, t, { type: 'highpass', f: 2500, q: 0, a: 0.0005, d: 0.04, v: 0.5 });
    tone(out, t, { f: 200 * r, f1: 90 * r, sd: 0.06, a: 0.001, d: 0.09, v: 0.35 });
    wet(out, 0.2);
  };
  SFX.enemyHurt = (out, t, o, p) => {
    const r = p * rand(0.9, 1.1);
    const g = gain(0, out); envPerc(g.gain, t, 0.004, 0.45, 0.16);
    const bp = filter('bandpass', 1000 * r, 2.2, g);
    const s = osc('sawtooth', 360 * r, bp, t, t + 0.2); sweep(s.frequency, t, 360 * r, 170 * r, 0.15);
    nburst(out, t, { type: 'bandpass', f: 2200 * r, q: 1, a: 0.001, d: 0.06, v: 0.25 });
    nburst(out, t, { buf: nP, type: 'lowpass', f: 900 * r, q: 0, a: 0.002, d: 0.1, v: 0.3 });
  };
  SFX.enemyDie = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05);
    tone(out, t, { f: 700 * r, f1: 140 * r, sd: 0.07, a: 0.001, d: 0.1, v: 0.5 });
    nburst(out, t, { type: 'bandpass', f: 2500 * r, f1: 400 * r, sd: 0.18, q: 0.9, a: 0.001, d: 0.2, v: 0.5 });
    nburst(out, t, { buf: nP, type: 'lowpass', f: 900, f1: 200, sd: 0.35, q: 0, a: 0.005, d: 0.35, v: 0.45 });
    const g = gain(0, out); envAR(g.gain, t + 0.03, 0.01, 0.16, 0.2, 0.25);
    const lp = filter('lowpass', 2500, 1, g);
    const s = osc('square', 660 * r, lp, t + 0.03, t + 0.52); sweep(s.frequency, t + 0.03, 660 * r, 90 * r, 0.48);
    osc('sine', 18, gain(40 * r, s.frequency), t + 0.03, t + 0.52);
    wet(out, 0.15);
  };
  SFX.playerHurt = (out, t, o, p) => {
    const r = p * rand(0.97, 1.03);
    const sh = shaper(3, gain(0.8, out));
    tone(sh, t, { f: 150 * r, f1: 45 * r, sd: 0.15, a: 0.001, d: 0.25, v: 0.75 });
    nburst(sh, t, { type: 'lowpass', f: 3000, f1: 500, sd: 0.12, q: 0, a: 0.001, d: 0.14, v: 0.65 });
    const g = gain(0, out); envPerc(g.gain, t, 0.005, 0.22, 0.3);
    const lp = filter('lowpass', 1800, 2, g);
    const a = osc('sawtooth', 420 * r, lp, t, t + 0.34); sweep(a.frequency, t, 420 * r, 150 * r, 0.28);
    const b = osc('square', 445 * r, lp, t, t + 0.34); sweep(b.frequency, t, 445 * r, 158 * r, 0.28);
  };
  SFX.dash = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05), d = 0.2;
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const bp = filter('bandpass', 500, 0.9, g); sweep(bp.frequency, t, 500 * r, 3800 * r, d * 0.8);
    noise(nW, bp, t, t + d + 0.02);
    nburst(out, t, { buf: nP, type: 'lowpass', f: 600, q: 0, a: 0.01, d: 0.12, v: 0.3 });
  };
  SFX.slam = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05);
    const sh = shaper(3, gain(0.8, out));
    tone(sh, t, { f: 110 * r, f1: 32 * r, sd: 0.4, a: 0.002, d: 0.75, v: 0.95 });
    nburst(sh, t, { buf: nB, type: 'lowpass', f: 900, f1: 120, sd: 0.5, q: 0, a: 0.002, d: 0.7, v: 0.95 });
    nburst(out, t, { type: 'bandpass', f: 1600, q: 0.8, a: 0.0005, d: 0.06, v: 0.55 });
    const g = gain(0, out), bp = filter('bandpass', 3200, 1.3, g);
    const end = spikes(g.gain, t + 0.05, irand(8, 12), 0.55, 0.15, 0.45, 0.01, 0.035);
    noise(nW, bp, t + 0.05, end + 0.02);
    wet(out, 0.3);
  };
  SFX.spin = (out, t, o, p) => {
    const r = p * rand(0.96, 1.04), d = 0.6;
    let dst = out;
    const lfo = osc('sine', 8, null, t, t + d + 0.02);
    lfo.frequency.setValueAtTime(7, t); lfo.frequency.linearRampToValueAtTime(12, t + d);
    if (canPan && o.pan == null) { dst = panner(0, out); lfo.connect(gain(0.6, dst.pan)); }
    const g = gain(0, dst);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.1); g.gain.setValueAtTime(0.5, t + d * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const trem = gain(0.55, g); lfo.connect(gain(0.45, trem.gain));
    const bp = filter('bandpass', 1500 * r, 1.4, trem); lfo.connect(gain(700 * r, bp.frequency));
    noise(nW, bp, t, t + d + 0.02);
    nburst(dst, t, { buf: nP, type: 'lowpass', f: 450, q: 0, a: 0.1, d: d - 0.1, v: 0.3 });
  };
  SFX.charge = (out, t, o, p) => {
    const d = 0.95, g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + d * 0.85); g.gain.linearRampToValueAtTime(0, t + d);
    const trem = gain(0.7, g);
    const lp = filter('lowpass', 400, 4, trem); sweep(lp.frequency, t, 400, 3500, d);
    const a = osc('sawtooth', 110 * p, lp, t, t + d + 0.02); sweep(a.frequency, t, 110 * p, 440 * p, d);
    const b = osc('square', 222 * p, gain(0.5, lp), t, t + d + 0.02); sweep(b.frequency, t, 222 * p, 888 * p, d);
    const lfo = osc('sine', 14, gain(0.3, trem.gain), t, t + d + 0.02);
    sweep(lfo.frequency, t, 14, 32, d);
    nburst(out, t + 0.3, { type: 'highpass', f: 5000, q: 0, a: d - 0.35, d: 0.05, v: 0.06 });
  };
  SFX.chargeReady = (out, t, o, p) => {
    const F = [1568, 2349, 3136];
    for (let i = 0; i < F.length; i++) bellF(out, t + i * 0.035, F[i] * p, 0.24, 0.6);
    tone(out, t, { type: 'triangle', f: 4186 * p, a: 0.001, d: 0.25, v: 0.05 });
    nburst(out, t, { type: 'highpass', f: 6000, q: 0, a: 0.002, d: 0.15, v: 0.07 });
    wet(out, 0.35);
  };
  SFX.coin = (out, t, o, p) => {
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.003); g.gain.setValueAtTime(0.16, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
    const s = osc('square', 988 * p, filter('lowpass', 7000, 0, g), t, t + 0.4);
    s.frequency.setValueAtTime(1319 * p, t + 0.07);
    wet(out, 0.1);
  };
  SFX.pickup = (out, t, o, p) => {
    tone(out, t, { f: 520 * p, f1: 1100 * p, sd: 0.08, a: 0.004, d: 0.16, v: 0.3 });
    tone(out, t + 0.05, { type: 'triangle', f: 1320 * p, a: 0.003, d: 0.12, v: 0.1 });
  };
  SFX.itemRare = (out, t, o, p) => {
    const N = [72, 76, 79, 83, 86, 90, 91];
    for (let i = 0; i < N.length; i++) bellF(out, t + i * 0.06, mtof(N[i] + 12) * p, 0.16, 1.4);
    const g = gain(0, out); envAR(g.gain, t, 0.3, 0.05, 0.4, 0.9);
    const trem = gain(0.6, g);
    osc('sine', 9, gain(0.4, trem.gain), t, t + 1.65);
    const F = [2093, 2637, 3136];
    for (let i = 0; i < F.length; i++) osc('sine', F[i] * p, trem, t, t + 1.65);
    nburst(out, t + 0.05, { type: 'highpass', f: 7000, q: 0, a: 0.3, d: 0.9, v: 0.05 });
    wet(out, 0.5);
  };
  SFX.levelUp = (out, t, o, p) => {
    const tp = Math.log2(p) * 12, S = [60, 64, 67, 72, 76, 79, 84];
    for (let i = 0; i < S.length; i++) brass(out, t + i * 0.07, S[i] + tp, 0.12, 0.12);
    const C = [72, 76, 79, 84];
    for (let i = 0; i < C.length; i++) brass(out, t + 0.5, C[i] + tp, 0.6, 0.07);
    for (let i = 0; i < C.length; i++) bellM(out, t + 0.5 + i * 0.05, C[i] + 12 + tp, 0.12, 1.2);
    for (let i = 0; i < 8; i++) tone(out, t + rand(0.55, 1.35), { f: rand(3000, 6500) * p, a: 0.001, d: rand(0.08, 0.2), v: rand(0.02, 0.05) });
    tone(out, t + 0.5, { f: 130 * p, f1: 65 * p, sd: 0.3, a: 0.005, d: 0.5, v: 0.25 });
    nburst(out, t + 0.5, { type: 'highpass', f: 6000, q: 0, a: 0.01, d: 0.9, v: 0.05 });
    wet(out, 0.45);
  };
  SFX.questStart = (out, t, o, p) => {
    const tp = Math.log2(p) * 12;
    tom(out, t, 110 * p, 0.25);
    brass(out, t, 67 + tp, 0.16, 0.14);
    brass(out, t + 0.2, 72 + tp, 0.55, 0.15);
    brass(out, t + 0.2, 64 + tp, 0.55, 0.07);
    pluck(out, t + 0.2, 60 + tp, 0.15, 0.8);
    bellM(out, t + 0.22, 84 + tp, 0.1, 1.5);
    wet(out, 0.35);
  };
  SFX.questUpdate = (out, t, o, p) => {
    const tp = Math.log2(p) * 12;
    bellM(out, t, 88 + tp, 0.14, 1);
    bellM(out, t + 0.12, 93 + tp, 0.14, 1.2);
    pluck(out, t, 76 + tp, 0.1, 0.5);
    pluck(out, t + 0.12, 81 + tp, 0.1, 0.6);
    wet(out, 0.3);
  };
  SFX.questComplete = (out, t, o, p) => {
    const tp = Math.log2(p) * 12;
    for (let i = 0; i < 3; i++) brass(out, t + i * 0.11, 67 + tp, 0.07, 0.13);
    const C = [60, 64, 67, 72];
    for (let i = 0; i < C.length; i++) brass(out, t + 0.33, C[i] + tp, 0.75, 0.08);
    kick(out, t + 0.33, 0.35);
    crash(out, t + 0.33, 0.08);
    for (let i = 0; i < 4; i++) bellM(out, t + 0.36 + i * 0.07, [84, 88, 91, 96][i] + tp, 0.1, 1.3);
    wet(out, 0.4);
  };
  SFX.uiOpen = (out, t, o, p) => {
    tone(out, t, { f: 600 * p, f1: 900 * p, sd: 0.08, a: 0.003, d: 0.1, v: 0.16 });
    nburst(out, t, { type: 'bandpass', f: 3000, q: 1, a: 0.01, d: 0.06, v: 0.05 });
  };
  SFX.uiClose = (out, t, o, p) => {
    tone(out, t, { f: 900 * p, f1: 600 * p, sd: 0.08, a: 0.003, d: 0.1, v: 0.16 });
    nburst(out, t, { type: 'bandpass', f: 2400, q: 1, a: 0.01, d: 0.06, v: 0.05 });
  };
  SFX.uiClick = (out, t, o, p) => {
    tone(out, t, { type: 'triangle', f: 1500 * p, a: 0.001, d: 0.03, v: 0.13 });
    nburst(out, t, { type: 'highpass', f: 4000, q: 0, a: 0.0005, d: 0.01, v: 0.08 });
  };
  SFX.uiHover = (out, t, o, p) => { tone(out, t, { f: 2200 * p, a: 0.002, d: 0.025, v: 0.035 }); };
  SFX.equip = (out, t, o, p) => {
    let tt = t;
    for (let i = 0; i < 4; i++) {
      const f = rand(1800, 3200) * p, v = rand(0.05, 0.1);
      tone(out, tt, { f: f, a: 0.0008, d: 0.12, v: v });
      tone(out, tt, { f: f * 1.47, a: 0.0008, d: 0.08, v: v * 0.7 });
      tone(out, tt, { f: f * 2.13, a: 0.0008, d: 0.05, v: v * 0.5 });
      tt += rand(0.05, 0.09);
    }
    nburst(out, t, { type: 'bandpass', f: 2500, q: 0.7, a: 0.03, d: 0.2, v: 0.12 });
    tone(out, t, { f: 180 * p, f1: 120 * p, sd: 0.06, a: 0.002, d: 0.08, v: 0.18 });
  };
  SFX.potion = (out, t, o, p) => {
    for (let i = 0; i < 4; i++) {
      const tt = t + i * 0.12, f = 220 * p * rand(0.9, 1.1);
      tone(out, tt, { type: 'triangle', f: f, f1: f * 2.3, sd: 0.06, a: 0.008, d: 0.08, v: 0.32 });
      nburst(out, tt, { buf: nP, type: 'lowpass', f: 600, q: 0, a: 0.004, d: 0.06, v: 0.15 });
    }
    bellM(out, t + 0.5, 84 + Math.log2(p) * 12, 0.06, 0.8);
    wet(out, 0.15);
  };
  SFX.eat = (out, t, o, p) => {
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.17, g = gain(0, out), bp = filter('bandpass', rand(1800, 3500) * p, 1.2, g);
      const end = spikes(g.gain, tt, irand(5, 8), 0.08, 0.15, 0.4, 0.006, 0.02);
      noise(nW, bp, tt, end + 0.02);
      tone(out, tt, { f: 140 * p, f1: 90 * p, sd: 0.05, a: 0.002, d: 0.06, v: 0.15 });
    }
  };
  function creak(dest, t, d, f, v) {
    vBegin();
    const g = gain(0, dest); envAR(g.gain, t, 0.05, v, d - 0.15, 0.1);
    const b1 = filter('bandpass', 1000, 5, g), b2 = filter('bandpass', 2100, 6, g);
    const mixN = gain(1, null); mixN.connect(b1); mixN.connect(b2);
    const s = osc('sawtooth', f, mixN, t, t + d + 0.03);
    let tt = t;
    while (tt < t + d) { s.frequency.setValueAtTime(f * rand(0.7, 1.35), tt); tt += rand(0.015, 0.035); }
    sweep(b1.frequency, t, 800, 1400, d);
    vEnd();
  }
  SFX.chestOpen = (out, t, o, p) => {
    creak(out, t, 0.45, 95 * p, 0.6);
    tone(out, t + 0.42, { f: 140 * p, f1: 70 * p, sd: 0.08, a: 0.002, d: 0.12, v: 0.3 });
    nburst(out, t + 0.42, { type: 'lowpass', f: 800, q: 0, a: 0.001, d: 0.08, v: 0.25 });
    const N = [79, 83, 86, 91, 95];
    for (let i = 0; i < N.length; i++) bellM(out, t + 0.48 + i * 0.05, N[i] + Math.log2(p) * 12, 0.14, 1);
    nburst(out, t + 0.48, { type: 'highpass', f: 7000, q: 0, a: 0.05, d: 0.5, v: 0.05 });
    wet(out, 0.3);
  };
  SFX.door = (out, t, o, p) => {
    creak(out, t, 0.3, 70 * p, 0.45);
    tone(out, t + 0.32, { f: 100 * p, f1: 60 * p, sd: 0.1, a: 0.002, d: 0.2, v: 0.5 });
    nburst(out, t + 0.32, { type: 'lowpass', f: 600, q: 0, a: 0.001, d: 0.12, v: 0.35 });
    nburst(out, t + 0.32, { type: 'bandpass', f: 280 * p, q: 6, a: 0.001, d: 0.15, v: 0.9 });
    wet(out, 0.15);
  };
  SFX.step = (out, t, o, p) => {
    const r = p * rand(0.9, 1.1), s = o.surface || 'grass';
    if (s === 'stone') {
      nburst(out, t, { type: 'highpass', f: 1800 * r, q: 0, a: 0.0005, d: 0.025, v: 0.08 });
      tone(out, t, { type: 'triangle', f: 700 * r, a: 0.001, d: 0.03, v: 0.035 });
    } else if (s === 'wood') {
      tone(out, t, { f: 210 * r, f1: 170 * r, sd: 0.05, a: 0.001, d: 0.07, v: 0.085 });
      nburst(out, t, { type: 'bandpass', f: 900 * r, q: 3, a: 0.0005, d: 0.05, v: 0.08 });
    } else if (s === 'dirt') {
      nburst(out, t, { buf: nP, type: 'lowpass', f: 700 * r, q: 0, a: 0.002, d: 0.06, v: 0.12 });
      tone(out, t, { f: 100 * r, a: 0.002, d: 0.05, v: 0.06 });
    } else {
      nburst(out, t, { type: 'bandpass', f: 3200 * r, q: 0.8, a: 0.004, d: 0.06, v: 0.08 });
      nburst(out, t + 0.025, { type: 'highpass', f: 4000, q: 0, a: 0.003, d: 0.04, v: 0.04 });
    }
  };
  SFX.blip = (out, t, o, p) => {
    const f = 330 * p * pick([1, 1.122, 0.891, 1.26]);
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);
    osc('square', f, filter('lowpass', 2400 * Math.sqrt(p), 1, g), t, t + 0.06);
  };
  SFX.arrow = (out, t, o, p) => {
    const r = p * rand(0.96, 1.04);
    const g = gain(0, out); envPerc(g.gain, t, 0.002, 0.35, 0.25);
    const lp = filter('lowpass', 2500, 2, g); sweep(lp.frequency, t, 2500, 300, 0.2);
    const s = osc('sawtooth', 165 * r, lp, t, t + 0.28); sweep(s.frequency, t, 165 * r, 140 * r, 0.2);
    tone(out, t, { type: 'triangle', f: 300 * r, f1: 280 * r, a: 0.001, d: 0.15, v: 0.12 });
    nburst(out, t + 0.03, { type: 'bandpass', f: 3200 * r, f1: 1900 * r, sd: 0.32, q: 9, a: 0.04, d: 0.3, v: 0.9 });
    tone(out, t + 0.03, { f: 2600 * r, f1: 1800 * r, sd: 0.3, a: 0.05, d: 0.28, v: 0.03 });
  };
  SFX.fireball = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05), d = 0.65;
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.65, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    const bp = filter('bandpass', 300, 0.9, g);
    bp.frequency.setValueAtTime(300 * r, t); bp.frequency.exponentialRampToValueAtTime(1400 * r, t + 0.2);
    bp.frequency.exponentialRampToValueAtTime(500 * r, t + d);
    noise(nP, bp, t, t + d + 0.02);
    nburst(out, t, { buf: nB, type: 'lowpass', f: 400, q: 0, a: 0.05, d: 0.6, v: 0.6 });
    const cg = gain(0, out); envPerc(cg.gain, t, 0.05, 0.8, 0.55);
    noise(getCrackle(), filter('highpass', 1500, 0, cg), t, t + 0.62, 1.3);
    tone(out, t, { f: 90 * r, f1: 60 * r, sd: 0.5, a: 0.05, d: 0.5, v: 0.25 });
    wet(out, 0.2);
  };
  SFX.explosion = (out, t, o, p) => {
    const r = p * rand(0.94, 1.06);
    const sh = shaper(4, gain(0.8, out));
    tone(sh, t, { f: 90 * r, f1: 26 * r, sd: 0.6, a: 0.003, d: 1.0, v: 1 });
    nburst(sh, t, { buf: nB, type: 'lowpass', f: 2400, f1: 150, sd: 0.9, q: 0, a: 0.003, d: 1.3, v: 1 });
    nburst(out, t, { type: 'highpass', f: 1000, q: 0, a: 0.001, d: 0.15, v: 0.5 });
    nburst(out, t, { type: 'lowpass', f: 5000, f1: 600, sd: 0.4, q: 0, a: 0.001, d: 0.45, v: 0.45 });
    const cg = gain(0, out); envPerc(cg.gain, t + 0.1, 0.05, 0.6, 1.4);
    noise(getCrackle(), filter('bandpass', 2500, 0.7, cg), t + 0.1, t + 1.6, 1);
    wet(out, 0.35);
  };
  SFX['break'] = (out, t, o, p) => {
    const r = p * rand(0.92, 1.08);
    nburst(out, t, { type: 'bandpass', f: 1300 * r, q: 1.5, a: 0.0005, d: 0.07, v: 0.55 });
    nburst(out, t, { type: 'bandpass', f: 380 * r, q: 7, a: 0.001, d: 0.16, v: 1 });
    nburst(out, t + 0.01, { type: 'bandpass', f: 640 * r, q: 7, a: 0.001, d: 0.12, v: 0.7 });
    tone(out, t, { f: 150 * r, f1: 70 * r, sd: 0.08, a: 0.001, d: 0.12, v: 0.4 });
    const g = gain(0, out), bp = filter('bandpass', 3000 * r, 1.2, g);
    const end = spikes(g.gain, t + 0.02, irand(6, 10), 0.3, 0.12, 0.35, 0.008, 0.03);
    noise(nW, bp, t + 0.02, end + 0.02);
  };
  SFX.mine = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05), f = 2100 * r;
    nburst(out, t, { type: 'highpass', f: 2500, q: 0, a: 0.0005, d: 0.02, v: 0.5 });
    const P = [[1, 0.3, 0.4], [2.71, 0.18, 0.22], [4.16, 0.1, 0.12], [1.5, 0.08, 0.2]];
    for (let i = 0; i < P.length; i++) tone(out, t, { f: f * P[i][0], a: 0.0008, d: P[i][2], v: P[i][1] });
    nburst(out, t, { buf: nP, type: 'lowpass', f: 900, q: 0, a: 0.001, d: 0.07, v: 0.4 });
    const g = gain(0, out), bp = filter('bandpass', 4000, 1.5, g);
    const end = spikes(g.gain, t + 0.03, 4, 0.2, 0.05, 0.15, 0.006, 0.02);
    noise(nW, bp, t + 0.03, end + 0.02);
    wet(out, 0.15);
  };
  SFX.splash = (out, t, o, p) => {
    const r = p * rand(0.93, 1.07);
    tone(out, t, { f: 320 * r, f1: 110 * r, sd: 0.07, a: 0.002, d: 0.1, v: 0.35 });
    nburst(out, t, { type: 'lowpass', f: 6000 * r, f1: 900 * r, sd: 0.45, q: 0, a: 0.006, d: 0.5, v: 0.5 });
    nburst(out, t, { type: 'bandpass', f: 1500 * r, q: 0.8, a: 0.01, d: 0.25, v: 0.3 });
    for (let i = 0; i < 6; i++) {
      const f = rand(500, 1000) * r;
      tone(out, t + rand(0.05, 0.45), { f: f, f1: f * rand(1.6, 2.4), sd: 0.04, a: 0.002, d: 0.05, v: rand(0.06, 0.12) });
    }
  };
  SFX.denied = (out, t, o, p) => {
    const g = gain(0, out), lp = filter('lowpass', 900, 1, g);
    for (let k = 0; k < 2; k++) {
      const tt = t + k * 0.13;
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.16, tt + 0.01);
      g.gain.setValueAtTime(0.16, tt + 0.08); g.gain.linearRampToValueAtTime(0, tt + 0.1);
    }
    osc('square', 155 * p, lp, t, t + 0.25);
    osc('sawtooth', 147 * p, lp, t, t + 0.25);
  };
  SFX.heal = (out, t, o, p) => {
    const N = [72, 76, 79, 84, 88];
    for (let i = 0; i < N.length; i++) {
      const tt = t + i * 0.07, f = mtof(N[i]) * p;
      tone(out, tt, { f: f, a: 0.01, d: 0.6, v: 0.09 });
      tone(out, tt, { type: 'triangle', f: f * 2, a: 0.005, d: 0.2, v: 0.02 });
    }
    nburst(out, t, { type: 'highpass', f: 6000, q: 0, a: 0.2, d: 0.6, v: 0.05 });
    const g = gain(0, out); const end = envAR(g.gain, t, 0.25, 0.05, 0.2, 0.4);
    const C = [72, 76, 79];
    for (let i = 0; i < C.length; i++) osc('sine', mtof(C[i]) * p, g, t, end + 0.02);
    wet(out, 0.45);
  };
  SFX.block = (out, t, o, p) => {
    const r = p * rand(0.96, 1.04), f = 380 * r;
    const P = [[1, 0.3, 0.45], [1.93, 0.2, 0.3], [2.87, 0.14, 0.2], [4.02, 0.08, 0.12]];
    for (let i = 0; i < P.length; i++) tone(out, t, { f: f * P[i][0], a: 0.0008, d: P[i][2], v: P[i][1] });
    nburst(out, t, { type: 'bandpass', f: 2500, q: 0.8, a: 0.0005, d: 0.05, v: 0.5 });
    tone(out, t, { f: 180 * r, f1: 80 * r, sd: 0.06, a: 0.001, d: 0.12, v: 0.5 });
    wet(out, 0.15);
  };
  SFX.bossRoar = (out, t, o, p) => {
    const r = p * rand(0.95, 1.05), d = 1.7;
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.25);
    g.gain.linearRampToValueAtTime(0.55, t + 1.0); g.gain.linearRampToValueAtTime(0, t + d);
    const trem = gain(0.75, g);
    osc('sine', 23, gain(0.25, trem.gain), t, t + d + 0.02);
    // saws -> drive -> waveshaper -> lowpass -> (dry + vowel-ish formant) -> roughness tremolo -> env
    const lp = filter('lowpass', 1400, 2, trem);
    const form = filter('bandpass', 450, 3, gain(0.8, trem));
    lp.connect(form);
    const sh = shaper(6, lp);
    const pre = gain(1.4, sh);
    const s1 = osc('sawtooth', 72 * r, pre, t, t + d + 0.02);
    const s3 = osc('sawtooth', 72 * r * 1.02, pre, t, t + d + 0.02);
    const s2 = osc('square', 36 * r, gain(0.6, pre), t, t + d + 0.02);
    const F = [[s1, 1], [s3, 1.02], [s2, 0.5]];
    for (let i = 0; i < F.length; i++) {
      const fp = F[i][0].frequency, m = F[i][1] * r;
      fp.setValueAtTime(62 * m, t); fp.linearRampToValueAtTime(80 * m, t + 0.3);
      fp.linearRampToValueAtTime(70 * m, t + 1.0); fp.exponentialRampToValueAtTime(45 * m, t + d);
    }
    const jit = gain(6 * r, null); jit.connect(s1.frequency); jit.connect(s3.frequency);
    osc('sine', 7.3, jit, t, t + d + 0.02);
    const bg = gain(0, g); envAR(bg.gain, t, 0.2, 0.5, d - 0.7, 0.5);
    noise(nB, filter('bandpass', 350, 0.8, bg), t, t + d + 0.02);
    const rg = gain(0, g); envAR(rg.gain, t, 0.2, 0.25, d - 0.7, 0.5);
    noise(nW, filter('bandpass', 1200, 1, rg), t, t + d + 0.02);
    wet(out, 0.45);
  };
  SFX.teleport = (out, t, o, p) => {
    const d = 0.75;
    const g = gain(0, out); envAR(g.gain, t, 0.05, 0.22, 0.35, 0.35);
    const s = osc('sine', 250 * p, g, t, t + d + 0.05), s2 = osc('triangle', 375 * p, gain(0.4, g), t, t + d + 0.05);
    s.frequency.setValueAtTime(250 * p, t); s.frequency.exponentialRampToValueAtTime(1800 * p, t + 0.35); s.frequency.exponentialRampToValueAtTime(600 * p, t + d);
    s2.frequency.setValueAtTime(375 * p, t); s2.frequency.exponentialRampToValueAtTime(2700 * p, t + 0.35); s2.frequency.exponentialRampToValueAtTime(900 * p, t + d);
    const fm = gain(120 * p, null); fm.connect(s.frequency); fm.connect(s2.frequency);
    osc('sine', 32, fm, t, t + d + 0.05);
    const g2 = gain(0, out); envAR(g2.gain, t, 0.1, 0.35, 0.3, 0.3);
    const bp = filter('bandpass', 400, 2, g2);
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(4000, t + 0.4); bp.frequency.exponentialRampToValueAtTime(1000, t + d);
    noise(nP, bp, t, t + d + 0.05);
    const N = [88, 91, 95];
    for (let i = 0; i < N.length; i++) bellM(out, t + 0.3 + i * 0.05, N[i] + Math.log2(p) * 12, 0.1, 0.8);
    wet(out, 0.5);
  };
  SFX.bell = (out, t, o, p) => {
    const f = 330 * p;
    const P = [[0.5, 0.25, 4.0], [1, 0.3, 3.0], [1.19, 0.2, 2.4], [1.5, 0.12, 1.8], [2, 0.22, 2.4], [2.51, 0.08, 1.3], [2.66, 0.06, 1.1], [3.01, 0.07, 1.0], [4.07, 0.04, 0.7]];
    for (let i = 0; i < P.length; i++) tone(out, t, { f: f * P[i][0], a: 0.002, d: P[i][2], v: P[i][1] });
    nburst(out, t, { type: 'bandpass', f: 2500, q: 1, a: 0.0005, d: 0.04, v: 0.2 });
    wet(out, 0.5);
  };
  // crowd roar: a swelling wall of voices with a few whoops on top
  SFX.cheer = (out, t, o, p) => {
    const d = 2.2 * (o.long ? 1.5 : 1);
    const g = gain(0, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.35); g.gain.linearRampToValueAtTime(0.32, t + d * 0.6); g.gain.linearRampToValueAtTime(0, t + d);
    const bp = filter('bandpass', 900 * p, 0.9, g);
    noise(nP, bp, t, t + d + 0.05);
    const bp2 = filter('bandpass', 2200 * p, 2, gain(0.5, g));
    noise(nW, bp2, t, t + d + 0.05);
    for (let i = 0; i < 7; i++) {
      const tt = t + rand(0.05, d * 0.6), f = rand(380, 900) * p;
      tone(out, tt, { type: 'triangle', f, f1: f * rand(1.4, 2.1), sd: rand(0.15, 0.35), a: 0.03, d: rand(0.2, 0.45), v: rand(0.025, 0.06) });
    }
    wet(out, 0.35);
  };
  // brassy fanfare: three rising notes and a held top note
  SFX.fanfare = (out, t, o, p) => {
    const notes = o.sad ? [392, 370, 349, 262] : [262, 330, 392, 523];
    notes.forEach((f, i) => {
      const tt = t + i * (o.sad ? 0.32 : 0.16), dd = i === 3 ? (o.sad ? 1.1 : 0.9) : 0.14;
      const g = gain(0, out);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.16, tt + 0.03); g.gain.linearRampToValueAtTime(0.11, tt + dd * 0.7); g.gain.linearRampToValueAtTime(0, tt + dd);
      const lp = filter('lowpass', 1800 * p, 1.5, g);
      osc('sawtooth', f * p, lp, tt, tt + dd + 0.02); osc('sawtooth', f * p * 1.005, lp, tt, tt + dd + 0.02);
    });
    wet(out, 0.4);
  };
  SFX.gong = (out, t, o, p) => {
    const f = 98 * p;
    const P = [[1, 0.35, 3.5], [1.48, 0.18, 2.6], [2.03, 0.14, 2.0], [2.74, 0.08, 1.4], [3.9, 0.05, 1.0]];
    for (let i = 0; i < P.length; i++) tone(out, t, { f: f * P[i][0], f1: f * P[i][0] * 0.985, sd: P[i][2], a: 0.004, d: P[i][2], v: P[i][1] });
    nburst(out, t, { buf: nB, type: 'lowpass', f: 300, q: 0, a: 0.002, d: 0.3, v: 0.4 });
    wet(out, 0.6);
  };
  SFX.shatter = (out, t, o, p) => {
    nburst(out, t, { type: 'highpass', f: 3000, q: 0, a: 0.0005, d: 0.25, v: 0.4 });
    nburst(out, t, { type: 'bandpass', f: 1800, q: 1, a: 0.0005, d: 0.05, v: 0.45 });
    for (let i = 0; i < 14; i++) {
      const tt = t + Math.pow(Math.random(), 2) * 0.45;
      tone(out, tt, { type: chance(0.5) ? 'sine' : 'triangle', f: rand(2500, 7500) * p, a: 0.0005, d: rand(0.05, 0.25), v: rand(0.03, 0.09) });
    }
    wet(out, 0.35);
  };

  function rateOk(name) {
    const n = nowMs();
    let arr = recent[name];
    if (!arr) arr = recent[name] = [];
    while (arr.length && n - arr[0] > RATE_WINDOW) arr.shift();
    if (arr.length >= RATE_MAX) return false;
    arr.push(n);
    return true;
  }

  // ------------------------------------------------------------------ public API
  function init() {
    if (failed) return;
    try {
      if (!ctx) {
        if (!AC) { failed = true; return; }
        ctx = new AC();
        build();
        ready = true;
        hidden = !!(DOC && DOC.hidden);
        applyVolumes(true);
        applyPause(true);
        timer = setInterval(tick, TICK_MS);
        if (DOC) DOC.addEventListener('visibilitychange', onVis, false);
        if (W && W.addEventListener) {
          const evs = ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown'];
          for (let i = 0; i < evs.length; i++) W.addEventListener(evs[i], onGesture, { capture: true, passive: true });
        }
        if (wantMusic) switchTrack(wantMusic);
        if (wantCombat) { wantCombat = false; setCombat(true); }
        applyAmb();
      }
      if (!hidden) resumeCtx();
      unlock();
    } catch (e) {
      ready = false; failed = true;
      if (timer) { clearInterval(timer); timer = null; }
      try { if (ctx && ctx.close) ctx.close(); } catch (e2) { /* ignore */ }
      ctx = null;
    }
  }
  function setVolumes(o) {
    try {
      if (!o || typeof o !== 'object') return;
      ['master', 'music', 'sfx'].forEach((k) => { if (typeof o[k] === 'number' && isFinite(o[k])) vol[k] = clamp(o[k], 0, 1); });
      if (ready) applyVolumes(false);
    } catch (e) { /* ignore */ }
  }
  function getVolumes() { return { master: vol.master, music: vol.music, sfx: vol.sfx }; }
  function setMusic(id) {
    try {
      if (id === undefined || id === '') id = null;
      if (id !== null && !Object.prototype.hasOwnProperty.call(TRACKS, id)) return;
      if (ready) {
        if ((current ? current.id : null) === id) { wantMusic = id; return; }
        wantMusic = id;
        switchTrack(id);
      } else wantMusic = id;
    } catch (e) { vReset(); }
  }
  function setCombat(on) {
    try {
      on = !!on; wantCombat = on;
      if (!ready || combat.on === on) return;
      combat.on = on;
      rampTo(combatBus.gain, combat.ramp, on ? COMBAT_LVL : 0, on ? 0.5 : 2);
      if (on) { combat.enter = true; combat.until = 0; } else combat.until = ctx.currentTime + 2.2;
    } catch (e) { /* ignore */ }
  }
  function setAmbience(o) {
    try {
      const src = (o && typeof o === 'object') ? o : {};
      const next = {};
      for (let i = 0; i < AMB_KEYS.length; i++) next[AMB_KEYS[i]] = clamp(num(src[AMB_KEYS[i]], 0), 0, 1);
      wantAmb = next;
      if (ready) applyAmb();
    } catch (e) { vReset(); }
  }
  function play(name, opts) {
    if (!ready || hidden) return;
    if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SFX, name)) return;
    try {
      const o = (opts && typeof opts === 'object') ? opts : {};
      const v = clamp(num(o.vol, 1), 0, 1.5);
      if (v <= 0 || vol.master <= 0 || vol.sfx <= 0) return;
      if (!rateOk(name)) return;
      const now = ctx.currentTime;
      if (voiceEnds.length) voiceEnds = voiceEnds.filter((e) => e > now);
      if (voiceEnds.length >= MAX_VOICES) return;
      const p = clamp(num(o.pitch, 1), 0.25, 4);
      const bus = UI_SET[name] ? uiBus : sfxBus;
      vBegin();
      const dest = (o.pan != null && canPan) ? panner(num(o.pan, 0), bus) : bus;
      const out = gain(v * (LVL[name] || 1), dest);
      SFX[name](out, now + 0.006, o, p);
      const end = vEnd();
      voiceEnds.push(end || now + 1);
    } catch (e) { vReset(); }
  }
  function setPaused(b) {
    try {
      paused = !!b;
      if (ready) applyPause(false);
    } catch (e) { /* ignore */ }
  }

  return {
    init: init,
    setVolumes: setVolumes,
    getVolumes: getVolumes,
    setMusic: setMusic,
    setCombat: setCombat,
    setAmbience: setAmbience,
    play: play,
    setPaused: setPaused
  };
})();
