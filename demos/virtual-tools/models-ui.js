// Tabs ④ (SSUP step-through) and ⑤ (model comparison & metrics) of the Virtual Tools demo.
(() => {
'use strict';
const VT = window.VT, D = VT.D, W = 600, TOOL_COL = VT.TOOL_COL;
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? '–' : Number(x).toFixed(d);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NICE = { Falling_A: 'Falling (A)', Falling_B: 'Falling (B)', Launch_A: 'Launch (A)', Launch_B: 'Launch (B)',
  Prevention_A: 'Prevention (A)', Prevention_B: 'Prevention (B)', Shafts_A: 'Shafts (A)', Shafts_B: 'Shafts (B)',
  Table_A: 'Table (A)', Table_B: 'Table (B)', Towers_A: 'Towers (A)', Towers_B: 'Towers (B)',
  Basic_v2: 'Basic (v2)', Falling_v2: 'Falling (v2)', Launch_v2: 'Launch (v2)', Table_v2: 'Table (v2)' };
const nice = n => NICE[n] || n;

// ---------- model metadata (series colours validated for the #111 surface; fixed per entity) ----------
const HUMAN_COL = '#efefef';
const META = {
  ssup: { label: 'SSUP 完整', col: '#338ced', prior: 1, sim: 1, upd: 1, learn: '一关之内更新动作策略', train: '无',
    paper: { orig: [4.24, 0.77, 0.111], cv: [4.61, 0.72, 0.0936] },
    desc: '先验 + 带噪声的模拟器 + 策略梯度更新，三件套都在。参数手动选定，没有对人类数据做拟合。' },
  noprior: { label: 'No Prior', col: '#e76624', prior: 0, sim: 1, upd: 1, learn: '同 SSUP', train: '无',
    paper: { orig: [5.55, 0.61, 0.202], cv: [5.95, 0.56, 0.201] },
    desc: '把"在会动的物体附近采样"换成整屏均匀采样，其余不变。它会花大量模拟去想根本碰不到任何东西的位置，在 Bridge 这类"想对地方就几乎一定成功"的关卡上掉得最厉害（SI 表 S4）。' },
  nosim: { label: 'No Simulation', col: '#00a888', prior: 1, sim: 0, upd: 1, learn: '只从真实尝试里更新', train: '无',
    paper: { orig: [5.23, 0.59, 0.218], cv: [5.75, 0.55, 0.17] },
    desc: '拿掉脑内模拟：每个想到的动作直接去真放，只能从真实结果里学。会去试很多"一眼就不可能"的动作。' },
  noupd: { label: 'No Updating', col: '#d28e05', prior: 1, sim: 1, upd: 0, learn: '不学', train: '无',
    paper: { orig: [5.38, 0.69, 0.189], cv: [5.88, 0.65, 0.12] },
    desc: '先验采样 + 模拟筛选，但不更新策略：每次都从先验重新采，不会往"差一点就成"的方向收拢。在 Catapult 这种需要沿梯度微调的关卡上最差（SI 表 S4）。' },
  param: { label: 'Parameter Tuning', col: '#e24d8b', prior: 1, sim: 1, upd: 0, learn: '学世界：物体的密度、摩擦、弹性', train: '无（每关在线推断）',
    paper: { orig: [5.7, 0.65, 0.194], cv: [5.63, 0.68, 0.1] },
    desc: '另一种"学习"：动作永远从先验采，但每次失败后，用观察到的轨迹去推断物理参数 ψ（密度、摩擦、弹性），让模拟器更准。它和 No Updating 只差这一点，两者表现差不多，说明在这个游戏里"人在学物理参数"的假设并不必要。',
    extra: '<p class="mono small">P(O | ψ) = Π<sub>obj</sub> Π<sub>t</sub> N(o<sup>t</sup><sub>obj</sub> ; μ<sup>t</sup><sub>obj</sub>, σ<sup>t</sup><sub>obj</sub>)　（SI 式 4）</p><p class="small">观察失败那次 20 秒轨迹上的 50 个时间点；对每组候选 ψ 模拟 20 次，得到每个物体每个时刻位置的高斯 (μ, σ)，相乘就是似然。先验：密度以 1、摩擦和弹性以 0.5 为中心，方差 0.025。用 Metropolis-Hastings（20 次迭代、5 条链、5 个 burn-in）做推断，在概率编程语言 Gen 里实现。</p>' },
  dqn: { label: 'DQN + Updating', col: '#0aac23', prior: 'DQN', sim: 0, upd: 1, learn: '一关之内更新（同 SSUP）', train: '5 个模板 × 900 关，15 万次',
    paper: { orig: [7.52, 0.34, 0.397], cv: [7.79, 0.33, 0.344] },
    desc: '用无模型深度强化学习替换"先验 + 模拟器"：先离线训练一个 DQN，测试时把它的输出当作提议分布，再用和 SSUP 一样的方式在线更新。它等价于"换了先验的 No Simulation"，表现接近瞎猜，说明从经验里学出来的通用策略很难跨关泛化。',
    extra: `<div class="flow"><span>屏幕图 90×90</span><b>→</b><span>4 层卷积 32/64/32/16</span><b>⊕</b><span>3 张工具图 30×30 → 4 层卷积 12/24/12/3</span><b>→</b><span>MLP 100 → 3 个工具的 Q 值</span><span>MLP 100 → 20×20 = 400 个位置的 Q 值</span></div>
      <p class="small">训练数据：从 Basic、Catapult、Shafts、Table、Towers 五个模板随机生成，每个模板 1000 关（900 训练 / 100 验证），只保留随机放置成功率在 3%–80% 之间的关卡。工具也随机生成（尺寸、90° 旋转）。ε-greedy 探索（线性衰减）、batch 32、学习率 2.5×10⁻⁴、RMSProp，训练到 15 万个样本时曲线已平稳。只在单个模板上训练时能学会，混在一起训练就只学到"发射"一种策略，学不会 Table 需要的"从下面托住"（SI 图 S3）。PPO 试过，连单模板都训不到高于随机。</p>` },
  guess: { label: 'Guessing', col: '#9887ef', prior: '随机', sim: 0, upd: 0, learn: '不学', train: '无',
    paper: { orig: [8.88, 0.32, 0.402], cv: [9.72, 0.21, 0.422] },
    desc: '基线：随机选工具、在全屏随机找一个能放的位置，每次独立。公开数据只给了每关每个工具的随机成功率 p，曲线可以直接算：放到第 k 次已解出的比例 = 1 − (1 − p)<sup>k</sup>。' },
};
const ORDER = ['ssup', 'noprior', 'nosim', 'noupd', 'param', 'dqn', 'guess'];

// ---------- lazy data ----------
let MP = null;
function ensureModels() {
  if (window.TG_MODELS) return Promise.resolve(window.TG_MODELS);
  if (MP) return MP;
  MP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'virtual-tools/models.js';
    s.onload = () => res(window.TG_MODELS); s.onerror = rej; document.head.appendChild(s); });
  return MP;
}

