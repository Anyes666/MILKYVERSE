# 岩壁与瀑口

2026-12-13 从水帘邮路看，原来的灰色岩柱改成暖灰褐岩层。岩缝随岩面起伏，柱脚有湿苔、碎石和蕨叶，藤茎沿岩面向下。邮局仍从门洞正中可见。远处能辨认中间的出水凹口和两侧错落的岩顶。磨坊岩体偏暖，北桥岩体偏冷绿，风口和瞭望台保留醒目的金色抓点。

| 机位 | 对照 | 完成版 |
| --- | --- | --- |
| 邮路近景 | [接近洞口](../../verification/valley/echo-3/cliffs/before-desktop/post-approach.jpg) · [门洞内](../../verification/valley/echo-3/cliffs/before-desktop/post-under.jpg) | [接近洞口](../../verification/valley/echo-3/cliffs/final-desktop/post-approach.jpg) · [门洞内](../../verification/valley/echo-3/cliffs/final-desktop/post-under.jpg) |
| 邮路和瀑口远景 | [岩壁中段](../../verification/valley/echo-3/cliffs/before-desktop/post-crest.jpg) | [同机位](../../verification/valley/echo-3/cliffs/final-desktop/post-crest.jpg) · [西南坡望向瀑口](../../verification/valley/echo-3/cliffs/final-desktop/post-overview.jpg) |
| 磨坊和北桥 | [磨坊](../../verification/valley/echo-3/cliffs/before-desktop/mill.jpg) · [北桥](../../verification/valley/echo-3/cliffs/before-desktop/upper-falls.jpg) | [磨坊](../../verification/valley/echo-3/cliffs/final-desktop/mill.jpg) · [北桥](../../verification/valley/echo-3/cliffs/final-desktop/upper-falls.jpg) |
| 攀爬地标 | [风口](../../verification/valley/echo-3/cliffs/before-desktop/wind.jpg) · [瞭望台](../../verification/valley/echo-3/cliffs/before-desktop/lookout.jpg) | [风口](../../verification/valley/echo-3/cliffs/final-desktop/wind.jpg) · [瞭望台](../../verification/valley/echo-3/cliffs/final-desktop/lookout.jpg) |

## 实现与检查

- [岩壁网格](../../valley/src/cliffGeometry.ts) 从地图中已有的 45 处岩体按位置生成。岩层使用不同宽度的斜切面，受水区用顶点色表达湿痕，岩顶略向内收并做轻微错台。植被点在岩面三角形上插值。风口和瞭望台南侧收紧至抓点附近，保留规则定义的顶面标高。邮路柱体与高处横楣沿用原布局。
- [专用材质](../../valley/src/cliffView.ts) 共用现有日夜、远景空气透视和视线裁切。近处用三维采样补充小尺度石粒和断续浅色纹路，避开沿切线拉伸。岩体分 8 组，植物另各合一批。植物随画质在离玩家 34、55 或 78 米处关闭。模型、离线资源包、规则高度场与碰撞数据未修改。
- 全谷岩壁及附着植被共 65,776 个三角形。旧图鉴岩柱有 3,022 个三角形，按原 45 个实例计算共 135,990 个，减少约 52%。两值为几何总量。实际同屏绘制量受相机裁切、植物显示距离以及所在位置影响。
- [几何检查](../../verification/valley/echo-3/cliffs/geometry.log) 通过 3 项。验证重建一致、有限顶点与索引、地图数据未写入。从洞口中心沿路每 0.25 米抽样，脚底以上 0.15 至 2.40 米内最近侧方网格距中心 1.790 米。瞭望台和风口原有抓点中心至岩面的最大抽样距离分别为 0.095 米和 0.123 米。这里量的是取样截面上的中心距离。

## 浏览器复核

Windows 版 Chrome 161，英伟达 RTX 5060 Laptop，目标每秒 60 帧。用独立检查点装载奶蛙，再操作实际游戏控件。键鼠和触屏仿真各走一次邮路，均从南向北穿过门洞、走到邮局并进入第一张邮戳谜题。两端分别攀到风口 17.89 米和西岸瞭望台 7.647 米。开发工具未报网页运行或资源加载错误。触屏证据来自桌面模拟。 [键鼠状态和截图](../../verification/valley/echo-3/cliffs/final-desktop/checks.json) · [触屏状态和截图](../../verification/valley/echo-3/cliffs/final-touch/checks.json)

- [触屏低档洞口](../../verification/valley/echo-3/cliffs/final-touch/post-approach.jpg) · [触屏穿行](../../verification/valley/echo-3/cliffs/final-touch/post-walk-through.jpg) · [触屏风口抓点](../../verification/valley/echo-3/cliffs/final-touch/wind.jpg)
- [中档晚霞洞口](../../verification/valley/echo-3/cliffs/final-dusk/post-approach.jpg) · [晚霞瀑口远景](../../verification/valley/echo-3/cliffs/final-dusk/post-overview.jpg) · [磨坊晚霞](../../verification/valley/echo-3/cliffs/final-dusk/mill.jpg) · [对应状态](../../verification/valley/echo-3/cliffs/final-dusk/checks.json)

在邮路起点静止，用游戏内「测试当前帧率」采样 10 秒。下表为该机位的实际绘制分辨率、平均帧率和第 95 百分位帧耗时。

| 配置 | 基线 | 完成版 |
| --- | --- | --- |
| 桌面高档 1280 × 720 | [60.00 帧/秒，16.8 毫秒](../../verification/valley/echo-3/cliffs/before-desktop-bench/checks.json) | [59.98 帧/秒，16.8 毫秒](../../verification/valley/echo-3/cliffs/final-desktop/checks.json) |
| 触屏低档 625 × 288 | [60.00 帧/秒，17.2 毫秒](../../verification/valley/echo-3/cliffs/before-touch/checks.json) | [59.96 帧/秒，19.9 毫秒](../../verification/valley/echo-3/cliffs/final-touch/checks.json) · [同包复测 60.00 帧/秒，16.8 毫秒](../../verification/valley/echo-3/cliffs/final-touch-bench-2/checks.json) |

五次记录均无超过 50 毫秒的帧。完成版低档两次采样的第 95 百分位落在 16.8 至 19.9 毫秒。基线及完成版来自不同源码快照，短时样本还有运行波动，未用于归因。此专项未测试实体手机、模拟器和完整冒险路线。

## 复现

在项目根目录运行 `node --test valley/tests/cliffs.test.ts`。浏览器验证入口为 `valley/tests/cliffs_browser.py`。先将 `valley/build.mjs` 另存为临时构建脚本，把 `node_modules/.echo-preview/game/` 改为 `node_modules/.cliffs-preview/game/`。在 `valley/` 执行临时脚本并传入 `--preview`，用副本中的 `serve.py --host 127.0.0.1 --port 8771` 启动。根目录三组命令如下。

```powershell
python -B valley/tests/cliffs_browser.py repro-desktop --actions --bench
python -B valley/tests/cliffs_browser.py repro-touch --touch --quality low --actions --bench
python -B valley/tests/cliffs_browser.py repro-dusk --dusk --quality medium --views post-approach,post-under,post-overview,mill,wind
```

浏览器脚本使用新 Chromium 上下文和 `cliffs-` 开头的测试存档槽。脚本把构建摘要、采集状态、画面及浏览器报错写入 `verification/valley/echo-3/cliffs/<标签>/`。
