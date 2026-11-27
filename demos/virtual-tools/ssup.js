// SSUP (Sample, Simulate, Update Policy) — a browser re-implementation from the PNAS SI §2.
// NOT the authors' code (theirs is not public). Uses the authors' engine (PG) and noise module (NoisyPG).
// Every step yields an event so a page can animate it; `line` points at the Algorithm 1 line being executed.
(function (root) {
  'use strict';
  const W = 600;

  // ---------- small maths ----------
  function makeRng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function normal(rng) { let u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function truncNorm(rng, mu, sd, lo, hi) { for (let i = 0; i < 100; i++) { const x = mu + sd * normal(rng); if (x >= lo && x <= hi) return x; }
    return Math.min(hi, Math.max(lo, mu)); }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- geometry ----------
  function bboxOf(o) {
    let pts = [];
    if (o.type === 'Ball') { const [x, y] = o.position, r = o.radius; pts = [[x - r, y - r], [x + r, y + r]]; }
    else if (o.vertices) pts = o.vertices;
    else if (o.points) pts = o.points;
    else if (o.polys) pts = [].concat(...o.polys);
    else if (o.p1) pts = [o.p1, o.p2];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { l: Math.min(...xs), r: Math.max(...xs), b: Math.min(...ys), t: Math.max(...ys),
      cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2 };
  }
  function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy || 1;
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1);
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  function inPoly(p, vs) { let c = false; for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const [xi, yi] = vs[i], [xj, yj] = vs[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
  function polyDist(p, vs) { if (inPoly(p, vs)) return 0; let d = Infinity;
    for (let i = 0; i < vs.length; i++) d = Math.min(d, segDist(p, vs[i], vs[(i + 1) % vs.length])); return d; }
  // distance from a goal object's centre to the goal region (pyGameWorld.helpers.distanceToObject analogue)
  function goalDist(goalObj, p) {
    if (goalObj.type === 'Container') { const ps = goalObj.points; const pts = ps.concat([ps[0]]);
      return inPoly(p, ps) ? 0 : segDist(p, ps[0], ps[ps.length - 1]); }
    if (goalObj.vertices) return polyDist(p, goalObj.vertices);
    if (goalObj.polys) return Math.min(...goalObj.polys.map(v => polyDist(p, v)));
    const b = bboxOf(goalObj); return Math.hypot(p[0] - b.cx, p[1] - b.cy);
  }

  // ---------- the game interface ----------
  function Game(level, PG, NoisyPG) {
    const objs = level.world.objects, gc = level.world.gcond;
    this.level = level; this.PG = PG; this.NoisyPG = NoisyPG;
    this.goalObjs = gc.objlist ? gc.objlist.slice() : [gc.obj];
    this.goal = objs[gc.goal];
    this.dynamic = Object.keys(objs).filter(k => objs[k].density > 0 && objs[k].type !== 'Goal');
    this.tools = Object.keys(level.tools).sort();
    this.w0 = PG.loadFromDict(JSON.parse(JSON.stringify(level.world)));
    this.baseline = null;
  }
  Game.prototype.valid = function (tool, pos) {
    if (pos[0] < 0 || pos[0] > W || pos[1] < 0 || pos[1] > W) return false;
    for (const v of this.level.tools[tool]) if (this.w0.checkCollision(pos, v)) return false;
    return true;
  };
  // Simulate an action (tool may be null = no action). noise: {phi, e} or null. Returns {minD, success, traj}
  Game.prototype.simulate = function (tool, pos, noise, rng, opts) {
    opts = opts || {};
    const wd = JSON.parse(JSON.stringify(this.level.world));
    if (tool) wd.objects.PLACED = { type: 'Compound', color: 'blue', density: 1,
      polys: this.level.tools[tool].map(p => p.map(q => [q[0] + pos[0], q[1] + pos[1]])) };
    const w = this.PG.loadFromDict(wd);
    if (noise) { const save = Math.random; if (rng) Math.random = rng;
      try { this.NoisyPG.noisifyWorld(w, 0, 0, noise.phi, noise.e, 0, 0, 0, 0); } finally { Math.random = save; } }
    const dt = 0.1, T = opts.T || 20; let t = 0, minD = Infinity, success = false; const traj = [];
    const rec = () => { const fr = []; for (const k of this.goalObjs) { const p = w.getObject(k).getPos();
      fr.push([p[0], p[1]]); minD = Math.min(minD, goalDist(this.goal, p)); } traj.push(fr); };
    rec();
    if (tool) { // keep the random calls of noisy collisions on our rng too
      const save = Math.random; if (rng && noise) Math.random = rng;
      try { while (t < T - 1e-9) { w.step(dt); t += dt; rec(); if (w.checkEnd()) { success = true; minD = 0; break; } } }
      finally { Math.random = save; }
    } else { while (t < T - 1e-9) { w.step(dt); t += dt; rec(); if (w.checkEnd()) { success = true; minD = 0; break; } } }
    return { minD, success, traj, t };
  };
  Game.prototype.noActionDist = function () {
    if (this.baseline === null) this.baseline = Math.max(this.simulate(null, null, null).minD, 1);
    return this.baseline;
  };
  // SI eq. 3: r = 1 - min_t d(action) / min_t d(no action)
  Game.prototype.reward = function (minD) { return 1 - minD / this.noActionDist(); };

  // ---------- defaults (read off the dashed lines of SI Fig. S1; n_sims, n_iters, max 10 actions are in the text) ----------
  const DEFAULTS = { alpha: 0.1, eps: 0.3, nInit: 3, nIters: 5, nSims: 4, sigE: 0.1, sigPhi: 0.1, sigX: 20, sigY: 200,
    T: 0.5, maxActions: 10, gain: 5, usePrior: true, useSim: true, useUpdate: true, seed: 1 };

  // ---------- policy: mixture over tools, one 2D Gaussian per tool ----------
  function Policy(tools) {
    this.tools = tools; this.w = tools.map(() => 0);
    this.g = tools.map(() => ({ mx: W / 2, my: W / 2, sx: 50, sy: 50 }));  // SI: centred, 50 px
  }
  Policy.prototype.probs = function () { const m = Math.max(...this.w); const e = this.w.map(x => Math.exp(x - m));
    const s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
  Policy.prototype.sample = function (rng) { const p = this.probs(); let u = rng(), k = 0;
    while (k < p.length - 1 && u > p[k]) { u -= p[k]; k++; }
    const g = this.g[k]; return { tool: this.tools[k], pos: [g.mx + g.sx * normal(rng), g.my + g.sy * normal(rng)] }; };
  // SI eq. 2: θ ← θ + α r ∇θ log πθ(a). Position gradients are pre-multiplied by σ² (natural-gradient form) so that
  // α is unit-free; this scaling is our choice — the SI does not specify the parameterisation.
  Policy.prototype.update = function (a, r, alpha, gain) {
    const s = clamp(alpha * (gain || 1) * r, -1, 1);   // effective step, capped so one sample never overshoots
    const k = this.tools.indexOf(a.tool), p = this.probs();
    for (let j = 0; j < this.w.length; j++) this.w[j] = clamp(this.w[j] + s * 3 * ((j === k ? 1 : 0) - p[j]), -6, 6);
    const g = this.g[k], zx = (a.pos[0] - g.mx) / g.sx, zy = (a.pos[1] - g.my) / g.sy;
    g.mx += s * (a.pos[0] - g.mx); g.my += s * (a.pos[1] - g.my);
    g.sx = clamp(g.sx * Math.exp(clamp(s * (zx * zx - 1) / 2, -0.5, 0.5)), 8, 250);
    g.sy = clamp(g.sy * Math.exp(clamp(s * (zy * zy - 1) / 2, -0.5, 0.5)), 8, 250);
  };
  Policy.prototype.snapshot = function () { return { w: this.w.slice(), p: this.probs(), g: this.g.map(o => Object.assign({}, o)) }; };

  // ---------- the object-oriented prior (SI §2A) ----------
  // y is drawn from N(object_y, σy) and then *truncated to the legal positions* at that x: if it lands where the tool
  // cannot go, it snaps to the nearest legal y (so many samples rest on a surface — this matches the authors' runs).
  function legalYs(game, tool, x) {
    const key = tool + '|' + Math.round(x / 3); game._ly = game._ly || {};
    if (game._ly[key]) return game._ly[key];
    const ys = []; for (let y = 2; y < W; y += 3) if (game.valid(tool, [x, y])) ys.push(y);
    return (game._ly[key] = ys);
  }
  function samplePrior(game, rng, o) {
    const objs = game.level.world.objects;
    if (o.priorSamples && o.priorSamples.length) { // diagnostic: borrow an empirical prior (flat [toolIdx,x,y,...])
      const P = o.priorSamples, n = P.length / 3;
      for (let tries = 0; tries < 200; tries++) { const i = Math.floor(rng() * n) * 3, tool = game.tools[P[i]];
        const pos = [P[i + 1] + 8 * normal(rng), P[i + 2] + 8 * normal(rng)]; if (game.valid(tool, pos)) return { tool, pos, obj: null }; }
    }
    for (let tries = 0; tries < 200; tries++) {
      const tool = game.tools[Math.floor(rng() * game.tools.length)];
      let x, y, obj = null;
      if (!o.usePrior) { x = rng() * W; y = rng() * W; if (game.valid(tool, [x, y])) return { tool, pos: [x, y], obj }; continue; }
      obj = game.dynamic[Math.floor(rng() * game.dynamic.length)];
      const bb = bboxOf(objs[obj]);
      const v = bb.l - o.sigX + rng() * (bb.r - bb.l + 2 * o.sigX);
      if (v < bb.l) x = bb.l - Math.abs(normal(rng)) * o.sigX;
      else if (v > bb.r) x = bb.r + Math.abs(normal(rng)) * o.sigX;
      else x = v;
      if (x < 0 || x > W) continue;
      const ys = legalYs(game, tool, x); if (!ys.length) continue;
      const y0 = bb.cy + o.sigY * normal(rng);
      let best = ys[0]; for (const c of ys) if (Math.abs(c - y0) < Math.abs(best - y0)) best = c;
      y = best;
      if (game.valid(tool, [x, y])) return { tool, pos: [x, y], obj, y0 };
    }
    return null;
  }
  function samplePolicy(game, pol, rng) {
    for (let tries = 0; tries < 200; tries++) { const a = pol.sample(rng); if (game.valid(a.tool, a.pos)) return a; }
    return null;
  }

  // ---------- SSUP main loop (SI Algorithm 1) as a generator ----------
  function* run(level, PG, NoisyPG, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const rng = makeRng(o.seed), game = new Game(level, PG, NoisyPG), pol = new Policy(game.tools);
    const noise = { phi: o.sigPhi, e: o.sigE };
    const imagine = (a) => { const sims = []; for (let i = 0; i < o.nSims; i++) sims.push(game.simulate(a.tool, a.pos, noise, rng));
      const rs = sims.map(s => game.reward(s.minD)); return { sims, rhat: rs.reduce((x, y) => x + y, 0) / rs.length, rs }; };
    const tried = []; let nActions = 0, nSimsTotal = 0;
    const ev = (e) => Object.assign(e, { policy: pol.snapshot(), nActions, nSimsTotal });
    game.noActionDist();
    yield ev({ type: 'start', line: 0, baseline: game.baseline, dynamic: game.dynamic });

    // 1) Sample n_init points per tool from the prior, simulate, initialise the policy
    if (o.useSim) {
      for (const tool of game.tools) for (let i = 0; i < o.nInit; i++) {
        let a = null; for (let k = 0; k < 50 && !a; k++) { const c = samplePrior(game, rng, o); if (c && c.tool === tool) a = c; }
        if (!a) continue;
        yield ev({ type: 'sample', line: 1, from: o.usePrior ? 'prior' : 'uniform', a, init: true });
        const im = imagine(a); nSimsTotal += o.nSims;
        yield ev({ type: 'simulate', line: 2, a, sims: im.sims, rs: im.rs, rhat: im.rhat, init: true });
        if (o.useUpdate) pol.update(a, im.rhat, o.alpha, o.gain);
        yield ev({ type: 'update', line: 3, a, r: im.rhat, from: 'sim', init: true, skipped: !o.useUpdate });
      }
    }
    // 2) while not successful
    let imagined = [], iter = 0;
    while (nActions < o.maxActions) {
      let act = null, why = '';
      if (!o.useSim) {
        // No Simulation: every proposal is tried in the world directly
        const fromPrior = !o.useUpdate || rng() < o.eps;
        const a = fromPrior ? samplePrior(game, rng, o) : (samplePolicy(game, pol, rng) || samplePrior(game, rng, o));
        if (!a) break;
        yield ev({ type: 'sample', line: 5, from: fromPrior ? (o.usePrior ? 'prior' : 'uniform') : 'policy', a });
        act = a; why = 'nosim';
      } else {
        const fromPrior = !o.useUpdate || rng() < o.eps;
        let a = fromPrior ? samplePrior(game, rng, o) : samplePolicy(game, pol, rng);
        if (!a) a = samplePrior(game, rng, o);
        if (!a) break;
        yield ev({ type: 'sample', line: 5, from: fromPrior ? (o.usePrior ? 'prior' : 'uniform') : 'policy', a, iter });
        const im = imagine(a); nSimsTotal += o.nSims; iter++;
        a.rhat = im.rhat; imagined.push(a);
        yield ev({ type: 'simulate', line: 6, a, sims: im.sims, rs: im.rs, rhat: im.rhat, iter, T: o.T });
        if (im.rhat > o.T) { act = a; why = 'threshold'; }
        else if (iter >= o.nIters) {
          const pool = imagined.filter(c => !tried.some(t => t.tool === c.tool && Math.hypot(t.pos[0] - c.pos[0], t.pos[1] - c.pos[1]) < 1));
          pool.sort((x, y) => y.rhat - x.rhat); act = pool[0] || a; why = 'best';
        } else {
          if (o.useUpdate) pol.update(a, im.rhat, o.alpha, o.gain);
          yield ev({ type: 'update', line: 13, a, r: im.rhat, from: 'sim', skipped: !o.useUpdate });
          continue;
        }
      }
      // 3) act in the world (the real, noiseless engine)
      yield ev({ type: 'act', line: 8, a: act, why, iter });
      const real = game.simulate(act.tool, act.pos, null, null); nActions++; tried.push(act);
      const r = real.success ? 1 : game.reward(real.minD);
      yield ev({ type: 'outcome', line: 9, a: act, real, r, success: real.success, nActions });
      if (real.success) { yield ev({ type: 'done', line: 10, success: true, nActions }); return { success: true, nActions }; }
      if (o.useUpdate) {
        pol.update(act, r, o.alpha, o.gain);
        // SI C.1 counterfactual update: imagine the other two tools at the same spot
        const cfs = [];
        if (o.useSim) for (const tool of game.tools) if (tool !== act.tool && game.valid(tool, act.pos)) {
          const im = imagine({ tool, pos: act.pos }); nSimsTotal += o.nSims;
          pol.update({ tool, pos: act.pos }, im.rhat, o.alpha, o.gain); cfs.push({ tool, rhat: im.rhat, sims: im.sims });
        }
        yield ev({ type: 'update', line: 11, a: act, r, from: 'world', cfs });
      } else yield ev({ type: 'update', line: 11, a: act, r, from: 'world', skipped: true });
      imagined = []; iter = o.useSim && o.useUpdate ? 2 : 0;  // SI C.1: counterfactuals count as the first two sims
    }
    yield ev({ type: 'done', line: 10, success: false, nActions });
    return { success: false, nActions };
  }

  function runToEnd(level, PG, NoisyPG, opts) {
    const g = run(level, PG, NoisyPG, opts); let r, last;
    while (!(r = g.next()).done) last = r.value;
    return r.value || { success: last && last.success, nActions: last ? last.nActions : 0 };
  }

  root.SSUP = { run, runToEnd, DEFAULTS, Game, Policy, samplePrior, bboxOf, goalDist, makeRng };
})(typeof window !== 'undefined' ? window : globalThis);
