// 聽電腦正在放的聲音有沒有拍子：只算節奏，不錄音、不存、不送出去。每 20 毫秒餵一小段（16000Hz，320 點）
(function (root) {
  const FPS = 50, N = 512, LO = 15, HI = 60;             // 200 到 50 拍
  class Beat {
    constructor() { this.env = new Float32Array(N); this.n = 0; this.p = [0, 0, 0]; this.l1 = this.l2 = this.h1 = 0; this.lv = 0; this.bpm = 0; this.conf = 0; this.good = 0; this.bad = 0; this.on = false; this.last = 0; this.period = 0; this.steady = 0; this.cand = 0; this.count = 0; }
    push(f) { // one 20 ms piece
      let a = 0, b = 0, c = 0, l1 = this.l1, l2 = this.l2, h = this.h1; for (const x of f) { l1 += (x - l1) * .07; l2 += (l1 - l2) * .07; h += (x - h) * .55; const hi = x - h, mid = h - l1; a += l2 * l2; b += mid * mid; c += hi * hi; } this.l1 = l1; this.l2 = l2; this.h1 = h;
      const k = f.length, L = [a, b, c].map(v => Math.log(1 + 3000 * Math.sqrt(v / k))); let e = 0; const W = [1.5, 1, .8]; for (let i = 0; i < 3; i++) { e += W[i] * Math.max(0, L[i] - this.p[i]); this.p[i] = L[i]; }
      this.lv += (Math.sqrt((a + b + c) / k) - this.lv) * .02; const now = Math.sqrt((a + b + c) / k); this.hush = now < .0008 ? (this.hush || 0) + 1 : 0; if (this.hush === 75) this.quiet(); this.env[this.n % N] = e; this.n++; if (this.n % 25 === 0 && this.n >= 300) this.think(); return e; }
    think() {
      const m = Math.min(this.n, N), E = new Float32Array(m); for (let i = 0; i < m; i++) E[i] = this.env[(this.n - m + i) % N];
      const S = new Float32Array(m); let s = 0; for (let i = 0; i < m; i++) { let q = 0, k = 0; for (let j = Math.max(0, i - 15); j <= Math.min(m - 1, i + 15); j++) { q += E[j]; k++; } S[i] = Math.max(0, E[i] - q / k); }
      const G = new Float32Array(m); for (let i = 0; i < m; i++) G[i] = .25 * (S[i - 1] || 0) + .5 * S[i] + .25 * (S[i + 1] || 0); let mean = 0; for (const x of G) mean += x; mean /= m; for (let i = 0; i < m; i++) G[i] -= mean;
      const ac = l => { let q = 0; for (let i = l; i < m; i++) q += G[i] * G[i - l]; return q / (m - l); }, z = ac(0); if (this.lv < .0008 || z < 1e-6) return this.judge(0, 0);
      const A = []; for (let l = 0; l <= Math.min(HI * 4 + 2, m - 60); l++) A[l] = ac(l) / z; const at = x => { const i = Math.floor(x), t = x - i; return (A[i] ?? 0) * (1 - t) + (A[i + 1] ?? 0) * t; };
      let best = 0, top = -1; for (let l = LO; l <= HI; l += .25) { const v = (at(l) + at(l * 2) + .5 * at(l * 3) + .7 * at(l * 4)) / 3.2, w = Math.exp(-.5 * (Math.log2(3000 / l / 115) / .9) ** 2); if (v * w > top) { top = v * w; best = l; } }
      const sure = l => (at(l) + at(l * 2) + .7 * at(l * 4)) / 2.7; let conf = sure(best);
      if (this.on && this.period) { let p = this.period, c = -1; for (let l = this.period * .96; l <= this.period * 1.04; l += .1) { const v = sure(l); if (v > c) { c = v; p = l; } } if (c > .1 && c > conf * .55) { best = p; conf = c; } }   // already dancing: stay with this song's count unless another one is clearly better
      let ph = 0, pt = -1e9; for (let o = 0; o < best; o += .5) { let q = 0; for (let x = m - 1 - o, k = 0; x > 0; x -= best, k++) { const i = Math.floor(x), t = x - i; q += (G[i] * (1 - t) + (G[i + 1] || 0) * t) * Math.pow(.97, k); } if (q > pt) { pt = q; ph = o; } }
      this.judge(best, conf, this.n - 1 - ph); }
    judge(l, conf, beat) {
      this.conf = conf; const same = l && this.cand && [1, 2, .5].some(k => Math.abs(l * k / this.cand - 1) < .05); this.steady = same ? this.steady + 1 : 0; if (!same || Math.abs(l / this.cand - 1) < .05) this.cand = l;
      const ok = this.on ? conf > .1 && (this.steady >= 1 || Math.abs(l / this.period - 1) < .05) : conf > .2 && this.steady >= 2; this.good = ok ? Math.min(20, this.good + (conf > .42 ? 2 : 1)) : Math.max(0, this.good - (conf < .08 ? 2 : 1)); 
      if (ok) { if (!this.period || Math.abs(l / this.period - 1) > .06) { if (!this.on || ++this.bad > 5) { if (this.period) this.count += Math.max(1, Math.round((beat - this.last) / this.period)); this.period = l; this.last = beat; this.bad = 0; } } else { this.bad = 0; this.period += (l - this.period) * .3; } // keep the count, nudge it onto the newest beat
        if (!this.bad) { const k = Math.round((beat - this.last) / this.period); this.last = beat - (beat - this.last - k * this.period) * .5; this.count += k; } }
      if (!this.on && this.good >= 7) this.on = true; else if (this.on && this.good <= 2) { this.on = false; this.period = 0; this.cand = 0; this.steady = 0; } this.bpm = this.period ? 60 * FPS / this.period : 0; }
    quiet() { this.on = false; this.bpm = 0; this.env.fill(0); this.good = this.steady = 0; this.period = this.cand = 0; }
    // how far into the beat: a count that goes up by one each beat
    phase(extra = 0) { return this.period ? this.count + (this.n - this.last + extra * FPS) / this.period : 0; }
  }
  root.Beat = Beat; if (typeof module !== 'undefined') module.exports = Beat;
})(typeof window !== 'undefined' ? window : globalThis);