// ---------- tiny SVG chart kit ----------
function tipOf(el) { let t = el.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; el.appendChild(t); } return t; }
function showTip(el, html, ev) { const t = tipOf(el), r = el.getBoundingClientRect(); t.innerHTML = html; t.style.display = 'block';
  let x = ev.clientX - r.left + 12, y = ev.clientY - r.top + 12; if (x + t.offsetWidth > r.width) x = ev.clientX - r.left - t.offsetWidth - 12;
  t.style.left = x + 'px'; t.style.top = y + 'px'; }
function hideTip(el) { const t = el.querySelector('.tip'); if (t) t.style.display = 'none'; }
const AX = '#ffffff55', GRID = '#ffffff14', TXT = '#a8a8a8';
function axes(o) { // o: {w,h,m:{l,r,t,b}, x:[a,b], y:[a,b], xt:[], yt:[], xl, yl, xf, yf}
  const X = v => o.m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (o.w - o.m.l - o.m.r);
  const Y = v => o.h - o.m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (o.h - o.m.t - o.m.b);
  let s = '';
  for (const v of o.yt || []) s += `<line x1="${o.m.l}" x2="${o.w - o.m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRID}"/><text x="${o.m.l - 6}" y="${Y(v) + 4}" fill="${TXT}" font-size="11" text-anchor="end">${o.yf ? o.yf(v) : v}</text>`;
  for (const v of o.xt || []) s += `<text x="${X(v)}" y="${o.h - o.m.b + 15}" fill="${TXT}" font-size="11" text-anchor="middle">${o.xf ? o.xf(v) : v}</text>`;
  s += `<line x1="${o.m.l}" x2="${o.w - o.m.r}" y1="${o.h - o.m.b}" y2="${o.h - o.m.b}" stroke="${AX}"/>`;
  if (o.xl) s += `<text x="${(o.m.l + o.w - o.m.r) / 2}" y="${o.h - 4}" fill="${TXT}" font-size="11.5" text-anchor="middle">${o.xl}</text>`;
  if (o.yl) s += `<text x="12" y="${(o.m.t + o.h - o.m.b) / 2}" fill="${TXT}" font-size="11.5" text-anchor="middle" transform="rotate(-90 12 ${(o.m.t + o.h - o.m.b) / 2})">${o.yl}</text>`;
  return { X, Y, s };
}
const svgWrap = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" role="img">${inner}</svg>`;

// cumulative-curve chart: series [{key,label,col,cum,width,dash}], shade {a,b} keys
function cumChart(el, series, shade, opts) {
  const w = 640, h = 300, a = axes({ w, h, m: { l: 44, r: 110, t: 12, b: 34 }, x: [0, 10], y: [0, 1],
    xt: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], yt: [0, .25, .5, .75, 1], yf: v => Math.round(v * 100) + '%',
    xl: '放置次数 k', yl: '已解出的比例' });
  let s = a.s;
  const pts = c => [[0, 0]].concat(c.map((v, i) => [i + 1, v]));
  if (shade) { const A = pts(shade.a), B = pts(shade.b).reverse();
    s += `<path d="M${A.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}L${B.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}Z" fill="${shade.col}" opacity=".18"/>`; }
  const ends = [];
  for (const sr of series) {
    const P = pts(sr.cum);
    s += `<path d="M${P.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}" fill="none" stroke="${sr.col}" stroke-width="${sr.width || 2}" ${sr.dash ? `stroke-dasharray="${sr.dash}"` : ''} stroke-linejoin="round"/>`;
    for (const p of P.slice(1)) s += `<circle cx="${a.X(p[0])}" cy="${a.Y(p[1])}" r="2.5" fill="${sr.col}" stroke="#111" stroke-width="1.5"/>`;
    ends.push({ y: a.Y(sr.cum[9]), label: sr.label, col: sr.col });
  }
  if (series.length <= 4) { // direct labels, de-collided
    ends.sort((p, q) => p.y - q.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    for (const e of ends) s += `<text x="${a.X(10) + 8}" y="${e.y + 4}" fill="#efefef" font-size="11.5"><tspan fill="${e.col}">●</tspan> ${esc(e.label)}</text>`;
  }
  s += `<line id="${el.id}-x" x1="0" x2="0" y1="${12}" y2="${h - 34}" stroke="#ffffff66" style="display:none"/>`;
  s += `<rect x="${a.X(0.5)}" y="12" width="${a.X(10.5) - a.X(0.5)}" height="${h - 46}" fill="transparent" class="hit"/>`;
  el.innerHTML = svgWrap(w, h, s);
  const svg = el.querySelector('svg'), hit = el.querySelector('.hit'), xl = el.querySelector('#' + el.id + '-x');
  hit.onmousemove = ev => { const r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) / r.width * w;
    const k = Math.max(1, Math.min(10, Math.round((vx - 44) / (w - 154) * 10)));
    xl.setAttribute('x1', a.X(k)); xl.setAttribute('x2', a.X(k)); xl.style.display = '';
    showTip(el, `<b>第 ${k} 次之内解出</b><br>` + series.map(sr => `<span style="color:${sr.col}">●</span> ${esc(sr.label)}：${Math.round(sr.cum[k - 1] * 100)}%`).join('<br>') + (opts && opts.tipExtra ? opts.tipExtra(k) : ''), ev); };
  hit.onmouseleave = () => { xl.style.display = 'none'; hideTip(el); };
}

// ======================================================================
// ④ SSUP step-through
// ======================================================================
const PLAYABLE = Object.keys(D.levels).filter(n => D.levels[n].world.gcond);
const ALGO = [
  ['k', '<b>// 关卡开始：读入场景的物体列表</b>'],
  ['k', '<b>Sample</b> 从先验采样 a ~ π(s)  <span class="dim">每个工具 n_init 个</span>'],
  ['k', '<b>Simulate</b> 脑内模拟得 r̂ ~ model(s, a)'],
  ['k', '用这些 (a, r̂) 初始化策略 π′(s)'],
  ['', '<b>while</b> 没成功 <b>do</b>'],
  ['k', '  <b>Sample</b> 动作 a  <span class="dim">ε 概率来自先验，否则来自 π′</span>'],
  ['k', '  <b>Simulate</b> 估计 r̂ ~ model(s, a)'],
  ['', '  <b>if</b> r̂ &gt; 阈值 T <span class="dim">(或已想满 n_iters 个→取最好的)</span> <b>then</b>'],
  ['k', '    在真实世界里试 a'],
  ['k', '    观察结果 r'],
  ['k', '    成功就结束'],
  ['k', '    <b>Update</b> 用 r, s, a 更新策略 <span class="dim">(+反事实)</span>'],
  ['', '  <b>else</b>'],
  ['k', '    <b>Update</b> 用 r̂, s, a 更新策略'],
  ['', '  <b>end if</b>'],
  ['', '<b>end while</b>'],
];
const PARAMS = [ // key, symbol, meaning, min, max, step, source
  ['eps', 'ε', '从先验重新采样的概率（探索）', 0, 1, .05, '图 S1 读图 ≈0.3'],
  ['T', 'T', '去真放的奖励阈值', -1, 1, .05, '图 S1 读图 ≈0.5'],
  ['nSims', 'n_sims', '每个想法模拟几次', 1, 10, 1, '正文：4'],
  ['nInit', 'n_init', '初始化时每个工具先采几个', 1, 10, 1, '图 S1 读图 ≈3'],
  ['nIters', 'n_iters', '最多想几个就必须动手', 1, 10, 1, '正文：5'],
  ['alpha', 'α', '策略梯度学习率', 0, .3, .01, '图 S1 读图 ≈0.1'],
  ['sigPhi', 'σφ', '碰撞方向噪声（弧度）', 0, .8, .05, '图 S1 读图 ≈0.1'],
  ['sigE', 'σe', '碰撞弹性噪声', 0, .8, .05, '图 S1 读图 ≈0.1'],
  ['sigX', 'σx', '先验 x 方向的边缘衰减（px）', 0, 200, 5, '图 S1 读图 ≈20'],
  ['sigY', 'σy', '先验 y 方向的标准差（px）', 0, 600, 10, '图 S1 读图 ≈200'],
];
const SP = { level: 'Bridge', seed: 1, opts: Object.assign({}, SSUP.DEFAULTS), gen: null, ev: null, imagined: [], tried: [],
  anim: null, auto: null, busy: false, priorDots: null, started: false, batch: null };

