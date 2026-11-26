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
