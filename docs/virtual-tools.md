# 虚拟工具游戏（Virtual Tools）

页面 `demos/virtual-tools.html`，首页「交互试玩」有入口。三个标签页：实验流程 / 当一次被试 / 关卡与数据。纯静态，不上传任何数据；
「关卡与数据」里自己的放置记录存在浏览器 localStorage（`vt-mine`），被试模式的记录只在内存里，结束时可下载 CSV。

## 来源

- 论文：Allen, Smith & Tenenbaum (2020) PNAS 117(47):29302；流程依据 SI Appendix §1A–B。
- `demos/virtual-tools/engine.js`：作者仓库 k-r-allen/tool-games 里的 chipmunk.js（MIT）+ color-convert（MIT）+ PhysicsGaming（作者的 JS 世界，原实验所用引擎），用一个极简 require 垫片打成浏览器脚本。
- `demos/virtual-tools/data.js`：28 个正式关卡 JSON（Original 18 + Validation 10）、人类放置（主实验 94 人 + 验证实验 50 人）、SSUP 全模型放置，以及本页自建的游乐场和两个练习关。
- 作者仓库没有放许可证文件（引擎部分为 MIT）。页面已注明来源并链接原仓库。

## 与原实验的差异

- 游乐场和两个练习关原件未公开，按 SI 的文字描述自己搭建，页面标注「本页还原」。练习关经引擎验证：不放工具解不开，直觉解法能解开。
- Towers A/B 与 FridgeMagnet 的关卡文件未公开，所以被试模式只有 13 个正式关卡（论文是 14 关）。
- 知情同意 / 人口学问卷论文未描述，不做。
- 公开 CSV 里 `Launch_A` / `Launch_B` 标签与关卡 JSON、论文图 2 对调（有斜坡的是 A）。人类和 SSUP 数据都在构建时对调回来；对调后两关人类成功放置 74/74 复现。
- `SuccessPlace` 按 SI §1B 口径：放下时后台模拟 20 秒判定，提前重置也算成功。

## 重新生成

源码与构建脚本在 `~/Projects/tool-games-src/`（不在本仓库）：

```bash
cd ~/Projects/tool-games-src/play
python3 build_practice.py practice.json
node build.mjs ../tool-games ~/Projects/george-wyy.github.io/demos/virtual-tools/engine.js
python3 build_data.py ../tool-games ~/Projects/george-wyy.github.io/demos/virtual-tools/data.js
```

## 本地验证

```bash
node scripts/tests/virtual-tools.test.mjs
```

检查：打包引擎能复现人类成功放置（>95%）、练习关可解性、Launch 数据对齐、关卡抽取用到的关卡都存在。