function compName(o) {
  const k = (o.usePrior ? 1 : 0) + (o.useSim ? 2 : 0) + (o.useUpdate ? 4 : 0);
  return { 7: 'SSUP 完整', 6: 'No Prior', 5: 'No Simulation', 3: 'No Updating' }[k] || '（论文里没有这个组合）';
}
function initSsupTab() {
  if (SP.started) return; SP.started = true;
  $('sp-level').innerHTML = ['Original', 'Validation'].map(g => `<optgroup label="${g === 'Original' ? '主实验' : '验证实验'}">` +
    PLAYABLE.filter(n => D.levels[n].group === g).map(n => `<option value="${n}" ${n === SP.level ? 'selected' : ''}>${nice(n)}</option>`).join('') + '</optgroup>').join('');
  $('sp-level').onchange = () => { SP.level = $('sp-level').value; spReset(); };
  $('sp-algo').innerHTML = ALGO.map(([c, t], i) => `<li class="${c}" data-l="${i}">${t}</li>`).join('');
  $('sp-comp').innerHTML = [['usePrior', '先验'], ['useSim', '模拟'], ['useUpdate', '更新']].map(([k, l]) =>
    `<span class="chk ${SP.opts[k] ? 'on' : ''}" data-k="${k}">${SP.opts[k] ? '☑' : '☐'} ${l}</span>`).join('') + ` <span class="small">= <b id="sp-cname"></b></span>`;
  $('sp-comp').onclick = e => { const c = e.target.closest('.chk'); if (!c) return; SP.opts[c.dataset.k] = !SP.opts[c.dataset.k];
    c.classList.toggle('on', SP.opts[c.dataset.k]); c.innerHTML = (SP.opts[c.dataset.k] ? '☑ ' : '☐ ') + c.textContent.slice(2); spReset(); };
  $('sp-params').innerHTML = '<div class="prm">' + PARAMS.map(([k, sym, m, a, b, st]) =>
    `<label title="${m}">${sym}</label><input type="range" min="${a}" max="${b}" step="${st}" value="${SP.opts[k]}" data-k="${k}"><span class="mono" id="spv-${k}">${SP.opts[k]}</span>`).join('') +
    '</div><div class="row"><button class="btn sm" id="sp-pdef">恢复默认</button></div>';
  $('sp-params').oninput = e => { const k = e.target.dataset.k; if (!k) return; SP.opts[k] = +e.target.value; $('spv-' + k).textContent = e.target.value; };
  $('sp-pdef').onclick = () => { for (const [k] of PARAMS) { SP.opts[k] = SSUP.DEFAULTS[k]; const i = $('sp-params').querySelector(`[data-k="${k}"]`); i.value = SP.opts[k]; $('spv-' + k).textContent = SP.opts[k]; } spReset(); };
  $('sp-ptable').innerHTML = '<table><tr><th>符号</th><th>含义</th><th>本页默认</th><th>出处</th></tr>' +
    PARAMS.map(([k, sym, m, , , , src]) => `<tr><td class="mono">${sym}</td><td>${m}</td><td class="mono">${SSUP.DEFAULTS[k]}</td><td class="dim">${src}</td></tr>`).join('') +
    '<tr><td class="mono">—</td><td>最多真放几次</td><td class="mono">10</td><td class="dim">正文：人类未解出时放置次数的中位数</td></tr></table>';
  $('sp-reset').onclick = spReset;
  $('sp-seed').onclick = () => { SP.seed = 1 + Math.floor(Math.random() * 9999); spReset(); };
  $('sp-step').onclick = () => { stopAuto(); spStep(); };
  $('sp-auto').onclick = () => { if (SP.auto) stopAuto(); else { SP.auto = true; $('sp-auto').textContent = '暂停'; autoTick(); } };
  $('sp-end').onclick = () => { stopAuto(); spToEnd(); };
  $('sp-showprior').onclick = () => { showPriorDots(); document.getElementById('sp-canvas').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('sp-batch').onclick = startBatch; $('sp-bstop').onclick = () => { if (SP.batch) SP.batch.stop = true; };
  spReset();
  ensureModels().then(drawDumbbell);
}
function stopAuto() { SP.auto = null; $('sp-auto').textContent = '自动播放'; }
function autoTick() {
  if (!SP.auto) return;
  if (SP.anim) { setTimeout(autoTick, 100); return; }
  const done = !spStep(); if (done) { stopAuto(); return; }
  setTimeout(autoTick, +$('sp-speed').value);
}
function spReset() {
  stopAuto(); SP.anim = null; SP.priorDots = null;
  SP.opts.seed = SP.seed; $('sp-seedlbl').textContent = '种子 ' + SP.seed;
  $('sp-cname').textContent = compName(SP.opts);
  SP.lvl = D.levels[SP.level];
  SP.base = PG.loadFromDict(clone(SP.lvl.world));
  SP.gen = SSUP.run(SP.lvl, PG, NoisyPG, SP.opts); SP.ev = null; SP.imagined = []; SP.tried = []; SP.done = false;
  $('sp-read').innerHTML = `<p>点「下一步」开始。<b>${esc(SP.lvl.sucText || '')}</b></p><p class="dim small">每一步对应左边伪代码里高亮的那一行。画布上：灰点 = 先验采样，彩色椭圆 = 当前策略，虚线 = 脑内模拟的 ${SP.opts.nSims} 条轨迹，实线 = 真实尝试的轨迹，×1 ×2… = 真放过的位置。</p>`;
  for (const b of ['sp-step', 'sp-auto', 'sp-end']) $(b).disabled = false;
  renderSp(); renderPolicy(SSUP.Policy ? new SSUP.Policy(Object.keys(SP.lvl.tools).sort()).snapshot() : null);
  hiLine(-1);
  $('sp-bchart').innerHTML = ''; $('sp-bprog').textContent = '';
}
function hiLine(l) { for (const li of $('sp-algo').children) li.classList.toggle('on', +li.dataset.l === l); }
function spStep() {
  if (SP.done || SP.busy) return false;
  const r = SP.gen.next(); if (r.done) { SP.done = true; return false; }
  absorb(r.value); renderEvent(r.value);
  if (r.value.type === 'done') { SP.done = true; for (const b of ['sp-step', 'sp-auto', 'sp-end']) $(b).disabled = true; }
  return !SP.done;
}
function absorb(e) {
  SP.ev = e;
  if (e.type === 'simulate') SP.imagined.push({ a: e.a, r: e.rhat, init: e.init });
  if (e.type === 'outcome') { SP.tried.push({ a: e.a, r: e.r, ok: e.success }); }
}
function spToEnd() {
  SP.busy = true; $('sp-read').innerHTML = '<p>计算中…</p>';
  const go = () => { const t0 = performance.now(); let r;
    while (performance.now() - t0 < 40) { r = SP.gen.next(); if (r.done) break; absorb(r.value); if (r.value.type === 'done') { r = { done: true }; break; } }
    if (r && r.done) { SP.busy = false; SP.done = true; renderEvent(SP.ev, true); for (const b of ['sp-step', 'sp-auto', 'sp-end']) $(b).disabled = true; }
    else { renderSp(); renderPolicy(SP.ev && SP.ev.policy); setTimeout(go, 0); } };
  go();
}
const toolIdx = t => SP.lvl.toolNames.indexOf(t);
const tname = t => `<span style="color:${TOOL_COL[toolIdx(t)]}">■</span> ${t}`;
const P2 = p => `(${Math.round(p[0])}, ${Math.round(p[1])})`;
function renderEvent(e, final) {
  hiLine(e.line);
  let h = '';
  const cnt = `<p class="dim small">已在脑子里模拟 <b>${e.nSimsTotal}</b> 次，真放了 <b>${e.nActions}</b> 次。</p>`;
  if (final || e.type === 'done') {
    h = e.success ? `<p class="status win" style="text-align:left">解开了：第 ${e.nActions} 次真放成功。</p>` : `<p class="status fail" style="text-align:left">放满 10 次也没解开（按论文规则记为未解出）。</p>`;
    h += cnt + `<p class="small">换个种子或者关掉某个组件再跑，就能体会"消融"是什么意思；下面「连续跑」会把很多遍的结果画成曲线。</p>`;
  } else if (e.type === 'start') {
    h = `<p><b>读入场景。</b>会动的物体：${e.dynamic.map(esc).join('、')}。目标物体：${SP.lvl.world.gcond.obj || (SP.lvl.world.gcond.objlist || []).join('、')}。</p><p class="small">先算一次"什么都不放"时红球离目标的最近距离 d₀ = <b>${fmt(e.baseline, 0)} px</b>，之后所有奖励都以它为分母。</p>`;
  } else if (e.type === 'sample') {
    const src = { prior: '以物体为中心的先验', uniform: '整屏均匀采样（先验已关）', policy: '当前策略 π′' }[e.from];
    h = `<p><b>${e.init ? '初始化：' : ''}采样一个想法</b>：来自<b>${src}</b> → ${tname(e.a.tool)} 放在 ${P2(e.a.pos)}${e.a.obj ? `（围绕物体 <b>${esc(e.a.obj)}</b>）` : ''}。</p>`;
    if (!e.init && e.from !== 'policy' && SP.opts.useUpdate) h += `<p class="small dim">掷骰子落在 ε = ${SP.opts.eps} 的探索区间里，所以这次不用策略、回到先验"想点新的"。</p>`;
  } else if (e.type === 'simulate') {
    const rows = e.sims.map((s, i) => `<tr><td>第 ${i + 1} 次</td><td>${s.success ? '进了目标' : fmt(s.minD, 0) + ' px'}</td><td class="mono">1 − ${fmt(s.minD, 0)}/${fmt(SP.base0(), 0)} = ${fmt(e.rs[i])}</td></tr>`).join('');
    const verdict = e.init ? '' : e.rhat > SP.opts.T ? `<p class="status win" style="text-align:left">r̂ = ${fmt(e.rhat)} &gt; T = ${SP.opts.T} → 够好了，去真放。</p>`
      : e.iter >= SP.opts.nIters ? `<p class="small">r̂ = ${fmt(e.rhat)} 没过阈值，但已经连想 ${e.iter} 个（n_iters = ${SP.opts.nIters}）→ 不能再想了，放想过的最好那个。</p>`
      : `<p class="small">r̂ = ${fmt(e.rhat)} ≤ T = ${SP.opts.T} → 不值得真放，只用来更新策略，接着想（第 ${e.iter}/${SP.opts.nIters} 个）。</p>`;
    h = `<p><b>脑内模拟 ${e.sims.length} 次</b>（每次碰撞都加噪声，所以轨迹不同）：</p><div class="tw"><table><tr><th></th><th>红球离目标最近</th><th>奖励 r = 1 − d/d₀</th></tr>${rows}<tr><td><b>平均</b></td><td></td><td class="mono"><b>r̂ = ${fmt(e.rhat)}</b></td></tr></table></div>` + verdict;
  } else if (e.type === 'act') {
    h = `<p><b>在真实世界里试</b>：${tname(e.a.tool)} @ ${P2(e.a.pos)}　${e.why === 'threshold' ? '（模拟奖励过了阈值）' : e.why === 'best' ? '（想满了，取模拟奖励最高、还没试过的那个）' : '（没有模拟器，想到就放）'}</p>`;
  } else if (e.type === 'outcome') {
    h = e.success ? `<p class="status win" style="text-align:left">成功！</p>` : `<p><b>真实结果：没成功</b>。红球最近离目标 ${fmt(e.real.minD, 0)} px，r = ${fmt(e.r)}。</p>`;
    startAnim(e.a);
  } else if (e.type === 'update') {
    if (e.skipped) h = `<p><b>更新策略：跳过</b>（「更新」已关 = No Updating，下次仍从先验重新采）。</p>`;
    else {
      h = `<p><b>更新策略</b>（策略梯度，r ${e.from === 'world' ? '来自真实结果' : '来自脑内模拟'} = ${fmt(e.r)}）：${tname(e.a.tool)} 的高斯${e.r >= 0 ? '朝' : '远离'} ${P2(e.a.pos)} 挪了一点，选它的概率${e.r >= 0 ? '升' : '降'}了。</p>`;
      if (e.cfs && e.cfs.length) h += `<p class="small">反事实：同一位置换成 ${e.cfs.map(c => `${tname(c.tool)}（r̂ = ${fmt(c.rhat)}）`).join('、')}，也在脑子里模拟一遍一起更新，这样能分清"是工具选错了还是位置选错了"。</p>`;
    }
  }
  $('sp-read').innerHTML = h + (final || e.type === 'done' ? '' : cnt);
  renderPolicy(e.policy); if (!SP.anim) renderSp();
}
SP.base0 = () => { const g = SP._g && SP._g.level === SP.lvl ? SP._g : (SP._g = new SSUP.Game(SP.lvl, PG, NoisyPG)); return g.noActionDist(); };

function startAnim(a) {
  const wd = clone(SP.lvl.world);
  wd.objects.PLACED = { type: 'Compound', color: 'blue', density: 1, polys: SP.lvl.tools[a.tool].map(p => p.map(q => [q[0] + a.pos[0], q[1] + a.pos[1]])) };
  SP.anim = { w: PG.loadFromDict(wd), t: 0 };
}
function frame() {
  if (VT.tab !== 'ssup') return;
  if (SP.anim) {
    const A = SP.anim; A.w.step(3 / 60); A.t += 3 / 60; A.w.draw($('sp-canvas'));
    overlay($('sp-canvas').getContext('2d'), true);
    if (A.w.checkEnd() || A.t >= 20) { SP.anim = null; setTimeout(renderSp, 250); }
  }
}
function ellipse(ctx, x, y, rx, ry, col, alpha, lw) { ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(x, W - y, Math.max(rx, 1), Math.max(ry, 1), 0, 0, 7); ctx.stroke(); ctx.restore(); }
function drawTool(ctx, tool, pos, col, fill) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.fillStyle = fill || 'transparent';
  for (const p of SP.lvl.tools[tool]) { ctx.beginPath(); p.forEach((q, j) => ctx[j ? 'lineTo' : 'moveTo'](pos[0] + q[0], W - (pos[1] + q[1]))); ctx.closePath(); if (fill) ctx.fill(); ctx.stroke(); } ctx.restore(); }
