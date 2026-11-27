// Tabs ④ (SSUP step-through) and ⑤ (model comparison & metrics) of the Virtual Tools demo.
(() => {
'use strict';
const VT = window.VT, D = VT.D, W = 600, TOOL_COL = VT.TOOL_COL;
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? '–' : Number(x).toFixed(d);
const tex = (t, d) => window.katex ? katex.renderToString(String(t), { throwOnError: false, displayMode: !!d }) : t;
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
    extra: tex('P(O \\mid \\psi) = \\prod_{\\text{obj}} \\prod_t \\mathcal{N}\\big(o^t_{\\text{obj}};\\ \\mu^t_{\\text{obj}}, \\sigma^t_{\\text{obj}}\\big) \\quad \\text{(SI 式 4)}', 1) + '<p class="small">观察失败那次 20 秒轨迹上的 50 个时间点；对每组候选 ψ 模拟 20 次，得到每个物体每个时刻位置的高斯 (μ, σ)，相乘就是似然。先验：密度以 1、摩擦和弹性以 0.5 为中心，方差 0.025。用 Metropolis-Hastings（20 次迭代、5 条链、5 个 burn-in）做推断，在概率编程语言 Gen 里实现。</p>' },
  dqn: { label: 'DQN + Updating', col: '#0aac23', prior: 'DQN', sim: 0, upd: 1, learn: '一关之内更新（同 SSUP）', train: '5 个模板 × 900 关，15 万次',
    paper: { orig: [7.52, 0.34, 0.397], cv: [7.79, 0.33, 0.344] },
    desc: '用无模型深度强化学习替换"先验 + 模拟器"：先离线训练一个 DQN，测试时把它的输出当作提议分布，再用和 SSUP 一样的方式在线更新。它等价于"换了先验的 No Simulation"，表现接近瞎猜，说明从经验里学出来的通用策略很难跨关泛化。',
    extra: `<div class="flow"><span>屏幕图 90×90</span><b>→</b><span>4 层卷积 32/64/32/16</span><b>⊕</b><span>3 张工具图 30×30 → 4 层卷积 12/24/12/3</span><b>→</b><span>MLP 100 → 3 个工具的 Q 值</span><span>MLP 100 → 20×20 = 400 个位置的 Q 值</span></div>
      <p class="small">训练数据：从 Basic、Catapult、Shafts、Table、Towers 五个模板随机生成，每个模板 1000 关（900 训练 / 100 验证），只保留随机放置成功率在 3%–80% 之间的关卡。工具也随机生成（尺寸、90° 旋转）。ε-greedy 探索（线性衰减）、batch 32、学习率 2.5×10⁻⁴、RMSProp，训练到 15 万个样本时曲线已平稳。只在单个模板上训练时能学会，混在一起训练就只学到"发射"一种策略，学不会 Table 需要的"从下面托住"（SI 图 S3）。PPO 试过，连单模板都训不到高于随机。</p>` },
  guess: { label: 'Guessing', col: '#9887ef', prior: '随机', sim: 0, upd: 0, learn: '不学', train: '无',
    paper: { orig: [8.88, 0.32, 0.402], cv: [9.72, 0.21, 0.422] },
    desc: '基线：随机选工具、在全屏随机找一个能放的位置，每次独立。公开数据只给了每关每个工具的随机成功率 p，曲线可以直接算：放到第 k 次已解出的比例 = ' + tex('1 - (1 - p)^k') + '。' },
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
  t.style.left = Math.max(0, x) + 'px'; t.style.top = y + 'px'; }
function hideTip(el) { const t = el.querySelector('.tip'); if (t) t.style.display = 'none'; }
const AX = '#ffffff55', GRID = '#ffffff14', TXT = '#a8a8a8';
function axes(o) { // o: {w,h,m:{l,r,t,b}, x:[a,b], y:[a,b], xt:[], yt:[], xl, yl, xf, yf, fs}
  const fs = o.fs || 11;
  const X = v => o.m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (o.w - o.m.l - o.m.r);
  const Y = v => o.h - o.m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (o.h - o.m.t - o.m.b);
  let s = '';
  for (const v of o.yt || []) s += `<line x1="${o.m.l}" x2="${o.w - o.m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRID}"/><text x="${o.m.l - 5}" y="${Y(v) + 4}" fill="${TXT}" font-size="${fs}" text-anchor="end">${o.yf ? o.yf(v) : v}</text>`;
  for (const v of o.xt || []) s += `<text x="${X(v)}" y="${o.h - o.m.b + fs + 3}" fill="${TXT}" font-size="${fs}" text-anchor="middle">${o.xf ? o.xf(v) : v}</text>`;
  s += `<line x1="${o.m.l}" x2="${o.w - o.m.r}" y1="${o.h - o.m.b}" y2="${o.h - o.m.b}" stroke="${AX}"/>`;
  if (o.xl) s += `<text x="${(o.m.l + o.w - o.m.r) / 2}" y="${o.h - 3}" fill="${TXT}" font-size="${fs + .5}" text-anchor="middle">${o.xl}</text>`;
  if (o.yl) s += `<text x="10" y="${(o.m.t + o.h - o.m.b) / 2}" fill="${TXT}" font-size="${fs + .5}" text-anchor="middle" transform="rotate(-90 10 ${(o.m.t + o.h - o.m.b) / 2})">${o.yl}</text>`;
  return { X, Y, s };
}
const svgWrap = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" role="img">${inner}</svg>`;
const legendHtml = items => `<div class="small legend" style="text-align:center">${items.map(([c, l, ring]) =>
  `<span style="background:${ring ? 'transparent' : c};${ring ? `border:2px solid ${c};width:8px;height:8px` : ''}"></span>${esc(l)}`).join('')}</div>`;

// cumulative-curve chart: series [{label,col,cum,width,dash}], shade {a,b,col}; opts {small, tipExtra}
function cumChart(el, series, shade, opts) {
  opts = opts || {};
  const sm = opts.small, w = sm ? 300 : 640, h = sm ? 220 : 280;
  const m = sm ? { l: 36, r: 8, t: 8, b: 30 } : { l: 44, r: 110, t: 12, b: 34 };
  const a = axes({ w, h, m, x: [0, 10], y: [0, 1], fs: sm ? 10 : 11,
    xt: sm ? [1, 2, 4, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], yt: [0, .5, 1], yf: v => Math.round(v * 100) + '%',
    xl: '第 k 次放置之内', yl: sm ? '' : '已解出的比例' });
  let s = a.s;
  const pts = c => [[0, 0]].concat(c.map((v, i) => [i + 1, v]));
  if (shade) { const A = pts(shade.a), B = pts(shade.b).reverse();
    s += `<path d="M${A.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}L${B.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}Z" fill="${shade.col}" opacity=".2"/>`; }
  const ends = [];
  for (const sr of series) {
    const P = pts(sr.cum);
    s += `<path d="M${P.map(p => a.X(p[0]) + ',' + a.Y(p[1])).join('L')}" fill="none" stroke="${sr.col}" stroke-width="${sr.width || 2}" ${sr.dash ? `stroke-dasharray="${sr.dash}"` : ''} stroke-linejoin="round"/>`;
    if (!sm) for (const p of P.slice(1)) s += `<circle cx="${a.X(p[0])}" cy="${a.Y(p[1])}" r="2.5" fill="${sr.col}" stroke="#111" stroke-width="1.5"/>`;
    ends.push({ y: a.Y(sr.cum[9]), label: sr.label, col: sr.col });
  }
  if (!sm) { ends.sort((p, q) => p.y - q.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    for (const e of ends) s += `<text x="${a.X(10) + 8}" y="${e.y + 4}" fill="#efefef" font-size="11.5"><tspan fill="${e.col}">●</tspan> ${esc(e.label)}</text>`; }
  s += `<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${h - m.b}" stroke="#ffffff66" style="display:none"/>`;
  s += `<rect x="${a.X(0.5)}" y="${m.t}" width="${a.X(10.5) - a.X(0.5)}" height="${h - m.t - m.b}" fill="transparent" class="hit"/>`;
  el.innerHTML = (sm ? legendHtml(series.map(sr => [sr.col, sr.label])) : '') + svgWrap(w, h, s);
  const svg = el.querySelector('svg'), hit = el.querySelector('.hit'), xl = el.querySelector('.xh');
  hit.onmousemove = ev => { const r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) / r.width * w;
    const k = Math.max(1, Math.min(10, Math.round((vx - m.l) / (w - m.l - m.r) * 10)));
    xl.setAttribute('x1', a.X(k)); xl.setAttribute('x2', a.X(k)); xl.style.display = '';
    showTip(el, `<b>第 ${k} 次之内解出</b><br>` + series.map(sr => `<span style="color:${sr.col}">●</span> ${esc(sr.label)}：${Math.round(sr.cum[k - 1] * 100)}%`).join('<br>') + (opts.tipExtra ? opts.tipExtra(k) : ''), ev); };
  hit.onmouseleave = () => { xl.style.display = 'none'; hideTip(el); };
}

