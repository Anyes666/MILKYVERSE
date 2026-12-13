# 溪岸与三处瀑布出水口 · 2026-12-13

原河面在中心线两侧各 5.7 米处截断。西侧漫滩比河面低，能从岸边看到水面断边。北侧支流在汇入主河时露出矩形末端，水面还盖住了踏石。现已按地表高度收边，花灯、漩涡、船和角色沿用原规则坐标。

| 视角 | 修改前 | 修改后 |
| --- | --- | --- |
| 村口起航 | [旧岸](../../verification/valley/echo-3/riverside/before/desktop-high/start.jpg) | [新岸](../../verification/valley/echo-3/riverside/after/desktop-high/start.jpg) |
| 首段航道 | [旧岸](../../verification/valley/echo-3/riverside/before/desktop-high/bench-end.jpg) | [新岸](../../verification/valley/echo-3/riverside/after/desktop-high/bench-end.jpg) |
| 西侧低岸 | [旧岸](../../verification/valley/echo-3/riverside/before/desktop-high/west.jpg) | [新岸](../../verification/valley/echo-3/riverside/after/desktop-high/west.jpg) |
| 磨坊与引水碗 | [旧支流](../../verification/valley/echo-3/riverside/outlets-before/desktop-high/mill.jpg) | [收边后](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/mill.jpg) |
| 村北汇水处 | [旧支流](../../verification/valley/echo-3/riverside/outlets-before/desktop-high/mouth.jpg) | [收边后](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/mouth.jpg) |
| 北桥钓鱼 | [旧支流](../../verification/valley/echo-3/riverside/outlets-before/desktop-high/outlet-cast.jpg) | [收边后](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/outlet-cast.jpg) |

## 编辑与性能

- [riverside.ts](../../valley/src/riverside.ts) 中的 `bank` 控制两岸起伏，`surface` 保留中心左右各 3.94 米的规则水位。浅水过渡区渐降至河床以下。原始高度场、通行、交互与实际船道没有改动。低洼处的水面随岸坡调整，是视觉近似。
- `riverGarden` 的种子为 761213。睡莲有叶盘、缺口、内外层花瓣和花心，岸边有香蒲、鸢尾和卵石。沿河每 32 米合批，10 组共 51,590 个三角形。每组共用水材质，使用单通道 256 × 2048 接触阴影。没有给散布物添加碰撞体。
- [scenery.ts](../../valley/src/scenery.ts) 负责近岸反光、浅滩底色、间断泡沫和草叶摆动。低档在距镜头 39 米内显示岸边植被，其余画质为 76 米。离开溪谷时关闭远处批次。
- [waterfalls.ts](../../valley/src/waterfalls.ts) 调整三处潭面、出水口两侧和末端，让汇水处沉入主河，北支流从踏石下穿过。保持每处两个网格，未增加瀑布绘制批次。

## 实测

系统 Chrome 161、RTX 5060 Laptop，目标每秒 60 帧。每格为从村口上船开始的单次游戏内 10 秒采样，包含部分倒计时，自动漂流约 70 米，不操作敲碗。低档使用桌面触摸仿真，视口 844 × 390，内部绘制 625 × 288。

| 阶段 | 桌面高档 1280 × 720，平均帧率 / 第 95 百分位帧耗时 | 仿真低档，平均帧率 / 第 95 百分位帧耗时 |
| --- | --- | --- |
| [初始源码副本](../../verification/valley/echo-3/riverside/before/desktop-high/checks-preview-bench-banks.json) | 58.90 / 20.0 毫秒 | [59.14 / 19.9 毫秒](../../verification/valley/echo-3/riverside/before/touch-low/checks-bench.json) |
| [同副本替换溪岸](../../verification/valley/echo-3/riverside/after/desktop-high/checks-preview-bench-banks-regatta-fish.json) | 58.60 / 16.8 毫秒 | [59.20 / 20.0 毫秒](../../verification/valley/echo-3/riverside/after/touch-low/checks-bench.json) |
| [含支流与同期装备改动](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/checks-outlets-northwalk-bench.json) | 58.46 / 20.0 毫秒 | [58.70 / 20.0 毫秒](../../verification/valley/echo-3/riverside/outlets-after/touch-low/checks-preview-bench.json) |

每次采样均有 2 帧超过 50 毫秒。最后一次高、低档最长分别为 215.5 和 158.9 毫秒。单次短样本不足以证明性能变化或确定卡顿原因。没有在实体手机上测量。三阶段运行包的 SHA-256 摘要前缀依次为 `ef07a0a5f2e2`、`61157f2ba24e`、`33551353349b`，完整值见各记录的 `bundle`。

- 溪岸版键鼠和[后续触摸复测](../../verification/valley/echo-3/riverside/retest/touch-low/checks-bench-regatta.json)各往返一次，四趟均为 14 盏、14 次合拍、0 次漩涡失误，刷新后记录保留。键鼠完成营地钓鱼并读档。[步行检查](../../verification/valley/echo-3/riverside/retest/desktop-high/checks-crossings-casts.json)走过村口踏石和已修复的桥，在暖汤埠、北桥看到浮漂进入等待。使用独立检查点和脚本操作。
- 支流修复后重新[走过北侧踏石](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/crossing-outlet.jpg)，复查北桥浮漂和三处出水口。该修复后的完整往返由主程序整合时另测，本页只计入已完成的首段帧率采样。上游个别观察角度仍有[旧树枝遮挡](../../verification/valley/echo-3/riverside/outlets-after/desktop-high/upper.jpg)。
- [溪岸规则测试](../../verification/valley/echo-3/riverside/riverside.log)共 4 项通过。检查湿沙着色、水位、两侧边界、风摆余量、航标与钓位净空及重建一致性。[瀑布几何检查](../../verification/valley/echo-3/riverside/waterfalls.log)逐条取潭面和支流外缘，每边取 11 点，对照地面或主河解析水位。磨坊、村北、北桥三处分别为 890、902、1070 面，采样最小下沉量分别为 4.3、4.9、0.6 厘米。此检查不覆盖任意相机下的所有像素。

## 复现

在 `valley/` 使用项目依赖运行。浏览器脚本将当前源码构建到 `node_modules/.river-play/game/`，使用独立 Chrome 上下文和测试槽，临时监听本机 8767 端口，退出后停止服务。重新运行默认写入 `riverside/retest`。

```powershell
node --test tests/riverside.test.ts
node tests/waterfalls.mjs
python -B tests/riverside_browser.py --cases preview,bench,banks,regatta,fish,crossings,casts
python -B tests/riverside_browser.py --touch --cases bench,regatta
python -B tests/riverside_browser.py --cases outlets,northwalk,bench
```