function traj(ctx, tr, col, dash, lw) { if (!tr) return; const n = tr[0].length; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.setLineDash(dash || []);
  for (let o = 0; o < n; o++) { ctx.beginPath(); tr.forEach((f, i) => ctx[i ? 'lineTo' : 'moveTo'](f[o][0], W - f[o][1])); ctx.stroke(); } ctx.restore(); }
function renderSp() {
  if (!SP.lvl) return; const cv = $('sp-canvas');
  SP.base.draw(cv); overlay(cv.getContext('2d'), false);
}
function overlay(ctx, animating) {
  const e = SP.ev, pol = e && e.policy;
  if (SP.priorDots) { ctx.save(); for (const d of SP.priorDots) { ctx.fillStyle = TOOL_COL[toolIdx(d.tool)]; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(d.pos[0], W - d.pos[1], 3, 0, 7); ctx.fill(); } ctx.restore(); }
  if (pol && SP.opts.useUpdate && SP.opts.useSim !== undefined) pol.g.forEach((g, i) => {
    const col = TOOL_COL[i], a = .35 + .6 * pol.p[i];
    ellipse(ctx, g.mx, g.my, g.sx, g.sy, col, a, 2); ellipse(ctx, g.mx, g.my, 2 * g.sx, 2 * g.sy, col, a * .5, 1.2);
    ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(g.mx, W - g.my, 4, 0, 7); ctx.fill(); ctx.restore(); });
  for (const m of SP.imagined) { ctx.save(); const v = Math.max(0, Math.min(1, m.r));
    ctx.fillStyle = `rgb(${Math.round(150 - 120 * v)},${Math.round(150 + 40 * v)},${Math.round(150 - 90 * v)})`; ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.arc(m.a.pos[0], W - m.a.pos[1], 3.5, 0, 7); ctx.fill(); ctx.restore(); }
  SP.tried.forEach((t, i) => { ctx.save(); ctx.strokeStyle = t.ok ? '#1a8a3a' : '#222'; ctx.lineWidth = 2.5; const x = t.a.pos[0], y = W - t.a.pos[1];
    ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.font = 'bold 13px system-ui'; ctx.fillText(String(i + 1), x + 8, y - 6); ctx.restore(); });
  if (!e || animating) return;
  if (e.type === 'sample' || e.type === 'act') drawTool(ctx, e.a.tool, e.a.pos, TOOL_COL[toolIdx(e.a.tool)], e.type === 'act' ? 'rgba(43,79,216,.35)' : null);
  if (e.type === 'simulate') { drawTool(ctx, e.a.tool, e.a.pos, TOOL_COL[toolIdx(e.a.tool)]);
    const cols = ['#d6402e', '#e08a2e', '#b0306a', '#8a5a2e', '#d62e7a', '#a03a3a', '#e05a5a', '#c07a3a', '#903060', '#b05030'];
    e.sims.forEach((s, i) => traj(ctx, s.traj, cols[i % cols.length], [6, 4], 2)); }
  if (e.type === 'outcome' || (e.type === 'update' && e.from === 'world')) { const last = SP.tried[SP.tried.length - 1];
    if (last) { drawTool(ctx, last.a.tool, last.a.pos, '#2b4fd8', 'rgba(43,79,216,.35)'); } if (e.real) traj(ctx, e.real.traj, '#222', null, 2.5); }
  $('sp-legend').innerHTML = SP.lvl.toolNames.map((t, i) => `<span style="background:${TOOL_COL[i]}"></span>${t}`).join('') +
    '<span style="background:#4a9"></span>想过的点（越绿 r̂ 越高）　× 真放过的位置';
}
function renderPolicy(pol) {
  if (!pol) { $('sp-pol').innerHTML = ''; return; }
  const names = SP.lvl.toolNames;
  $('sp-pol').innerHTML = (SP.opts.useUpdate ? '' : '<p class="small dim">「更新」已关：策略不会变，动作每次都从先验采。</p>') +
    pol.p.map((p, i) => `<div class="pbar"><span style="width:44px">${names[i]}</span><i style="width:${Math.round(p * 150)}px;background:${TOOL_COL[i]}"></i><span class="mono">${fmt(p)}</span><span class="dim mono">μ=(${Math.round(pol.g[i].mx)},${Math.round(pol.g[i].my)}) σ=(${Math.round(pol.g[i].sx)},${Math.round(pol.g[i].sy)})</span></div>`).join('');
}
function showPriorDots() {
  const g = new SSUP.Game(SP.lvl, PG, NoisyPG), rng = SSUP.makeRng(SP.seed + 77), dots = [];
  for (let i = 0; i < 300; i++) { const a = SSUP.samplePrior(g, rng, SP.opts); if (a) dots.push(a); }
  SP.priorDots = dots; renderSp();
  $('sp-legend').innerHTML += `　<b>已撒 ${dots.length} 个${SP.opts.usePrior ? '先验' : '均匀'}样本</b>（点「重来」清除）`;
}