// formula tooltips (hover / tap on .fx)
const FX = {
  abcs: '<b>ABCS</b>（Area Between Cumulative Solutions）= 两条累计曲线之间的阴影面积：' + tex('\\mathrm{ABCS} = \\frac{1}{10} \\sum_{k=1}^{10} \\lvert H(k) - M(k) \\rvert', 1) + 'H(k)、M(k) = 人 / 模型在第 k 次放置之内已解出的比例。0 = 完全重合。一个数同时概括"解出多少、用几次、多快"，所以论文拿它做主指标：调参（图 S1）和显著性检验都基于它。全部关卡时再对关卡取平均。',
  corr: '每个点是一关。' + tex('r = \\frac{\\sum (x_i - \\bar x)(y_i - \\bar y)}{\\sqrt{\\sum (x_i - \\bar x)^2 \\sum (y_i - \\bar y)^2}}', 1) + tex('\\mathrm{RMSE} = \\sqrt{\\tfrac{1}{n} \\sum (x_i - y_i)^2}', 1) + 'r 看"难的关是不是都难"（形状），RMSE 看绝对差距。论文正文报 r，表 S2/S3 报 RMSE，置信区间用 bootstrap。',
  kde: '色块 = 模型 250 次运行的放置密度（颜色 = 工具），黑圈 = 人类的放置（论文图 6B、S11、S12）。论文用核密度估计把模型样本变成概率：' + tex('L = \\sum_a \\log\\big[(1-g)\\,\\mathrm{KDE}_h(a) + g / |A|\\big]', 1) + '再缩放到"随机 = 0、人与人之间的噪声上限 = 1"比较（图 S8）。',
};
let ftip = null;
function fxShow(el) { if (!ftip) { ftip = document.createElement('div'); ftip.id = 'ftip'; document.body.appendChild(ftip); }
  ftip.innerHTML = FX[el.dataset.f]; ftip.style.display = 'block'; const r = el.getBoundingClientRect();
  let x = r.left, y = r.bottom + 6; if (x + 340 > innerWidth) x = innerWidth - 350; if (y + ftip.offsetHeight > innerHeight) y = r.top - ftip.offsetHeight - 6;
  ftip.style.left = Math.max(6, x) + 'px'; ftip.style.top = y + 'px'; }
document.addEventListener('mouseover', e => { const f = e.target.closest && e.target.closest('.fx'); if (f) fxShow(f); });
document.addEventListener('mouseout', e => { if (ftip && e.target.closest && e.target.closest('.fx')) ftip.style.display = 'none'; });
document.addEventListener('click', e => { const f = e.target.closest && e.target.closest('.fx'); if (f) fxShow(f); else if (ftip) ftip.style.display = 'none'; });

// ======================================================================
// ④ SSUP step-through
// ======================================================================
const PLAYABLE = Object.keys(D.levels).filter(n => D.levels[n].world.gcond);
const PARAMS = [ // key, symbol, meaning, min, max, step, source
  ['eps', 'ε', '回到先验重新想的概率', 0, 1, .05, '图 S1 ≈0.3'],
  ['T', 'T', '去真放的奖励阈值', -1, 1, .05, '图 S1 ≈0.5'],
  ['nSims', 'n_sims', '每个想法模拟几次', 1, 10, 1, '正文 4'],
  ['nInit', 'n_init', '开局每个工具先想几个', 1, 10, 1, '图 S1 ≈3'],
  ['nIters', 'n_iters', '最多想几个就必须动手', 1, 10, 1, '正文 5'],
  ['alpha', 'α', '策略梯度学习率', 0, .3, .01, '图 S1 ≈0.1'],
  ['sigPhi', 'σφ', '碰撞方向噪声（弧度）', 0, .8, .05, '图 S1 ≈0.1'],
  ['sigE', 'σe', '碰撞弹性噪声', 0, .8, .05, '图 S1 ≈0.1'],
  ['sigX', 'σx', '先验 x 的边缘衰减（px）', 0, 200, 5, '图 S1 ≈20'],
  ['sigY', 'σy', '先验 y 的标准差（px）', 0, 600, 10, '图 S1 ≈200'],
];
const SYMTEX = { eps: '\\varepsilon', T: 'T', nSims: 'n_{\\text{sims}}', nInit: 'n_{\\text{init}}', nIters: 'n_{\\text{iters}}', alpha: '\\alpha',
  sigPhi: '\\sigma_\\phi', sigE: '\\sigma_e', sigX: '\\sigma_x', sigY: '\\sigma_y' };
const SP = { level: 'Bridge', seed: 1, opts: Object.assign({}, SSUP.DEFAULTS), borrow: false, gen: null, ev: null, prevPol: null,
  imagined: [], tried: [], anim: null, auto: null, busy: false, priorDots: null, started: false, batch: null };

