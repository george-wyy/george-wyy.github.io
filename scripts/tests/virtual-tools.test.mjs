// 虚拟工具游戏：打包后的原版引擎能复现公开数据里的人类成功放置；练习关不放工具解不开、按设计解法能解开。
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const ctx = { console, navigator: { userAgent: 'node' } };
ctx.window = ctx; ctx.window.navigator = ctx.navigator;
vm.createContext(ctx);
for (const f of ['engine.js', 'data.js']) vm.runInContext(readFileSync(new URL(`../../demos/virtual-tools/${f}`, import.meta.url), 'utf8'), ctx);
const { PG, TG_DATA: D } = ctx;
const clone = o => JSON.parse(JSON.stringify(o));
function run(lvl, tool, pos) {
  const wd = clone(lvl.world);
  if (tool) {
    const base = PG.loadFromDict(clone(lvl.world));
    if (lvl.tools[tool].some(v => base.checkCollision(pos, v))) return null;
    wd.objects.PLACED = { type: 'Compound', color: 'blue', density: 1, polys: lvl.tools[tool].map(p => p.map(q => [q[0] + pos[0], q[1] + pos[1]])) };
  }
  const w = PG.loadFromDict(wd);
  for (let t = 0; t < 20; t += 0.1) { w.step(0.1); if (w.checkEnd()) return true; }
  return false;
}
let n = 0, agree = 0;
for (const [name, lvl] of Object.entries(D.levels)) {
  const wins = (D.human[name] || []).filter(r => r[5]).slice(0, 3);
  for (const r of wins) { n++; if (run(lvl, r[2], [r[3], r[4]])) agree++; }
}
assert.ok(n > 50, 'enough human successes sampled');
assert.ok(agree / n > 0.95, `engine reproduces human successes (${agree}/${n})`);
for (const p of ['Practice_1', 'Practice_2']) assert.equal(run(D.practice[p], null), false, `${p} unsolved without a tool`);
assert.equal(run(D.practice.Practice_1, 'obj2', [215, 450]), true, 'Practice_1 intended solution');
assert.equal(run(D.practice.Practice_2, 'obj2', [327, 300]), true, 'Practice_2 intended solution');
assert.doesNotThrow(() => PG.loadFromDict(clone(D.practice.Playground.world)));
const html = readFileSync(new URL('../../demos/virtual-tools.html', import.meta.url), 'utf8');
for (const n of ['Basic', 'Bridge', 'Catapult', 'Chaining', 'Gap', 'SeeSaw', 'Unbox', 'Unsupport']) assert.ok(D.levels[n] && html.includes(`'${n}'`), n);
for (const p of ['Falling', 'Launch', 'Prevention', 'Shafts', 'Table']) for (const s of ['_A', '_B']) assert.ok(D.levels[p + s], p + s);
console.log(`virtual-tools: ok (${agree}/${n} human successes reproduced)`);
// Launch 的数据标签已按论文图 2 对调：有斜坡的 Launch_A 上，人类"Launch_A"成功放置应能复现
const la = D.human.Launch_A.filter(r => r[5]);
assert.ok(la.filter(r => run(D.levels.Launch_A, r[2], [r[3], r[4]])).length / la.length > 0.95, 'Launch A/B data paired with the right level');
// ④⑤：模型汇总数据复现论文表 S2/S3 的平均尝试次数与正确率；SSUP 复现在 Falling_A 上能解出
for (const f of ['models.js', 'ssup.js']) vm.runInContext(readFileSync(new URL(`../../demos/virtual-tools/${f}`, import.meta.url), 'utf8'), ctx);
const M = ctx.TG_MODELS;
const S2 = { orig: { ssup: [4.24, 0.77], noprior: [5.55, 0.61], nosim: [5.23, 0.59], noupd: [5.38, 0.69], param: [5.7, 0.65], dqn: [7.52, 0.34], guess: [8.88, 0.32] },
             cv: { ssup: [4.61, 0.72], noprior: [5.95, 0.56], nosim: [5.75, 0.55], noupd: [5.88, 0.65], param: [5.63, 0.68], dqn: [7.79, 0.33], guess: [9.72, 0.21] } };
for (const [set, tab] of Object.entries(S2)) { const S = M.sets[set];
  for (const [k, [att, acc]] of Object.entries(tab)) { const L = S.levels.filter(n => S.models[k][n]);
    assert.equal(L.length, S.levels.length, `${set}/${k} covers all levels`);
    const a = L.reduce((s, n) => s + S.models[k][n].att, 0) / L.length, c = L.reduce((s, n) => s + S.models[k][n].acc, 0) / L.length;
    assert.ok(Math.abs(a - att) < 0.006 && Math.abs(c - acc) < 0.006, `${set}/${k}: ${a.toFixed(2)}/${c.toFixed(2)} vs ${att}/${acc}`); } }
const r = ctx.SSUP.runToEnd(D.levels.Falling_A, PG, ctx.NoisyPG, { seed: 3 });
assert.equal(r.success, true, 'SSUP re-implementation solves Falling_A');
console.log('virtual-tools models: ok (Table S2/S3 attempts & accuracy reproduced; SSUP solves Falling_A in', r.nActions, ')');