// dumbbell: human vs SSUP attempts per level
function drawDumbbell(M) {
  const S = M.sets.orig, L = S.levels.slice().sort((a, b) => (S.human[b].att - S.models.ssup[b].att) - (S.human[a].att - S.models.ssup[a].att));
  const w = 640, rowH = 17, h = 40 + L.length * rowH;
  const a = axes({ w, h, m: { l: 104, r: 16, t: 6, b: 32 }, x: [0, 10], y: [0, L.length], xt: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], xl: '平均放置次数（未解出记 10）' });
  let s = a.s;
  L.forEach((n, i) => { const y = 6 + i * rowH + rowH / 2, hu = S.human[n].att, ss = S.models.ssup[n].att, ok = PLAYABLE.includes(n);
    s += `<g class="lv" data-n="${n}" style="cursor:${ok ? 'pointer' : 'default'}"><rect x="0" y="${y - rowH / 2}" width="${w}" height="${rowH}" fill="transparent"/>
      <text x="${a.X(0) - 8}" y="${y + 4}" fill="${ok ? '#efefef' : '#777'}" font-size="11.5" text-anchor="end">${nice(n)}</text>
      <line x1="${a.X(hu)}" x2="${a.X(ss)}" y1="${y}" y2="${y}" stroke="#ffffff40" stroke-width="2"/>
      <circle cx="${a.X(ss)}" cy="${y}" r="5" fill="${META.ssup.col}" stroke="#111" stroke-width="2"/>
      <circle cx="${a.X(hu)}" cy="${y}" r="5" fill="${HUMAN_COL}" stroke="#111" stroke-width="2"/></g>`; });
  const el = $('sp-dumb'); el.innerHTML = `<div class="small legend" style="text-align:center"><span style="background:${HUMAN_COL}"></span>人类（94 人）<span style="background:${META.ssup.col}"></span>SSUP（作者 250 次运行）</div>` + svgWrap(w, h, s);
  el.querySelectorAll('.lv').forEach(g => { const n = g.dataset.n;
    g.onmousemove = ev => showTip(el, `<b>${nice(n)}</b><br>人类 ${fmt(S.human[n].att, 1)} 次 · 解出 ${Math.round(S.human[n].acc * 100)}%<br>SSUP ${fmt(S.models.ssup[n].att, 1)} 次 · 解出 ${Math.round(S.models.ssup[n].acc * 100)}%${PLAYABLE.includes(n) ? '<br><span class="dim">点击在演示里加载</span>' : '<br><span class="dim">关卡文件未公开</span>'}`, ev);
    g.onmouseleave = () => hideTip(el);
    g.onclick = () => { if (!PLAYABLE.includes(n)) return; SP.level = n; $('sp-level').value = n; spReset(); $('sp-level').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
}

// batch runs
function startBatch() {
  const N = 20, res = [], opts = Object.assign({}, SP.opts); let i = 0, gen = null;
  SP.batch = { stop: false }; $('sp-batch').disabled = true; $('sp-bstop').disabled = false;
  const tick = () => {
    if (SP.batch.stop) return finish();
    const t0 = performance.now();
    while (performance.now() - t0 < 35) {
      if (!gen) gen = SSUP.run(SP.lvl, PG, NoisyPG, Object.assign({}, opts, { seed: 1000 + i }));
      const r = gen.next();
      if (r.done || r.value.type === 'done') { const v = r.done ? r.value : r.value; res.push(v.success ? v.nActions : null); gen = null; i++;
        $('sp-bprog').textContent = `已跑 ${i}/${N} 遍`; if (i >= N) return finish(); }
    }
    setTimeout(tick, 0);
  };
  const finish = () => { $('sp-batch').disabled = false; $('sp-bstop').disabled = true; SP.batch = null; drawBatch(res, opts); };
  ensureModels().then(tick);
}
function drawBatch(res, opts) {
  if (!res.length) return;
  const M = window.TG_MODELS, set = D.levels[SP.level].group === 'Original' ? 'orig' : 'cv', S = M.sets[set];
  const n = res.length, cum = [...Array(10)].map((_, k) => res.filter(x => x !== null && x <= k + 1).length / n);
  const series = [];
  if (S.human[SP.level]) series.push({ label: '人类', col: HUMAN_COL, cum: S.human[SP.level].cum, width: 2.5 });
  if (S.models.ssup[SP.level]) series.push({ label: 'SSUP（作者）', col: META.ssup.col, cum: S.models.ssup[SP.level].cum });
  series.push({ label: compName(opts) + '（本页）', col: '#d28e05', cum, dash: '5 4' });
  cumChart($('sp-bchart'), series, null);
  const acc = res.filter(x => x !== null).length / n, att = res.reduce((s, x) => s + (x === null ? 10 : x), 0) / n;
  $('sp-bprog').innerHTML = `本页 ${n} 遍：解出 ${Math.round(acc * 100)}%，平均 ${fmt(att, 1)} 次` +
    (S.models.ssup[SP.level] ? `　｜　作者的 SSUP：解出 ${Math.round(S.models.ssup[SP.level].acc * 100)}%，平均 ${fmt(S.models.ssup[SP.level].att, 1)} 次` : '') +
    (S.human[SP.level] ? `　｜　人类：解出 ${Math.round(S.human[SP.level].acc * 100)}%，平均 ${fmt(S.human[SP.level].att, 1)} 次` : '');
}

// ======================================================================
// ⑤ model comparison
// ======================================================================
const MS = { set: 'orig', focus: 'ssup', level: 'ALL', show: { ssup: 1 }, sk: 'att', pk: 'first', started: false };
function setData() { return window.TG_MODELS.sets[MS.set]; }
function corr(a, b) { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return sab / Math.sqrt(sa * sb); }
const rmse = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length);
const abcs1 = (h, m) => h.reduce((s, x, i) => s + Math.abs(x - m[i]), 0) / 10;
function summary(S, key) {
  const L = S.levels.filter(n => S.human[n] && (key === 'human' || S.models[key][n]));
  const src = key === 'human' ? S.human : S.models[key];
  const att = L.reduce((s, n) => s + src[n].att, 0) / L.length, acc = L.reduce((s, n) => s + src[n].acc, 0) / L.length;
  const ab = key === 'human' ? null : L.reduce((s, n) => s + abcs1(S.human[n].cum, src[n].cum), 0) / L.length;
  return { att, acc, ab, L };
}
function avgCum(S, src, L) { return [...Array(10)].map((_, k) => L.reduce((s, n) => s + src[n].cum[k], 0) / L.length); }
function initModelsTab() {
  if (MS.started) return; MS.started = true;
  $('m-matrix').innerHTML = '<p class="dim">加载模型数据（约 0.5 MB）…</p>';
  ensureModels().then(() => {
    $('m-set').onclick = e => { const b = e.target.closest('button'); if (!b) return; MS.set = b.dataset.s; MS.level = 'ALL';
      for (const x of $('m-set').children) x.classList.toggle('on', x === b); renderModels(); };
    $('m-matrix').onclick = e => { const tr = e.target.closest('tr[data-m]'); if (!tr) return; MS.focus = tr.dataset.m; MS.show[MS.focus] = 1; renderModels(); };
    $('m-level').onchange = () => { MS.level = $('m-level').value; renderCum(); renderPlace(); };
    $('m-series').onclick = e => { const c = e.target.closest('.chk'); if (!c) return; const k = c.dataset.m; if (k === MS.focus) return;
      MS.show[k] = MS.show[k] ? 0 : 1; renderCum(); };
    document.querySelectorAll('#t-models [data-k]').forEach(b => b.onclick = () => {
      if (b.parentElement.id === 'm-plk') { MS.pk = b.dataset.k; renderPlace(); } else { MS.sk = b.dataset.k; renderScatter(); }
      for (const x of b.parentElement.children) x.classList.toggle('on', x === b); });
    renderCards(); renderModels();
  });
}
function renderModels() {
  const S = setData(), H = summary(S, 'human');
  const yn = v => v === 1 ? '<span class="yes">✓</span>' : v === 0 ? '<span class="no">✗</span>' : `<span class="small">${v}</span>`;
  let h = `<table class="mx"><thead><tr><th>模型</th><th>先验</th><th>模拟器</th><th>更新</th><th>学什么</th><th>离线训练</th><th>平均尝试</th><th>正确率</th><th>ABCS ↓</th></tr></thead><tbody>`;
  h += `<tr class="hum"><td><span class="sw" style="background:${HUMAN_COL}"></span>人类</td><td colspan="5" class="dim small" style="text-align:left">${MS.set === 'orig' ? '94 人，每人 14 关' : '50 人，每人 10 关'}，前 120 秒</td><td>${fmt(H.att)} <span class="dim small">(${MS.set === 'orig' ? '4.48' : '5.57'})</span></td><td>${fmt(H.acc)} <span class="dim small">(${MS.set === 'orig' ? '0.81' : '0.74'})</span></td><td>—</td></tr>`;
  for (const k of ORDER) { const m = META[k], s = summary(S, k), p = m.paper[MS.set];
    h += `<tr data-m="${k}" class="${k === MS.focus ? 'sel' : ''}"><td><span class="sw" style="background:${m.col}"></span>${m.label}</td><td>${yn(m.prior)}</td><td>${yn(m.sim)}</td><td>${yn(m.upd)}</td><td class="small">${m.learn}</td><td class="small">${m.train}</td>
      <td>${fmt(s.att)} <span class="dim small">(${p[0]})</span></td><td>${fmt(s.acc)} <span class="dim small">(${p[1]})</span></td><td>${fmt(s.ab, 3)} <span class="dim small">(${p[2]})</span></td></tr>`; }
  h += '</tbody></table>';
  h += `<p class="dim small">平均尝试次数和正确率与论文完全一致（人类次数因口径差约 0.1）。ABCS 按 SI 的文字定义复算：两头一致（SSUP 最好、DQN 和瞎猜最差），中间四个模型在论文里本来只差 0.01–0.03，复算后排序略有不同（论文没给出精确的积分口径）。</p>`;
  $('m-matrix').innerHTML = h;
  const m = META[MS.focus];
  $('m-detail').innerHTML = `<h3><span class="sw" style="background:${m.col}"></span>${m.label}</h3><p class="small">${m.desc}</p>${m.extra || ''}`;
  $('m-level').innerHTML = `<option value="ALL">全部 ${S.levels.length} 关平均</option>` + S.levels.map(n => `<option value="${n}" ${n === MS.level ? 'selected' : ''}>${nice(n)}</option>`).join('');
  $('m-level').value = MS.level;
  renderCum(); renderScatter(); renderPlace();
}
function renderCum() {
  const S = setData(), L = summary(S, 'human').L, lv = MS.level;
  const get = (src) => lv === 'ALL' ? avgCum(S, src, L.filter(n => src[n])) : (src[lv] ? src[lv].cum : null);
  $('m-series').innerHTML = '叠加：' + ORDER.map(k => `<span class="chk ${MS.show[k] || k === MS.focus ? 'on' : ''}" data-m="${k}"><span class="sw" style="background:${META[k].col}"></span>${META[k].label}</span>`).join(' ');
  const hc = get(S.human), series = [{ key: 'human', label: '人类', col: HUMAN_COL, cum: hc, width: 2.5 }];
  for (const k of ORDER) if (MS.show[k] || k === MS.focus) { const c = get(S.models[k]); if (c) series.push({ key: k, label: META[k].label, col: META[k].col, cum: c }); }
  const fc = get(S.models[MS.focus]);
  cumChart($('m-cum'), series, fc ? { a: hc, b: fc, col: META[MS.focus].col } : null,
    { tipExtra: k => fc ? `<br><span class="dim">|人 − ${esc(META[MS.focus].label)}| = ${fmt(Math.abs(hc[k - 1] - fc[k - 1]))}</span>` : '' });
  if (!fc) { $('m-abcs').innerHTML = ''; return; }
  const per = lv === 'ALL' ? L.filter(n => S.models[MS.focus][n]).map(n => abcs1(S.human[n].cum, S.models[MS.focus][n].cum)) : [abcs1(hc, fc)];
  const val = per.reduce((s, x) => s + x, 0) / per.length;
  $('m-abcs').innerHTML = `<p><b>ABCS（Area Between Cumulative Solutions）</b> = 阴影面积，横轴 1–10、纵轴 0–1，归一化到 0（完全重合）~ 1（一方立刻解出、另一方永远解不出）：</p>
    <p class="mono">ABCS = (1/10) · Σ<sub>k=1..10</sub> | H(k) − M(k) |${lv === 'ALL' ? '　再对各关取平均' : ''}　= <b>${fmt(val, 3)}</b></p>
    <p class="dim">H(k)、M(k) = 人 / 模型在第 k 次放置之内已解出的比例（模型 250 次运行，人 = 所有被试）。它一个数同时概括了"最终解出多少"、"用了几次"和"解出的速度"，所以论文拿它做主指标：参数敏感性分析（图 S1）和模型间的显著性检验都基于它。${lv === 'ALL' ? '' : `这一关：人类解出 ${Math.round(S.human[lv].acc * 100)}%、平均 ${fmt(S.human[lv].att, 1)} 次；${esc(META[MS.focus].label)} 解出 ${Math.round(S.models[MS.focus][lv].acc * 100)}%、平均 ${fmt(S.models[MS.focus][lv].att, 1)} 次。`}</p>`;
}
function renderScatter() {
  const S = setData(), k = MS.sk, src = S.models[MS.focus], L = S.levels.filter(n => S.human[n] && src[n]);
  const hx = L.map(n => S.human[n][k]), my = L.map(n => src[n][k]);
  const dom = k === 'att' ? [0, 10] : [0, 1], tf = k === 'att' ? (v => v) : (v => Math.round(v * 100) + '%');
  const ticks = k === 'att' ? [0, 2, 4, 6, 8, 10] : [0, .25, .5, .75, 1];
  const w = 420, h = 380, a = axes({ w, h, m: { l: 48, r: 14, t: 10, b: 38 }, x: dom, y: dom, xt: ticks, yt: ticks, xf: tf, yf: tf,
    xl: `人类${k === 'att' ? '平均尝试次数' : '正确率'}`, yl: `${META[MS.focus].label}` });
  let s = a.s + `<line x1="${a.X(dom[0])}" y1="${a.Y(dom[0])}" x2="${a.X(dom[1])}" y2="${a.Y(dom[1])}" stroke="#ffffff40" stroke-dasharray="4 4"/>`;
  L.forEach((n, i) => { s += `<circle class="pt" data-i="${i}" cx="${a.X(hx[i])}" cy="${a.Y(my[i])}" r="5" fill="${META[MS.focus].col}" stroke="#111" stroke-width="2" style="cursor:pointer"/>`; });
  const el = $('m-scatter'); el.innerHTML = `<div style="max-width:440px;margin:0 auto">${svgWrap(w, h, s)}</div>`;
  el.querySelectorAll('.pt').forEach(c => { const i = +c.dataset.i, n = L[i];
    c.onmousemove = ev => showTip(el, `<b>${nice(n)}</b><br>人类 ${tf(+hx[i].toFixed(2))}<br>${esc(META[MS.focus].label)} ${tf(+my[i].toFixed(2))}<br><span class="dim">点击查看这一关的曲线和放置分布</span>`, ev);
    c.onmouseleave = () => hideTip(el);
    c.onclick = () => { MS.level = n; $('m-level').value = n; renderCum(); renderPlace(); $('m-level').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  const r = corr(hx, my), e = rmse(hx, my);
  $('m-corr').innerHTML = `<p>每个点是一关（共 ${L.length} 关）。越贴近虚线（y = x），模型和人在这一关越像。</p>
    <p class="mono">r = Σ(xᵢ − x̄)(yᵢ − ȳ) / √[Σ(xᵢ − x̄)² · Σ(yᵢ − ȳ)²] = <b>${fmt(r)}</b>　　RMSE = √[(1/n) Σ(xᵢ − yᵢ)²] = <b>${fmt(e, k === 'att' ? 2 : 3)}</b></p>
    <p class="dim">两者互补：r 只看"难的关是不是都难、易的关是不是都易"（形状），不管整体偏高还是偏低；RMSE 看绝对差距。论文正文报告 SSUP 的 r（尝试次数 0.71、正确率 0.86），表 S2/S3 报告 RMSE，置信区间都用 bootstrap 求。本页复算的 RMSE 正确率一栏与表 S2 逐位一致。</p>`;
}
function renderPlace() {
  const S = setData(); let lv = MS.level === 'ALL' ? (MS.set === 'orig' ? 'Catapult' : 'Spiky') : MS.level;
  const cv = $('m-canvas'), ctx = cv.getContext('2d');
  if (!D.levels[lv]) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, W); ctx.fillStyle = '#aaa'; ctx.font = '20px system-ui'; ctx.fillText(nice(lv) + '：关卡文件未公开，无法画出', 40, 300); $('m-plegend').textContent = ''; return; }
  const lvl = D.levels[lv]; PG.loadFromDict(clone(lvl.world)).draw(cv);
  const src = S.models[MS.focus][lv], hum = S.human[lv];
  const off = document.createElement('canvas'); off.width = off.height = W; const o = off.getContext('2d');
  const pts = src ? src[MS.pk] : [];
  for (let i = 0; i < pts.length; i += 3) { const col = TOOL_COL[pts[i]], x = pts[i + 1], y = W - pts[i + 2];
    const g = o.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00'); o.fillStyle = g; o.fillRect(x - 26, y - 26, 52, 52); }
  ctx.drawImage(off, 0, 0);
  const hp = hum ? hum[MS.pk] : [];
  for (let i = 0; i < hp.length; i += 3) { ctx.beginPath(); ctx.arc(hp[i + 1], W - hp[i + 2], 4, 0, 7); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.8; ctx.stroke(); }
  $('m-plegend').innerHTML = `<b>${nice(lv)}</b>${MS.level === 'ALL' ? '（选"全部平均"时默认显示这一关，上面可换）' : ''}　色块：${esc(META[MS.focus].label)}，${lvl.toolNames.map((t, i) => `<span style="background:${TOOL_COL[i]}"></span>${t}`).join('')}　<span style="border:2px solid #aaa"></span>人类 ${hp.length / 3} 次` +
    (MS.focus === 'guess' ? '　（瞎猜模型只有成功率，没有逐次放置数据）' : '');
}
function renderCards() {
  $('m-cards').innerHTML = `
  <div class="box"><h3>累计解出比例</h3><p class="mono small">C(k) = #{在第 k 次放置之内解出的被试/运行} / 总数</p><p class="small">人类按 SI §1B 规则：前 120 秒内、某次放置"20 秒内会成功"就算解出。模型最多放 10 次（人类未解出时放置次数的中位数）。</p></div>
  <div class="box"><h3>平均尝试次数 / 正确率</h3><p class="small">每关先求平均，再对关卡取平均。未解出的按 10 次计（瞎猜基线按 E[min(K, 11)] 算，这样才能复现表 S2 的 8.88）。正确率 = 解出的比例。</p></div>
  <div class="box"><h3>r 与 RMSE</h3><p class="small">见上方散点图。r 比"难易形状"，RMSE 比"绝对差距"。置信区间：对被试 / 模型运行做 bootstrap 重采样。</p></div>
  <div class="box"><h3>ABCS 与显著性检验</h3><p class="small">见上方曲线图。检验：把完整 SSUP 跑两遍，算两遍之间的 ABCS 差，bootstrap 1 万次得到"同一个模型自己和自己比"的零分布；其他模型与 SSUP 的 ABCS 差若落在零分布之外就显著。主实验所有对照都 p &lt; 0.0001；验证实验中 No Updating（p = 0.055）和 Parameter Tuning（p = 0.346）不显著。</p></div>
  <div class="box"><h3>放置似然（KDE + 噪声上限）<span class="tag si">SI §6C</span></h3><p class="mono small">L = Σ<sub>人类放置 a</sub> log[(1 − g) · KDE<sub>模型样本, h</sub>(a) + g / 面积]</p><p class="small">模型只给样本、不给概率，所以先用核宽 h 的 KDE 把样本变成密度，再混入一点"背景瞎猜"率 g。h 和 g 在主实验第一次放置上拟合，然后原样用于其他情形。<b>噪声上限</b>：用其他被试的放置（留一法）来预测这个被试，代表"人和人之间最多能像到什么程度"。把每个模型的似然缩放到"随机 = 0、噪声上限 = 1"之间比较（图 S8）。结论：只有 DQN 显著更差，所有模型都没到噪声上限。</p></div>
  <div class="box"><h3>配对关卡可混淆度 <span class="tag si">SI 表 S1</span></h3><p class="mono small">c = p(Aᵢ = A | A₋ᵢ, B)</p><p class="small">对 A/B 一对关卡：用 A 关其他人的放置和 B 关所有人的放置各拟合 KDE，看这个人的第一次放置更像哪一关。平均值 &gt; 0.5 说明两关引出了不同的动作。人类：Shafts 0.72、Launch 0.61、Table 0.56、Prevention 0.54，而 Falling 0.48、Towers 0.47 分不开；SSUP 在 6 对上都分得开（Falling 高达 0.92），DQN 全部 ≈ 0.5，说明它根本没注意到两关的细微差别。</p></div>`;
}

// ---------- hooks ----------
window.VT_onTab = t => { VT.tab = t; if (t === 'ssup') initSsupTab(); if (t === 'models') initModelsTab(); };
(function loop() { frame(); requestAnimationFrame(loop); })();
})();
