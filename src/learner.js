// Learns where each level starts from a few answers. shows: [{ x: typical sales, n: dates a season, days: how long a date runs }], best level = 0.
// What a show sells in a day says more about its level than the whole of it, and the whole still says a little: on a real division this
// mix was right more often than either alone.
const PER_DAY = 0.75;
export function learner(S, L, N = 2500) {
  let r = 7; const rnd = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const big = S.map((s) => Math.log(Math.max(1, s.x))), X = S.map((s, i) => big[i] - PER_DAY * Math.log(s.days || 1)), D = X.slice().sort((a, b) => b - a), n = S.length;
  const at = (u) => { const p = Math.min(n - 1, Math.max(0, u * (n - 1))), i = Math.floor(p); return D[i] + (D[Math.min(n - 1, i + 1)] - D[i]) * (p - i); };
  // many possible ways this person might draw the lines: small top, wider middle, everything else below
  const W = Array.from({ length: N }, () => {
    const c = []; let lo = 0;
    for (let k = 0; k < L - 1; k++) { const top = 0.05 + (0.3 * (k + 0.35)) / (L - 1); lo += 0.012 + rnd() * (top * 1.5); c.push(at(Math.min(0.75, lo))); }
    return { c, s: 0.12 + rnd() * 0.35 };
  });
  // P[show][way][level]: the chance that way of drawing the lines puts the show there
  const P = X.map((x) => W.map(({ c, s }) => {
    const up = c.map((m) => 1 / (1 + Math.exp((-1.7 * (x - m)) / s))), o = []; let was = 0;
    for (let k = 0; k < L; k++) { const v = k === L - 1 ? 1 : Math.max(was, up[k]); o.push(v - was); was = v; }
    return o;
  }));
  const weigh = (A) => { // logs, so many answers never round to zero
    const l = W.map((_, j) => { let v = 0; for (const i in A) v += Math.log(P[i][j][A[i]] + 0.03); return v; });
    const m = Math.max(...l), w = l.map((v) => Math.exp(v - m)), t = w.reduce((p, v) => p + v, 0);
    return w.map((v) => v / t);
  };
  const odds = (w) => P.map((p) => { const o = Array(L).fill(0); p.forEach((q, j) => { for (let k = 0; k < L; k++) o[k] += q[k] * w[j]; }); return o; });
  const H = (o) => -o.reduce((t, v) => t + (v > 1e-9 ? v * Math.log(v) : 0), 0), HP = P.map((p) => p.map(H));
  return {
    guess(A) { return odds(weigh(A)).map((o, i) => (A[i] != null ? { l: A[i], you: true, sure: 1, o } : { l: o.indexOf(Math.max(...o)), you: false, sure: Math.max(...o), o })); },
    next(A, skip = {}) {
      const k = Object.keys(A).length, free = S.map((_, i) => i).filter((i) => A[i] == null && !skip[i]);
      if (!free.length) return -1;
      const max = (f) => free.reduce((b, i) => (f(i) > f(b) ? i : b));
      if (k === 0) return max((i) => big[i]);
      if (k === 1) { const i = max((j) => S[j].n * 100 + big[j]); if (S[i].n > 1) return i; }
      const w = weigh(A), o = odds(w);
      return max((i) => H(o[i]) - HP[i].reduce((t, h, j) => t + h * w[j], 0)); // the answer that would teach the most
    },
  };
}
