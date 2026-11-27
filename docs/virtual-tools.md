# 虚拟工具游戏（Virtual Tools）

页面 `demos/virtual-tools.html`，首页「交互试玩」有入口。五个标签页：实验流程 / 当一次被试 / 关卡与数据 / SSUP 怎么想 / 模型对比与指标。纯静态，不上传任何数据；
「关卡与数据」里自己的放置记录存在浏览器 localStorage（`vt-mine`），被试模式的记录只在内存里，结束时可下载 CSV。

## 来源

- 论文：Allen, Smith & Tenenbaum (2020) PNAS 117(47):29302；流程依据 SI Appendix §1A–B。
- `demos/virtual-tools/engine.js`：作者仓库 k-r-allen/tool-games 里的 chipmunk.js（MIT）+ color-convert（MIT）+ PhysicsGaming（作者的 JS 世界，原实验所用引擎），用一个极简 require 垫片打成浏览器脚本。
- `demos/virtual-tools/data.js`：28 个正式关卡 JSON（Original 18 + Validation 10）、人类放置（主实验 94 人 + 验证实验 50 人）、SSUP 全模型放置，以及本页自建的游乐场和两个练习关。
- `engine.js` 里还打包了作者的 NoisyPG（碰撞方向/弹性噪声，SI 式 1），供 ④ 的脑内模拟使用。
- `demos/virtual-tools/models.js`：人类 + 7 个模型（SSUP、No Prior=`ablations_phys_mem`、No Simulation=`ablations_pri_mem`、No Updating=`ablations_pri_phys`、Parameter Tuning、DQN+Updating、Guessing）在主实验 20 关和验证实验 10 关上的累计解出曲线、平均尝试、正确率，以及每关最多 150 个首次/解开放置点。⑤ 打开时才加载。
- `demos/virtual-tools/ssup.js`：**本页按 SI §2 重写的 SSUP**（作者算法代码未公开），生成器逐步产出事件供 ④ 单步演示。先验的"截断到合法位置"按"落到放不下处就挪到最近可放的 y"实现；策略梯度用"往样本挪 min(1, 5αr)"的自然梯度形式。17 个可玩主关卡各跑 8 遍平均解出约 57%，作者 SSUP 约 77%；页面上已注明。
- `demos/virtual-tools/models-ui.js`：④⑤ 的界面代码。④ 用环形流程图做步进、每步一张代入真实数字的公式卡；"追问 1/2"两张图的数据写死在文件里：`OUR_PRIOR_FIRST` 来自 `play/prior_q.cjs`，`NOISE` 来自 `play/noise.cjs`（借作者开局，18 关 × 8 遍）。参数抽屉里的"借作者开局"走 `ssup.js` 的 `priorSamples` 选项（No Simulation 每次运行的第一次放置，含开局模拟，仅作诊断）。
- 作者仓库没有放许可证文件（引擎部分为 MIT）。页面已注明来源并链接原仓库。

## 与原实验的差异

- 游乐场和两个练习关原件未公开，按 SI 的文字描述自己搭建，页面标注「本页还原」。练习关经引擎验证：不放工具解不开，直觉解法能解开。
- Towers A/B 与 FridgeMagnet 的关卡文件未公开，所以被试模式只有 13 个正式关卡（论文是 14 关）。
- 知情同意 / 人口学问卷论文未描述，不做。
- 公开 CSV 里 `Launch_A` / `Launch_B` 标签与关卡 JSON、论文图 2 对调（有斜坡的是 A）。人类和 SSUP 数据都在构建时对调回来；对调后两关人类成功放置 74/74 复现。
- 模型数据同样有 Launch 标签对调（含 `guessing_stats.csv`，引擎验证过），构建时一并对调；`UnSupport` 统一成 `Unsupport`；`altmod_param_learn.csv` 里有几行损坏数据被过滤。
- 指标口径：模型未解出记 10 次；人类按前 120 秒、`SuccessPlace`，不设 10 次上限；Guessing 用 E[min(K,11)]。这样 7 个模型的平均尝试与正确率、正确率 RMSE 与表 S2/S3 逐位一致；人类平均尝试 4.38（论文 4.48）；ABCS 按 SI 文字定义复算，两端排序一致、中间四个模型略有出入。
- `SuccessPlace` 按 SI §1B 口径：放下时后台模拟 20 秒判定，提前重置也算成功。

## 重新生成

源码与构建脚本在 `~/Projects/tool-games-src/`（不在本仓库）：

```bash
cd ~/Projects/tool-games-src/play
python3 build_practice.py practice.json
node build.mjs ../tool-games ~/Projects/george-wyy.github.io/demos/virtual-tools/engine.js
python3 build_data.py ../tool-games ~/Projects/george-wyy.github.io/demos/virtual-tools/data.js
python3 build_models.py ../tool-games ~/Projects/george-wyy.github.io/demos/virtual-tools/models.js   # 会打印表 S2 式核对
cp ssup.js models-ui.js ~/Projects/george-wyy.github.io/demos/virtual-tools/
node test_ssup.cjs Bridge,Falling_A 10          # 复现 SSUP 的逐关成绩
```

## 本地验证

```bash
node scripts/tests/virtual-tools.test.mjs
```

检查：打包引擎能复现人类成功放置（>95%）、练习关可解性、Launch 数据对齐、关卡抽取用到的关卡都存在；7 个模型的平均尝试与正确率复现表 S2/S3；复现版 SSUP 能解 Falling_A。