function compName(o) {
  const k = (o.usePrior ? 1 : 0) + (o.useSim ? 2 : 0) + (o.useUpdate ? 4 : 0);
  return { 7: 'SSUP 完整', 6: 'No Prior', 5: 'No Simulation', 3: 'No Updating' }[k] || '论文里没有这个组合';
}
function initSsupTab() {
  if (SP.started) return; SP.started = true;
  $('sp-level').innerHTML = ['Original', 'Validation'].map(g => `<optgroup label="${g === 'Original' ? '主实验' : '验证实验'}">` +
    PLAYABLE.filter(n => D.levels[n].group === g).map(n => `<option value="${n}" ${n === SP.level ? 'selected' : ''}>${nice(n)}</option>`).join('') + '</optgroup>').join('');
  $('sp-level').onchange = () => { SP.level = $('sp-level').value; spReset(); };
  $('sp-comp').innerHTML = [['usePrior', '先验'], ['useSim', '模拟'], ['useUpdate', '更新']].map(([k, l]) =>
    `<span class="chk ${SP.opts[k] ? 'on' : ''}" data-k="${k}">${SP.opts[k] ? '☑' : '☐'} ${l}</span>`).join(' ') + ` <span class="small">= <b id="sp-cname"></b></span>`;
  $('sp-comp').onclick = e => { const c = e.target.closest('.chk'); if (!c) return; SP.opts[c.dataset.k] = !SP.opts[c.dataset.k];
    c.classList.toggle('on', SP.opts[c.dataset.k]); c.innerHTML = (SP.opts[c.dataset.k] ? '☑ ' : '☐ ') + c.textContent.slice(2); spReset(); };
  $('sp-params').innerHTML = `<div class="row small"><b>开局分布</b>
      <label><input type="radio" name="sp-br" value="0" checked> 本页先验（按 SI 文字实现）</label>
      <label><input type="radio" name="sp-br" value="1"> 借作者的：No Simulation 每次运行的第一次放置（已含开局模拟，诊断用）</label></div>
    <div class="tw"><table><tr><th>符号</th><th>含义</th><th style="width:34%"></th><th>值</th><th>出处</th></tr>` +
    PARAMS.map(([k, sym, m, a, b, st, src]) => `<tr><td>${tex(SYMTEX[k])}</td><td>${m}</td><td><input type="range" style="width:100%" min="${a}" max="${b}" step="${st}" value="${SP.opts[k]}" data-k="${k}"></td><td class="mono" id="spv-${k}">${SP.opts[k]}</td><td class="dim">${src}</td></tr>`).join('') +
    `<tr><td class="mono">—</td><td>最多真放几次</td><td></td><td class="mono">10</td><td class="dim">正文</td></tr></table></div>
    <p class="dim small">图 S1 只给了虚线位置，没有数字，这些值是读图得到的近似值。参数没有对人类数据做拟合，验证实验的 10 关也沿用同一组。</p>
    <div class="row"><button class="btn sm" id="sp-pdef">恢复默认</button></div>`;
  $('sp-params').oninput = e => { const k = e.target.dataset.k; if (!k) return; SP.opts[k] = +e.target.value; $('spv-' + k).textContent = e.target.value; };
  $('sp-params').onchange = e => { if (e.target.name === 'sp-br') { SP.borrow = e.target.value === '1'; spReset(); } };
  $('sp-pdef').onclick = () => { for (const [k] of PARAMS) { SP.opts[k] = SSUP.DEFAULTS[k]; const i = $('sp-params').querySelector(`[data-k="${k}"]`); i.value = SP.opts[k]; $('spv-' + k).textContent = SP.opts[k]; } spReset(); };
  $('sp-reset').onclick = spReset;
  $('sp-seed').onclick = () => { SP.seed = 1 + Math.floor(Math.random() * 9999); spReset(); };
  $('sp-step').onclick = () => { stopAuto(); spStep(); };
  $('sp-auto').onclick = () => { if (SP.auto) stopAuto(); else { SP.auto = true; $('sp-auto').textContent = '暂停'; autoTick(); } };
  $('sp-end').onclick = () => { stopAuto(); spToEnd(); };
  $('sp-showprior').onclick = () => { showPriorDots(); $('sp-canvas').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('sp-batch').onclick = startBatch; $('sp-bstop').onclick = () => { if (SP.batch) SP.batch.stop = true; };
  spReset();
  drawNoise();
  ensureModels().then(M => { drawDumbbell(M); drawFirstTry(M); });
}
function stopAuto() { SP.auto = null; $('sp-auto').textContent = '自动'; }
function autoTick() {
  if (!SP.auto) return;
  if (SP.anim) { setTimeout(autoTick, 100); return; }
  const done = !spStep(); if (done) { stopAuto(); return; }
  setTimeout(autoTick, +$('sp-speed').value);
}
function runOpts() {
  const o = Object.assign({}, SP.opts, { seed: SP.seed });
  if (SP.borrow && window.TG_MODELS) { const S = window.TG_MODELS.sets[D.levels[SP.level].group === 'Original' ? 'orig' : 'cv'];
    const m = S.models.nosim[SP.level]; if (m) o.priorSamples = m.first; }
  return o;
}
function spReset() {
  if (SP.borrow && !window.TG_MODELS) { ensureModels().then(spReset); return; }
  stopAuto(); SP.anim = null; SP.priorDots = null;
  $('sp-seedlbl').textContent = '种子 ' + SP.seed;
  $('sp-cname').textContent = compName(SP.opts) + (SP.borrow ? '（借作者开局）' : '');
  SP.lvl = D.levels[SP.level];
  SP.base = PG.loadFromDict(clone(SP.lvl.world));
  SP.game = new SSUP.Game(SP.lvl, PG, NoisyPG);
  SP.gen = SSUP.run(SP.lvl, PG, NoisyPG, runOpts()); SP.ev = null; SP.prevPol = null; SP.imagined = []; SP.tried = []; SP.done = false;
  for (const b of ['sp-step', 'sp-auto', 'sp-end']) $(b).disabled = false;
  $('sp-read').innerHTML = `<div class="ft">准备好了</div><p class="small">${esc(SP.lvl.sucText || '')}</p><p class="small dim">点「下一步」。左边的环表示现在走到哪一步，下面这张卡片把这一步的公式代入真实数字。</p>`;
  drawLoop(null); renderSp(); renderPolicy(new SSUP.Policy(SP.lvl.toolNames.slice().sort()).snapshot());
  $('sp-bchart').innerHTML = ''; $('sp-bprog').textContent = '';
}
function spStep() {
  if (SP.done || SP.busy) return false;
  const r = SP.gen.next(); if (r.done) { SP.done = true; return false; }
  absorb(r.value); renderEvent(r.value);
  if (r.value.type === 'done') finishRun();
  return !SP.done;
}
function finishRun() { SP.done = true; for (const b of ['sp-step', 'sp-auto', 'sp-end']) $(b).disabled = true; }
function absorb(e) {
  SP.prevPol = SP.ev ? SP.ev.policy : null; SP.ev = e;
  if (e.type === 'simulate') SP.imagined.push({ a: e.a, r: e.rhat });
  if (e.type === 'outcome') SP.tried.push({ a: e.a, r: e.r, ok: e.success });
}
function spToEnd() {
  SP.busy = true; $('sp-read').innerHTML = '<p>计算中…</p>';
  const go = () => { const t0 = performance.now(); let fin = false;
    while (performance.now() - t0 < 40) { const r = SP.gen.next(); if (r.done) { fin = true; break; } absorb(r.value); if (r.value.type === 'done') { fin = true; break; } }
    if (fin) { SP.busy = false; finishRun(); renderEvent(SP.ev, true); }
    else { drawLoop(SP.ev); renderSp(); renderPolicy(SP.ev && SP.ev.policy); setTimeout(go, 0); } };
  go();
}
const toolIdx = t => SP.lvl.toolNames.indexOf(t);
const tname = t => `<span style="color:${TOOL_COL[toolIdx(t)]}">■</span>${t}`;
const P2 = p => `(${Math.round(p[0])}, ${Math.round(p[1])})`;

// ---- the loop diagram (replaces the pseudocode list) ----
function nodeOf(e) {
  if (!e) return null;
  if (e.type === 'done') return e.success ? 'E' : 'X';
  if (e.init) return 'I';
  return { start: 'I', sample: 'S', simulate: 'M', act: 'A', outcome: 'A', update: 'U' }[e.type];
}
function drawLoop(e) {
  const o = SP.opts, at = nodeOf(e), w = 330, h = 318;
  const verdict = e && e.type === 'simulate' && !e.init ? (e.rhat > o.T ? 'yes' : e.iter >= o.nIters ? 'best' : 'no') : null;
  const N = {
    I: [10, 6, 310, 34, '开局：每个工具先想 ' + o.nInit + ' 个 → 初始化 ' + tex('\\pi'), ''],
    S: [10, 62, 190, 40, '① 采样一个想法 ' + tex('a'), o.usePrior ? (SP.borrow ? '借来的开局分布 / ' + tex('\\pi') : tex('\\varepsilon') + ' 概率来自先验，否则来自 ' + tex('\\pi')) : '先验已关：整屏均匀 / ' + tex('\\pi')],
    M: [10, 122, 190, 40, '② 脑内模拟 ×' + o.nSims + ' → ' + tex('\\hat r'), o.useSim ? '累计模拟 ' + (e ? e.nSimsTotal : 0) + ' 次' : '已关：想到就放'],
    D: [10, 182, 190, 34, tex('\\hat r > T = ' + o.T) + ' ?', verdict === 'yes' ? '是 → 去真放' : verdict === 'no' ? '否 → 只用 ' + tex('\\hat r') + ' 更新' : verdict === 'best' ? '想满 ' + o.nIters + ' 个 → 放最好的' : ''],
    A: [10, 236, 190, 40, '③ 真放 → 真实结果 ' + tex('r'), '已真放 ' + (e ? e.nActions : 0) + ' / 10'],
    U: [212, 134, 110, 52, '④ 更新 ' + tex('\\pi'), o.useUpdate ? tex('\\Delta\\theta \\propto \\alpha\\, r\\, \\nabla\\log\\pi') : '已关'],
    E: [10, 290, 90, 24, '成功 ✓', ''],
    X: [110, 290, 90, 24, '放满 10 次', ''],
  };
  const off = { M: !o.useSim, D: !o.useSim, U: !o.useUpdate, I: !o.useSim };
  const arrow = (d, lab, lx, ly, on) => `<path d="${d}" fill="none" stroke="${on ? '#b9a6f2' : '#ffffff44'}" stroke-width="${on ? 2 : 1.3}" marker-end="url(#ah${on ? 'on' : ''})"/>` +
    (lab ? `<text x="${lx}" y="${ly}" fill="${on ? '#b9a6f2' : TXT}" font-size="10.5">${lab}</text>` : '');
  let s = `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L8,4L0,8z" fill="#ffffff66"/></marker>
    <marker id="ahon" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L8,4L0,8z" fill="#b9a6f2"/></marker></defs>`;
  s += arrow('M105,40 L105,61', '', 0, 0, at === 'S' && SP.prevNode === 'I');
  s += arrow('M105,102 L105,121', '', 0, 0, at === 'M');
  s += arrow('M105,162 L105,181', '', 0, 0, at === 'M' && !!verdict);
  s += arrow('M105,216 L105,235', '是', 112, 230, verdict === 'yes' || verdict === 'best' || at === 'A');
  s += arrow('M200,199 L230,199 L230,187', '否：用模拟值', 204, 212, verdict === 'no');
  s += arrow('M200,256 L300,256 L300,187', '没成：用真实值', 214, 270, at === 'U' && e && e.from === 'world');
  s += arrow('M267,134 L267,82 L201,82', '再想', 274, 110, at === 'S' && SP.prevNode === 'U');
  s += arrow('M55,276 L55,289', '', 0, 0, at === 'E');
  s += arrow('M155,276 L155,289', '', 0, 0, at === 'X');
  for (const k in N) { const [x, y, nw, nh, t, sub] = N[k], on = k === at;
    s += `<g opacity="${off[k] ? .3 : 1}"><rect x="${x}" y="${y}" width="${nw}" height="${nh}" rx="8" fill="${on ? '#7b5bd6' : '#1c1c1c'}" stroke="${on ? '#b9a6f2' : '#ffffff33'}"/>
      <foreignObject x="${x + 8}" y="${y + 1}" width="${nw - 12}" height="${nh - 2}"><div xmlns="http://www.w3.org/1999/xhtml" class="ln ${on ? 'on' : ''}" style="height:${nh - 2}px;display:flex;flex-direction:column;justify-content:center"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div></foreignObject></g>`; }
  $('sp-loop').innerHTML = svgWrap(w, h, s);
  SP.prevNode = at;
}

// ---- the "formula with numbers" card ----
function rBars(e) { // tiny chart: each simulated r, their mean r̂, and the threshold T
  const w = 300, rowH = 15, n = e.rs.length, h = 22 + (n + 1) * rowH;
  const X = v => 70 + (Math.max(-1, Math.min(1, v)) + 1) / 2 * (w - 80);
  let s = `<line x1="${X(0)}" x2="${X(0)}" y1="4" y2="${h - 14}" stroke="#ffffff44"/>`;
  if (!e.init) s += `<line x1="${X(SP.opts.T)}" x2="${X(SP.opts.T)}" y1="2" y2="${h - 14}" stroke="#e0a23a" stroke-dasharray="3 3"/><text x="${X(SP.opts.T) + 3}" y="${h - 3}" fill="#e0a23a" font-size="10">T</text>`;
  s += `<text x="${X(-1)}" y="${h - 3}" fill="${TXT}" font-size="10" text-anchor="middle">−1</text><text x="${X(0)}" y="${h - 3}" fill="${TXT}" font-size="10" text-anchor="middle">0</text><text x="${X(1)}" y="${h - 3}" fill="${TXT}" font-size="10" text-anchor="middle">1</text>`;
  const row = (i, v, lab, col, bold) => { const y = 4 + i * rowH;
    return `<text x="0" y="${y + 10}" fill="${bold ? '#fff' : TXT}" font-size="10.5" ${bold ? 'font-weight="600"' : ''}>${lab}</text>
      <rect x="${Math.min(X(0), X(v))}" y="${y + 2}" width="${Math.max(2, Math.abs(X(v) - X(0)))}" height="9" rx="2" fill="${col}"/>
      <text x="${w}" y="${y + 10}" fill="${bold ? '#fff' : TXT}" font-size="10.5" text-anchor="end">${fmt(v)}</text>`; };
  e.rs.forEach((v, i) => s += row(i, v, `模拟 ${i + 1}${e.sims[i].success ? ' ✓' : ''}`, '#d6402e99'));
  s += row(n, e.rhat, '平均', '#4cc38a', true);
  return svgWrap(w + 6, h, s);
}
function renderEvent(e, final) {
  if (e.type !== 'outcome') SP.anim = null;
  drawLoop(e);
  const o = SP.opts, d0 = SP.game.noActionDist();
  let h = '';
  if (final || e.type === 'done') {
    h = `<div class="ft ${e.success ? 'status win' : 'status fail'}" style="text-align:left">${e.success ? `解开了：第 ${e.nActions} 次真放成功` : '放满 10 次也没解开'}</div>
      <p class="small">脑子里模拟了 <b>${e.nSimsTotal}</b> 次，真放了 <b>${e.nActions}</b> 次。绝大多数想法在脑子里就被否决了，没有真放。</p>
      <p class="small dim">关掉一个组件再跑 = 论文里的消融；下方「连跑 20 遍」把很多遍画成曲线。</p>`;
  } else if (e.type === 'start') {
    h = `<div class="ft">读入场景</div><p class="small">会动的物体：${e.dynamic.map(esc).join('、')}。先模拟一次"什么都不放"：</p>
      <div class="fm">${tex(`d_0 = \\mathbf{${fmt(e.baseline, 0)}}\\ \\text{px}`)}（什么都不放时红球离目标的最近距离）</div><p class="small dim">之后每个奖励都是 ${tex('r = 1 - d / d_0')}。</p>`;
  } else if (e.type === 'sample') {
    const g = e.policy.g[toolIdx(e.a.tool)], p = e.policy.p[toolIdx(e.a.tool)];
    h = `<div class="ft">${e.init ? '开局 · ' : ''}① 采样：${tname(e.a.tool)} @ ${P2(e.a.pos)}</div>`;
    if (e.from === 'policy') h += `<div class="fm">${tex(`a \\sim \\pi:\\ P(\\text{${e.a.tool}}) = \\mathbf{${fmt(p)}},\\ \\ (x, y) \\sim \\mathcal{N}\\big(\\mu = ${P2([g.mx, g.my])},\\ \\sigma = ${P2([g.sx, g.sy])}\\big)`)}</div><p class="small dim">画布：虚线从这个工具的椭圆中心连到采到的点。</p>`;
    else if (e.from === 'uniform') h += `<div class="fm">先验已关：${tex('x, y \\sim \\mathcal{U}(0, 600)')}</div><p class="small dim">整屏均匀，多半碰不到任何东西。</p>`;
    else if (e.a.obj) { const bb = SSUP.bboxOf(SP.lvl.world.objects[e.a.obj]);
      h += `<div class="fm">围绕 <b>${esc(e.a.obj)}</b>：${tex(`x \\in [${Math.round(bb.l)} - \\sigma_x,\\ ${Math.round(bb.r)} + \\sigma_x],\\quad y \\sim \\mathcal{N}(${Math.round(bb.cy)},\\ \\sigma_y = ${o.sigY})`)}</div>
        <p class="small dim">${e.init ? '' : o.useUpdate ? `掷到了 ε = ${o.eps} 的那部分 → 不用 π，回到先验想点新的。` : '「更新」已关：每次都从先验想。'}画布：虚框 = 被选中的物体。</p>`; }
    else h += `<div class="fm">从借来的开局分布里抽一个放置，再加 8 px 抖动</div>`;
  } else if (e.type === 'simulate') {
    const verdict = e.init ? '<p class="small dim">开局阶段：结果只用来初始化 π，不真放。</p>'
      : e.rhat > o.T ? `<div class="fm">${tex(`\\hat r = ${fmt(e.rhat)} > T = ${o.T}`)} → <b>去真放</b></div>`
      : e.iter >= o.nIters ? `<div class="fm">${tex(`\\hat r = ${fmt(e.rhat)} \\le T`)}，但已想满 ${o.nIters} 个 → <b>放想过的最好那个</b></div>`
      : `<div class="fm">${tex(`\\hat r = ${fmt(e.rhat)} \\le T = ${o.T}`)} → <b>不真放</b>，只用来更新 ${tex('\\pi')}（第 ${e.iter}/${o.nIters} 个）</div>`;
    const s0 = e.sims[0];
    h = `<div class="ft">② 脑内模拟 ${e.sims.length} 次</div>
      <div class="fm">${tex(`r_1 = 1 - \\frac{d}{d_0} = 1 - \\frac{${s0.success ? 0 : fmt(s0.minD, 0)}}{${fmt(d0, 0)}} = \\mathbf{${fmt(e.rs[0])}}`)}　<span class="dim">4 次的平均就是 ${tex('\\hat r')}</span></div>${rBars(e)}${verdict}`;
  } else if (e.type === 'act') {
    h = `<div class="ft">③ 真放：${tname(e.a.tool)} @ ${P2(e.a.pos)}</div><p class="small">${e.why === 'threshold' ? '模拟奖励过了阈值。' : e.why === 'best' ? '想满了，取模拟奖励最高、还没试过的那个。' : '没有模拟器，想到就放。'}真实世界 = 同一个引擎、不加噪声。</p>`;
  } else if (e.type === 'outcome') {
    h = e.success ? `<div class="ft status win" style="text-align:left">③ 真实结果：成功！</div>`
      : `<div class="ft">③ 真实结果：没成</div><div class="fm">${tex(`r = 1 - \\frac{${fmt(e.real.minD, 0)}}{${fmt(d0, 0)}} = \\mathbf{${fmt(e.r)}}`)}</div><p class="small dim">黑色实线 = 真实轨迹。</p>`;
    startAnim(e.a);
  } else if (e.type === 'update') {
    if (e.skipped) h = `<div class="ft">④ 更新：跳过</div><p class="small">「更新」已关（No Updating），下次仍从先验重新想。</p>`;
    else {
      const i = toolIdx(e.a.tool), a0 = SP.prevPol || e.policy, g0 = a0.g[i], g1 = e.policy.g[i], step = Math.max(-1, Math.min(1, o.alpha * o.gain * e.r));
      h = `<div class="ft">④ 更新 π（r ${e.from === 'world' ? '来自真放' : '来自模拟'} = ${fmt(e.r)}）</div>
        <div class="fm">${tex('\\theta \\leftarrow \\theta + \\alpha\\, r\\, \\nabla_\\theta \\log \\pi_\\theta(a)')}<br>步长 ${tex(`\\alpha \\cdot ${o.gain} \\cdot r = ${o.alpha} \\cdot ${o.gain} \\cdot (${fmt(e.r)}) = \\mathbf{${fmt(step)}}`)}</div>
        <div class="fm">${tex(`\\mu_{\\text{${e.a.tool}}}: ${P2([g0.mx, g0.my])} \\to \\mathbf{${P2([g1.mx, g1.my])}}`)}<br>${tex(`P(\\text{${e.a.tool}}): ${fmt(a0.p[i])} \\to \\mathbf{${fmt(e.policy.p[i])}}`)}</div>
        <p class="small dim">${e.r >= 0 ? '奖励为正：椭圆朝这个点挪' : '奖励为负：椭圆被推开'}（画布箭头）。</p>`;
      if (e.cfs && e.cfs.length) h += `<p class="small">同一位置换成 ${e.cfs.map(c => `${tname(c.tool)} ${tex('\\hat r = ' + fmt(c.rhat))}`).join('、')}，一起更新（反事实）。</p>`;
    }
  }
  $('sp-read').innerHTML = h;
  renderPolicy(e.policy); if (!SP.anim) renderSp();
}

function startAnim(a) {
  const wd = clone(SP.lvl.world);
  wd.objects.PLACED = { type: 'Compound', color: 'blue', density: 1, polys: SP.lvl.tools[a.tool].map(p => p.map(q => [q[0] + a.pos[0], q[1] + a.pos[1]])) };
  SP.anim = { w: PG.loadFromDict(wd), t: 0 };
}
function frame() {
  if (VT.tab !== 'ssup' || !SP.anim) return;
  const A = SP.anim; A.w.step(3 / 60); A.t += 3 / 60; A.w.draw($('sp-canvas'));
  overlay($('sp-canvas').getContext('2d'), true);
  if (A.w.checkEnd() || A.t >= 20) { SP.anim = null; setTimeout(renderSp, 250); }
}
function ellipse(ctx, x, y, rx, ry, col, alpha, lw) { ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(x, W - y, Math.max(rx, 1), Math.max(ry, 1), 0, 0, 7); ctx.stroke(); ctx.restore(); }
function drawTool(ctx, tool, pos, col, fill) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.fillStyle = fill || 'transparent';
  for (const p of SP.lvl.tools[tool]) { ctx.beginPath(); p.forEach((q, j) => ctx[j ? 'lineTo' : 'moveTo'](pos[0] + q[0], W - (pos[1] + q[1]))); ctx.closePath(); if (fill) ctx.fill(); ctx.stroke(); } ctx.restore(); }
