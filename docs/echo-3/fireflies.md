# 晚萤捉迷藏

黄昏在营火旁按 G，触屏点碗。左侧会显示一只晚萤的藏身地点、随镜头转动的箭头和距离。敲碗照常留下主线路标。要是先撞见了晚萤，也能直接停下来等它。

| 晚萤 | 藏身处 | 规则坐标 X、Z | 安静等待 | 它跟上来时 |
| --- | --- | --- | --- | --- |
| 米粒 | 蜜果坡 | 12.7，−43.4 | 3.6 秒 | 跳起来，埋怨自己的肚子太亮 |
| 卷叶 | 晒架边 | 16.6，−30.6 | 3 秒 | 翻个跟头，舍不得晒暖的梦 |
| 眨眨 | 花门西 | −3.6，−25.1 | 4.2 秒 | 连眨两次光 |

走进 3 米内松开方向键或摇杆，晚萤会慢慢飞到肩侧。碗键亮起、左侧提示「亮啦」时敲一下，可以提前交到朋友。跑得太快、挥拳或抢拍都会吓它一跳。停稳后仍可继续，离开 3 米会清空本次靠近进度。

每只晚萤第一次跟上来时送一颗蜜果。回到营地，沿灶台往溪边走，花灯就停在钓竿旁。天亮后花灯还在，聚餐时晚萤会回来围着第五只碗跳舞。三只可任意顺序结识。旧档没有这项记录时从零开始，已结识的编号保存在 `picnic.flies`。

## 实现与复测

- [规则](../../valley/src/fireflies.ts) 按每秒 60 步运行。亮光从停稳 0.64 秒后开始，持续约 0.67 秒，三只的闪光周期不同。疾跑和抢拍会让它躲开约 0.84 秒。战斗、离地、接力赛和其他独占操作期间不接受晚萤回应。
- [画面](../../valley/src/fireflyView.ts) 使用原创 MoodLamp 与 LanternBoat，模型来自 [场景工程](../../valley/art/supper_echo.py)。花灯在溪水 Z 为 −42.3 至 −38.6 一带，避开划船水道。光晕接受深度遮挡。低画质降低火花频率。
- 在 `valley` 目录运行 `node --test tests/fireflies.test.ts`。五项[规则测试](../../valley/tests/fireflies.test.ts)覆盖方向、停步、抢拍、活动冲突、任意顺序、昼夜切换、重载及存档去重。
- 独立 Chrome 预览服务使用 8766 端口。PowerShell 里设置 `$env:ECHO_PREVIEW='1'`，依次运行 `python -B tests/fireflies_browser.py` 和 `python -B tests/fireflies_browser.py --touch --quality low`。[浏览器脚本](../../valley/tests/fireflies_browser.py)使用独立的 IndexedDB 测试槽。

## 2026-12-13 验证

Node.js 24.18.0 的五项测试及 TypeScript 类型检查通过。浏览器检查使用 Chrome 161，脚本指纹为 bf7337ea6303 开头的本地预览版本。核对当次正式目录与预览目录时，游戏运行脚本及旅程菜单脚本的 SHA-256 校验值分别一致。

| 输入与画质 | 敲碗 | 收集及重载 | 聚餐 |
| --- | --- | --- | --- |
| [键鼠 1280 × 720，高](../../verification/valley/echo-3/fireflies/desktop/checks-hunt-home.json) | [米粒亮起](../../verification/valley/echo-3/fireflies/desktop/02-beat.jpg) | 3/3，天亮后仍有 4 颗蜜果 | [三只晚萤](../../verification/valley/echo-3/fireflies/desktop/07-supper.jpg) |
| [模拟触屏 844 × 390，低](../../verification/valley/echo-3/fireflies/touch/checks-hunt-home.json) | [方向](../../verification/valley/echo-3/fireflies/touch/01-reply.jpg)和[合拍](../../verification/valley/echo-3/fireflies/touch/02-beat.jpg) | 3/3，天亮后仍有 4 颗蜜果 | [三只晚萤](../../verification/valley/echo-3/fireflies/touch/07-supper.jpg) |

两个独立测试槽均从白天营地出发，环境声关闭。用营火切到黄昏，第一只趁亮敲碗，刷新后步行去找第二只，安静等它，第三只趁亮敲碗。起初有 1 颗蜜果，结束有 4 颗。再次刷新，野趣手记显示 3 / 3。通过地图回访营地，休息到天亮并刷新，三只记录和蜜果都保留。[溪边花灯](../../verification/valley/echo-3/fireflies/desktop/06-boats.jpg)和聚餐分别用已结识三只的预设检查点查看。没有在本项测试中从空白档打到聚餐，也没有用实体手机或试听音效。

[初次检查](../../verification/valley/echo-3/fireflies/first/)保留了邻居挡镜、提示尚未刷新时的截图和失败日志。调整肩侧飞行位置、邻居近镜显示及脚本等待条件后，两个视口都能看见晚萤与合拍提示。中途预览曾缺少旅程菜单脚本，已补入。并发检查曾遇到本地服务拒绝连接，最终串行复测两份报告均无报错，并发承载能力仍未确认。