function traj(ctx, tr, col, dash, lw) { if (!tr) return; const n = tr[0].length; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.setLineDash(dash || []);
  for (let o = 0; o < n; o++) { ctx.beginPath(); tr.forEach((f, i) => ctx[i ? 'lineTo' : 'moveTo'](f[o][0], W - f[o][1])); ctx.stroke(); } ctx.restore(); }
function line(ctx, x1, y1, x2, y2, col, dash, lw) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.moveTo(x1, W - y1); ctx.lineTo(x2, W - y2); ctx.stroke(); ctx.restore(); }
function arrowTo(ctx, x1, y1, x2, y2, col) { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) return; line(ctx, x1, y1, x2, y2, col, null, 3);
  const ang = Math.atan2(-(y2 - y1), x2 - x1); ctx.save(); ctx.fillStyle = col; ctx.translate(x2, W - y2); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -5); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill(); ctx.restore(); }
function label(ctx, x, y, t) { ctx.save(); ctx.font = '600 13px system-ui'; const w = ctx.measureText(t).width + 10;
  ctx.fillStyle = '#000c'; ctx.fillRect(x, W - y - 17, w, 20); ctx.fillStyle = '#fff'; ctx.fillText(t, x + 5, W - y - 2); ctx.restore(); }
function renderSp() { if (!SP.lvl) return; const cv = $('sp-canvas'); SP.base.draw(cv); overlay(cv.getContext('2d'), false); }
function overlay(ctx, animating) {
  const e = SP.ev, pol = e && e.policy;
  if (SP.priorDots) { ctx.save(); for (const d of SP.priorDots) { ctx.fillStyle = TOOL_COL[toolIdx(d.tool)]; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(d.pos[0], W - d.pos[1], 3, 0, 7); ctx.fill(); } ctx.restore(); }
  if (pol && SP.opts.useUpdate) pol.g.forEach((g, i) => {
    const col = TOOL_COL[i], a = .35 + .6 * pol.p[i];
    ellipse(ctx, g.mx, g.my, g.sx, g.sy, col, a, 2); ellipse(ctx, g.mx, g.my, 2 * g.sx, 2 * g.sy, col, a * .5, 1.2);
    ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(g.mx, W - g.my, 4, 0, 7); ctx.fill(); ctx.restore(); });
  for (const m of SP.imagined) { ctx.save(); const v = Math.max(0, Math.min(1, m.r));
    ctx.fillStyle = `rgb(${Math.round(150 - 120 * v)},${Math.round(150 + 40 * v)},${Math.round(150 - 90 * v)})`; ctx.globalAlpha = .85;
    ctx.beginPath(); ctx.arc(m.a.pos[0], W - m.a.pos[1], 3.5, 0, 7); ctx.fill(); ctx.restore(); }
  SP.tried.forEach((t, i) => { ctx.save(); ctx.strokeStyle = t.ok ? '#1a8a3a' : '#222'; ctx.lineWidth = 2.5; const x = t.a.pos[0], y = W - t.a.pos[1];
    ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.font = 'bold 13px system-ui'; ctx.fillText(String(i + 1), x + 8, y - 6); ctx.restore(); });
  let leg = '';
  const tc = t => TOOL_COL[toolIdx(t)];
  if (e && !animating) {
    if (e.type === 'sample') {
      const p = e.a.pos;
      if (e.from === 'policy') { const g = e.policy.g[toolIdx(e.a.tool)]; line(ctx, g.mx, g.my, p[0], p[1], tc(e.a.tool), [6, 4], 2); label(ctx, (g.mx + p[0]) / 2 + 6, (g.my + p[1]) / 2, '从 π 采样'); leg = '虚线：从这个工具的高斯中心采出这个点'; }
      else if (e.a.obj) { const bb = SSUP.bboxOf(SP.lvl.world.objects[e.a.obj]);
        ctx.save(); ctx.strokeStyle = '#7b5bd6'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(bb.l - 4, W - bb.t - 4, bb.r - bb.l + 8, bb.t - bb.b + 8); ctx.restore();
        line(ctx, bb.cx, bb.cy, p[0], p[1], '#7b5bd6', [3, 4], 1.5); label(ctx, bb.l, bb.t + 26, '先验：围绕 ' + e.a.obj); leg = '紫色虚框：先验这次选中的物体'; }
      drawTool(ctx, e.a.tool, p, tc(e.a.tool));
    }
    if (e.type === 'act') drawTool(ctx, e.a.tool, e.a.pos, tc(e.a.tool), 'rgba(43,79,216,.35)');
    if (e.type === 'simulate') { drawTool(ctx, e.a.tool, e.a.pos, tc(e.a.tool));
      if (!e._real) e._real = SP.game.simulate(e.a.tool, e.a.pos, null, null);
      traj(ctx, e._real.traj, '#222', null, 2.5);
      e.sims.forEach(s => traj(ctx, s.traj, '#d6402e', [6, 4], 2));
      leg = '<b>脑内 vs 真实</b>：红虚线 = 脑内 ' + e.sims.length + ' 次（每次碰撞方向 ±σφ、弹性 ±σe）；黑实线 = 同一动作在真实引擎里（仅供对照，模型看不到）。分叉只来自碰撞噪声。'; }
    if (e.type === 'outcome') { drawTool(ctx, e.a.tool, e.a.pos, '#2b4fd8', 'rgba(43,79,216,.35)'); if (e.real) traj(ctx, e.real.traj, '#222', null, 2.5); }
    if (e.type === 'update' && !e.skipped && SP.prevPol) { const i = toolIdx(e.a.tool), g0 = SP.prevPol.g[i], g1 = e.policy.g[i];
      line(ctx, g1.mx, g1.my, e.a.pos[0], e.a.pos[1], '#888', [2, 4], 1.2);
      arrowTo(ctx, g0.mx, g0.my, g1.mx, g1.my, TOOL_COL[i]); leg = '箭头：这个工具的高斯中心挪动的方向和距离'; }
  }
  $('sp-legend').innerHTML = SP.lvl.toolNames.map((t, i) => `<span style="background:${TOOL_COL[i]}"></span>${t}`).join('') +
    '<span style="background:#4a9"></span>想过的点（越绿 ' + tex('\\hat r') + ' 越高）　× 真放过' + (leg ? `<br>${leg}` : '');
}
function renderPolicy(pol) {
  if (!pol) { $('sp-pol').innerHTML = ''; return; }
  const names = SP.lvl.toolNames;
  $('sp-pol').innerHTML = (SP.opts.useUpdate ? '' : '<p class="small dim">「更新」已关：π 不变。</p>') +
    pol.p.map((p, i) => `<div class="pbar"><span style="width:34px">${names[i]}</span><i style="width:${Math.max(2, Math.round(p * 60))}px;background:${TOOL_COL[i]}"></i><span class="mono">${fmt(p)}</span><span class="dim mono" style="font-size:11.5px">μ(${Math.round(pol.g[i].mx)},${Math.round(pol.g[i].my)}) σ(${Math.round(pol.g[i].sx)},${Math.round(pol.g[i].sy)})</span></div>`).join('');
}
function showPriorDots() {
  const g = new SSUP.Game(SP.lvl, PG, NoisyPG), rng = SSUP.makeRng(SP.seed + 77), dots = [];
  for (let i = 0; i < 300; i++) { const a = SSUP.samplePrior(g, rng, runOpts()); if (a) dots.push(a); }
  SP.priorDots = dots; renderSp();
  $('sp-legend').innerHTML += `<br><b>已撒 ${dots.length} 个开局样本</b>（点「重来」清除）`;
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
  const el = $('sp-dumb'); el.innerHTML = legendHtml([[HUMAN_COL, '人类（94 人）'], [META.ssup.col, 'SSUP（作者 250 次运行）']]) + svgWrap(w, h, s);
  el.querySelectorAll('.lv').forEach(g => { const n = g.dataset.n;
    g.onmousemove = ev => showTip(el, `<b>${nice(n)}</b><br>人类 ${fmt(S.human[n].att, 1)} 次 · 解出 ${Math.round(S.human[n].acc * 100)}%<br>SSUP ${fmt(S.models.ssup[n].att, 1)} 次 · 解出 ${Math.round(S.models.ssup[n].acc * 100)}%${PLAYABLE.includes(n) ? '<br><span class="dim">点击在演示里加载</span>' : '<br><span class="dim">关卡文件未公开</span>'}`, ev);
    g.onmouseleave = () => hideTip(el);
    g.onclick = () => { if (!PLAYABLE.includes(n)) return; SP.level = n; $('sp-level').value = n; spReset(); $('sp-level').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
}

// 追问 1: first-try success by source. "本页先验" = 150 prior samples per level tried in the real engine (prior_q.cjs).
const OUR_PRIOR_FIRST = { Basic: .13, Bridge: .02, Catapult: 0, Chaining: 0, Falling_A: .34, Falling_B: 0, Gap: .15, Launch_A: 0, Launch_B: 0,
  Prevention_A: .05, Prevention_B: .04, SeeSaw: .03, Shafts_A: .55, Shafts_B: .26, Table_A: .01, Table_B: 0, Unbox: .25, Unsupport: .01 };
function drawFirstTry(M) {
  const S = M.sets.orig, L = Object.keys(OUR_PRIOR_FIRST);
  const SRC = [
    { k: 'guess', label: '瞎猜', col: META.guess.col, v: n => S.models.guess[n].cum[0] },
    { k: 'ours', label: '本页按 SI 文字实现的先验', col: META.ssup.col, ring: 1, v: n => OUR_PRIOR_FIRST[n] },
    { k: 'auth', label: '作者的开局（No Simulation 第一次）', col: META.nosim.col, v: n => S.models.nosim[n].cum[0] },
    { k: 'hum', label: '人类的第一次', col: HUMAN_COL, v: n => S.human[n].cum[0] },
  ];
  const mean = f => L.reduce((s, n) => s + f(n), 0) / L.length;
  $('sp-ftstats').innerHTML = SRC.map(sr => `<div class="stat"><b>${Math.round(mean(sr.v) * 100)}%</b><span style="color:${sr.col}">${sr.ring ? '○' : '●'}</span> ${esc(sr.label)}</div>`).join('');
  const rows = L.slice().sort((a, b) => S.human[b].cum[0] - S.human[a].cum[0]);
  const w = 640, rowH = 17, h = 40 + rows.length * rowH;
  const a = axes({ w, h, m: { l: 104, r: 16, t: 6, b: 32 }, x: [0, 1], y: [0, rows.length], xt: [0, .25, .5, .75, 1], xf: v => Math.round(v * 100) + '%', xl: '第一次放置就成功的比例（18 个可玩关，按人类排序）' });
  let s = a.s;
  rows.forEach((n, i) => { const y = 6 + i * rowH + rowH / 2, vals = SRC.map(sr => sr.v(n));
    s += `<g class="lv" data-n="${n}"><rect x="0" y="${y - rowH / 2}" width="${w}" height="${rowH}" fill="transparent"/>
      <text x="${a.X(0) - 8}" y="${y + 4}" fill="#efefef" font-size="11.5" text-anchor="end">${nice(n)}</text>
      <line x1="${a.X(Math.min(...vals))}" x2="${a.X(Math.max(...vals))}" y1="${y}" y2="${y}" stroke="#ffffff30" stroke-width="2"/>` +
      SRC.map((sr, j) => sr.ring ? `<circle cx="${a.X(vals[j])}" cy="${y}" r="4.5" fill="#111" stroke="${sr.col}" stroke-width="2"/>`
        : `<circle cx="${a.X(vals[j])}" cy="${y}" r="4.5" fill="${sr.col}" stroke="#111" stroke-width="1.5"/>`).join('') + '</g>'; });
  const el = $('sp-first'); el.innerHTML = legendHtml(SRC.map(sr => [sr.col, sr.label, sr.ring])) + svgWrap(w, h, s);
  el.querySelectorAll('.lv').forEach(g => { const n = g.dataset.n;
    g.onmousemove = ev => showTip(el, `<b>${nice(n)}</b><br>` + SRC.map(sr => `<span style="color:${sr.col}">${sr.ring ? '○' : '●'}</span> ${esc(sr.label)}：${Math.round(sr.v(n) * 100)}%`).join('<br>'), ev);
    g.onmouseleave = () => hideTip(el); });
}

// 追问 2: collision noise (noise.cjs: borrowed opening, σφ = σe = σ, 18 levels × 8 runs)
const NOISE = [{ s: '0', lab: '0（脑内 = 真实）', acc: .88, first: .44, att: 3.79, ab: .198 },
  { s: '0.1', lab: '0.1（论文默认）', acc: .80, first: .33, att: 4.19, ab: .150 },
  { s: '0.4', lab: '0.4', acc: .81, first: .34, att: 4.31, ab: .175 }];
function noiseBars(el, key, title, dom, ref, best) {
  const w = 300, h = 210, a = axes({ w, h, m: { l: 38, r: 10, t: 26, b: 34 }, x: [0, 3], y: dom, fs: 10,
    yt: [dom[0], (dom[0] + dom[1]) / 2, dom[1]], yf: key === 'acc' ? (v => Math.round(v * 100) + '%') : (v => v.toFixed(2)), xl: '碰撞噪声 σφ = σe' });
  let s = a.s + `<text x="${w / 2}" y="12" fill="#efefef" font-size="12" font-weight="600" text-anchor="middle">${title}</text>`;
  const bw = (a.X(1) - a.X(0)) * .5;
  NOISE.forEach((d, i) => { const x = a.X(i + .5) - bw / 2, y = a.Y(d[key]), hl = i === best;
    s += `<rect class="nb" data-i="${i}" x="${x}" y="${y}" width="${bw}" height="${a.Y(dom[0]) - y}" rx="4" fill="${META.ssup.col}" opacity="${hl ? 1 : .45}"/>
      <text x="${x + bw / 2}" y="${y - 5}" fill="#efefef" font-size="11" text-anchor="middle" ${hl ? 'font-weight="700"' : ''}>${key === 'acc' ? Math.round(d[key] * 100) + '%' : d[key].toFixed(3)}</text>
      <text x="${x + bw / 2}" y="${h - 22}" fill="${TXT}" font-size="10" text-anchor="middle">${d.s}</text>`; });
  if (ref) s += `<line x1="${a.X(0)}" x2="${a.X(3)}" y1="${a.Y(ref[0])}" y2="${a.Y(ref[0])}" stroke="${HUMAN_COL}" stroke-dasharray="4 3"/>`;
  el.innerHTML = svgWrap(w, h, s);
  el.querySelectorAll('.nb').forEach(r => { const d = NOISE[+r.dataset.i];
    r.onmousemove = ev => showTip(el, `<b>σ = ${d.lab}</b><br>解出 ${Math.round(d.acc * 100)}% · 平均 ${d.att} 次<br>第一次就成功 ${Math.round(d.first * 100)}%<br>ABCS（和人比）${d.ab}`, ev);
    r.onmouseleave = () => hideTip(el); });
}
function drawNoise() {
  noiseBars($('sp-noise-acc'), 'acc', '解出比例（虚线 = 人类 81%）', [0, 1], [.81], 0);
  noiseBars($('sp-noise-ab'), 'ab', 'ABCS（越低越像人）', [0, .2], null, 1);
}

// batch runs
function startBatch() {
  const N = 20, res = [], opts = runOpts(); let i = 0, gen = null;
  SP.batch = { stop: false }; $('sp-batch').disabled = true; $('sp-bstop').disabled = false;
  const tick = () => {
    if (SP.batch.stop) return finish();
    const t0 = performance.now();
    while (performance.now() - t0 < 35) {
      if (!gen) gen = SSUP.run(SP.lvl, PG, NoisyPG, Object.assign({}, opts, { seed: 1000 + i }));
      const r = gen.next();
      if (r.done || r.value.type === 'done') { const v = r.value; res.push(v.success ? v.nActions : null); gen = null; i++;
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
  series.push({ label: '本页：' + compName(opts), col: META.ssup.col, cum, dash: '5 4' });
  cumChart($('sp-bchart'), series, null);
  const acc = res.filter(x => x !== null).length / n, att = res.reduce((s, x) => s + (x === null ? 10 : x), 0) / n;
  $('sp-bprog').innerHTML = `本页 ${n} 遍：解出 ${Math.round(acc * 100)}%，平均 ${fmt(att, 1)} 次` +
    (S.models.ssup[SP.level] ? `　｜　作者：${Math.round(S.models.ssup[SP.level].acc * 100)}%，${fmt(S.models.ssup[SP.level].att, 1)} 次` : '') +
    (S.human[SP.level] ? `　｜　人类：${Math.round(S.human[SP.level].acc * 100)}%，${fmt(S.human[SP.level].att, 1)} 次` : '');
}

// ======================================================================
// ⑤ model comparison
// ======================================================================
const MS = { set: 'orig', focus: 'ssup', level: 'ALL', sk: 'att', pk: 'first', started: false };
const LEARN = { ssup: '学：动作策略', noprior: '学：动作策略', nosim: '学：只靠真放', noupd: '不学', param: '学：物理参数', dqn: '离线训练 + 学策略', guess: '不学' };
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
  ensureModels().then(() => {
    $('m-set').onclick = e => { const b = e.target.closest('button'); if (!b) return; MS.set = b.dataset.s; MS.level = 'ALL';
      for (const x of $('m-set').children) x.classList.toggle('on', x === b); renderModels(); };
    $('m-tiles').onclick = e => { const t = e.target.closest('.tile[data-m]'); if (!t) return; MS.focus = t.dataset.m; renderModels(); };
    $('m-level').onchange = () => { MS.level = $('m-level').value; renderCum(); renderScatter(); renderPlace(); };
    $('m-sk').onclick = e => { const b = e.target.closest('button'); if (!b) return; MS.sk = b.dataset.k; for (const x of $('m-sk').children) x.classList.toggle('on', x === b); renderScatter(); };
    $('m-plk').onclick = e => { const b = e.target.closest('button'); if (!b) return; MS.pk = b.dataset.k; for (const x of $('m-plk').children) x.classList.toggle('on', x === b); renderPlace(); };
    renderCards(); renderModels();
  });
}
function renderModels() {
  const S = setData(), H = summary(S, 'human'), maxAb = .45;
  const pip = (v, l) => `<i class="${v === 1 ? 'on' : ''}">${v === 1 || v === 0 ? l : v}</i>`;
  let h = `<div class="tile hum" title="论文：${MS.set === 'orig' ? '4.48 次 / 0.81' : '5.57 次 / 0.74'}"><div class="tn"><span class="sw" style="background:${HUMAN_COL}"></span>人类</div>
    <div class="pips dim">${MS.set === 'orig' ? '94 人 × 14 关' : '50 人 × 10 关'}</div><div class="tv">—</div><div class="bar"></div>${fmt(H.att)} 次 · ${Math.round(H.acc * 100)}%</div>`;
  for (const k of ORDER) { const m = META[k], s = summary(S, k), p = m.paper[MS.set];
    h += `<div class="tile ${k === MS.focus ? 'on' : ''}" data-m="${k}" title="论文：${p[0]} 次 / ${p[1]} / ABCS ${p[2]}">
      <div class="tn"><span class="sw" style="background:${m.col}"></span>${m.label}</div>
      <div class="pips">${pip(m.prior, '先验')}${pip(m.sim, '模拟')}${pip(m.upd, '更新')}</div>
      <div class="tv">${fmt(s.ab, 3)} <span class="small dim" style="font-weight:400">ABCS</span></div>
      <div class="bar"><i style="width:${Math.min(100, s.ab / maxAb * 100)}%;background:${m.col}"></i></div>
      ${fmt(s.att)} 次 · ${Math.round(s.acc * 100)}% · ${LEARN[k]}</div>`; }
  $('m-tiles').innerHTML = h;
  const m = META[MS.focus];
  $('m-detail').innerHTML = `<b><span class="sw" style="background:${m.col}"></span>${m.label}</b>　${m.desc}` +
    (m.extra ? `<details style="margin-top:4px"><summary class="dim" style="cursor:pointer">具体怎么做的</summary>${m.extra}</details>` : '');
  $('m-level').innerHTML = `<option value="ALL">全部 ${S.levels.length} 关平均</option>` + S.levels.map(n => `<option value="${n}">${nice(n)}</option>`).join('');
  $('m-level').value = MS.level;
  renderCum(); renderScatter(); renderPlace();
}
function renderCum() {
  const S = setData(), L = summary(S, 'human').L, lv = MS.level, f = MS.focus;
  const get = src => lv === 'ALL' ? avgCum(S, src, L.filter(n => src[n])) : (src[lv] ? src[lv].cum : null);
  const hc = get(S.human), fc = get(S.models[f]), series = [{ label: '人类', col: HUMAN_COL, cum: hc, width: 2.5 }];
  if (f !== 'ssup') { const sc = get(S.models.ssup); if (sc) series.push({ label: 'SSUP', col: META.ssup.col, cum: sc, width: 1.3, dash: '3 3' }); }
  if (fc) series.push({ label: META[f].label, col: META[f].col, cum: fc });
  cumChart($('m-cum'), series, fc ? { a: hc, b: fc, col: META[f].col } : null,
    { small: true, tipExtra: k => fc ? `<br><span class="dim">|H − M| = ${fmt(Math.abs(hc[k - 1] - fc[k - 1]))}</span>` : '' });
  if (!fc) { $('m-abcs').innerHTML = '这一关没有该模型的数据'; return; }
  const per = lv === 'ALL' ? L.filter(n => S.models[f][n]).map(n => abcs1(S.human[n].cum, S.models[f][n].cum)) : [abcs1(hc, fc)];
  $('m-abcs').innerHTML = `${tex(`\\mathrm{ABCS} = \\tfrac{1}{10} \\textstyle\\sum_k |H(k) - M(k)| = \\mathbf{${fmt(per.reduce((s, x) => s + x, 0) / per.length, 3)}}`)}<br>${lv === 'ALL' ? '<span class="dim">各关先算再平均；</span>' : ''}<span class="dim">阴影面积，0 = 完全重合</span>`;
}
function renderScatter() {
  const S = setData(), k = MS.sk, src = S.models[MS.focus], L = S.levels.filter(n => S.human[n] && src[n]);
  const hx = L.map(n => S.human[n][k]), my = L.map(n => src[n][k]);
  const dom = k === 'att' ? [0, 10] : [0, 1], tf = k === 'att' ? (v => v) : (v => Math.round(v * 100) + '%');
  const ticks = k === 'att' ? [0, 5, 10] : [0, .5, 1];
  const w = 290, h = 260, a = axes({ w, h, m: { l: 38, r: 10, t: 8, b: 32 }, x: dom, y: dom, xt: ticks, yt: ticks, xf: tf, yf: tf, fs: 10, xl: '人类', yl: META[MS.focus].label });
  let s = a.s + `<line x1="${a.X(dom[0])}" y1="${a.Y(dom[0])}" x2="${a.X(dom[1])}" y2="${a.Y(dom[1])}" stroke="#ffffff40" stroke-dasharray="4 4"/>`;
  L.forEach((n, i) => { const sel = n === MS.level;
    s += `<circle class="pt" data-i="${i}" cx="${a.X(hx[i])}" cy="${a.Y(my[i])}" r="${sel ? 7 : 5}" fill="${META[MS.focus].col}" stroke="${sel ? '#fff' : '#111'}" stroke-width="2" style="cursor:pointer"/>`; });
  const el = $('m-scatter'); el.innerHTML = svgWrap(w, h, s);
  el.querySelectorAll('.pt').forEach(c => { const i = +c.dataset.i, n = L[i];
    c.onmousemove = ev => showTip(el, `<b>${nice(n)}</b><br>人类 ${tf(+hx[i].toFixed(2))}<br>${esc(META[MS.focus].label)} ${tf(+my[i].toFixed(2))}<br><span class="dim">点击切到这一关</span>`, ev);
    c.onmouseleave = () => hideTip(el);
    c.onclick = () => { MS.level = n; $('m-level').value = n; renderCum(); renderScatter(); renderPlace(); }; });
  $('m-corr').innerHTML = `${tex(`r = \\mathbf{${fmt(corr(hx, my))}} \\qquad \\mathrm{RMSE} = \\mathbf{${fmt(rmse(hx, my), k === 'att' ? 2 : 3)}}`)}<br><span class="dim">每点一关，越贴虚线越像人</span>`;
}
function renderPlace() {
  const S = setData(), lv = MS.level === 'ALL' ? (MS.set === 'orig' ? 'Catapult' : 'Spiky') : MS.level;
  const cv = $('m-canvas'), ctx = cv.getContext('2d');
  if (!D.levels[lv]) { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, W); ctx.fillStyle = '#aaa'; ctx.font = '28px system-ui'; ctx.fillText(nice(lv) + '：关卡文件未公开', 40, 300); $('m-plegend').textContent = ''; return; }
  const lvl = D.levels[lv]; PG.loadFromDict(clone(lvl.world)).draw(cv);
  const src = S.models[MS.focus][lv], hum = S.human[lv];
  const off = document.createElement('canvas'); off.width = off.height = W; const o = off.getContext('2d');
  const pts = src ? src[MS.pk] : [];
  for (let i = 0; i < pts.length; i += 3) { const col = TOOL_COL[pts[i]], x = pts[i + 1], y = W - pts[i + 2];
    const g = o.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00'); o.fillStyle = g; o.fillRect(x - 26, y - 26, 52, 52); }
  ctx.drawImage(off, 0, 0);
  const hp = hum ? hum[MS.pk] : [];
  for (let i = 0; i < hp.length; i += 3) { ctx.beginPath(); ctx.arc(hp[i + 1], W - hp[i + 2], 5, 0, 7); ctx.strokeStyle = '#111'; ctx.lineWidth = 2.2; ctx.stroke(); }
  $('m-plegend').innerHTML = `<b>${nice(lv)}</b>${MS.level === 'ALL' ? '（示例关）' : ''}　${lvl.toolNames.map((t, i) => `<span style="background:${TOOL_COL[i]}"></span>${t}`).join('')}<span style="border:2px solid #aaa;background:transparent"></span>人类 ${hp.length / 3} 次` +
    (MS.focus === 'guess' ? '<br>瞎猜只有成功率，没有逐次放置数据' : '');
}
function renderCards() {
  $('m-cards').innerHTML = `
  <div class="box small"><b>计数口径</b><br>人类按 SI §1B：前 120 秒内、某次放置"20 秒内会成功"就算解出。模型最多放 10 次，未解出记 10 次（瞎猜按 E[min(K, 11)]，这样才能复现表 S2 的 8.88）。先对每关平均，再对关卡平均。</div>
  <div class="box small"><b>显著性检验</b><br>把完整 SSUP 跑两遍，算两遍之间的 ABCS 差，bootstrap 1 万次得到"自己和自己比"的零分布；其他模型落在零分布之外就显著。主实验所有对照都 p &lt; 0.0001；验证实验中 No Updating（p = 0.055）和 Parameter Tuning（p = 0.346）不显著。</div>
  <div class="box small"><b>放置似然（KDE + 噪声上限）</b> <span class="tag si">SI §6C</span><br>${tex('L = \\sum_a \\log\\big[(1-g)\\,\\mathrm{KDE}_h(a) + g / |A|\\big]', 1)}<br>h 和 g 在主实验第一次放置上拟合后原样沿用。噪声上限 = 用其他被试的放置（留一法）预测这个被试。结论：只有 DQN 显著更差，所有模型都没到噪声上限（图 S8）。</div>
  <div class="box small"><b>配对关卡可混淆度</b> <span class="tag si">表 S1</span><br>${tex('c = p(A_i = A \\mid A_{-i}, B)', 1)}<br>这个人的第一次放置更像 A 关其他人还是 B 关的人。&gt; 0.5 说明两关引出了不同动作。人类 Shafts 0.72、Launch 0.61；SSUP 6 对都分得开（Falling 0.92）；DQN 全部 ≈ 0.5。</div>`;
}

// ---------- hooks ----------
window.VT_onTab = t => { VT.tab = t; if (t === 'ssup') initSsupTab(); if (t === 'models') initModelsTab(); };
(function loop() { frame(); requestAnimationFrame(loop); })();
document.querySelectorAll('.tex').forEach(el => { el.innerHTML = tex(el.textContent, el.dataset.d); });
const cur = ['ssup', 'models'].find(t => !$('t-' + t).hidden); if (cur) window.VT_onTab(cur);  // tab opened before this script loaded
})();
