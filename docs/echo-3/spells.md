# 四位伙伴的战技与战斗反馈

新版用投射物轮廓、运动方向和命中位置区分四位伙伴。水泡留有透亮内腔与弯曲拖水，突进沿身体两侧掠出叶绿风线，护盾用有缺口的蛋壳护住身体下半部，棱镜用白芯和彩色光轨带出双目标弹射。此前同一场景里的水泡是实心青球，折射是单根淡紫方柱，爆发和接力多用同样的几何碎片。

| 触发 | 改动 | 实景 |
| --- | --- | --- |
| 奶蛙战技、雷霆狂笑 | 水膜有两道高光，后方甩出水线和拖珠。水花从受击侧弹出，爆发用沿地形扩张的分段水弧。 | [原水泡](../../verification/valley/echo-3/spells/before/desktop-high/frog-wave.jpg) · [新水泡](../../verification/valley/echo-3/spells/after/desktop-high/frog-wave.jpg) · [低档命中](../../verification/valley/echo-3/spells/after/touch-low/frog-hit.jpg) |
| 阿鼠突进、快递风暴 | 身体两侧各有前宽后窄的风线，风影从释放点卷起。 | [原突进](../../verification/valley/echo-3/spells/before/desktop-high/mouse-wave.jpg) · [新突进](../../verification/valley/echo-3/spells/after/desktop-high/mouse-wave.jpg) · [低档持续风影](../../verification/valley/echo-3/spells/after/touch-low/mouse-burst.jpg) |
| 奶蛋护盾、滚滚蛋冲 | 五段壳缘沿下半身围合，格挡时弹出短促壳片。换人后壳光跟着当前伙伴，滚动有暖色弧。 | [原护盾](../../verification/valley/echo-3/spells/before/desktop-high/egg-guard.jpg) · [新护盾](../../verification/valley/echo-3/spells/after/desktop-high/egg-guard.jpg) · [触摸换人后](../../verification/valley/echo-3/spells/after/touch-low/egg-transfer.jpg) · [滚冲](../../verification/valley/echo-3/spells/after/desktop-high/egg-burst.jpg) |
| 阿斑标记、万花筒 | 贴近瞄准线的白芯向两侧分出蓝、粉、金色光轨。爆发转轮留在释放点，光束沿实际目标的弹射路径显示。 | [原单线](../../verification/valley/echo-3/spells/before/desktop-high/aban-refraction.jpg) · [新折光](../../verification/valley/echo-3/spells/after/desktop-high/aban-refraction.jpg) · [双目标](../../verification/valley/echo-3/spells/after/desktop-high/aban-burst.jpg) · [换人后的弹射](../../verification/valley/echo-3/spells/after/touch-low/aban-offhand.jpg) |
| 三种共鸣、双影扣接棒 | 扩散有青绿相交的水风纹，折光有三色星芒，震荡时壳片与暖色冲击弧一起向外散开。接棒前兆和后续路径沿用退场伙伴的颜色。 | [水风扩散](../../verification/valley/echo-3/spells/after/desktop-high/mouse-spread.jpg) · [护盾震荡](../../verification/valley/echo-3/spells/after/desktop-high/frog-shock.jpg) · [接棒预告](../../verification/valley/echo-3/spells/after/desktop-high/relay-start.jpg) · [接棒命中](../../verification/valley/echo-3/spells/after/touch-low/relay-hit.jpg) |
| 石鼓近身预警 | 贴身水泡命中后，红圈继续计时，金圈亮起时仍可敲碗接招。 | [低档红圈](../../verification/valley/echo-3/spells/after/touch-low/warning-red.jpg) · [低档金圈和“答”](../../verification/valley/echo-3/spells/after/touch-low/warning-gold.jpg) · [招架成功](../../verification/valley/echo-3/spells/after/touch-low/warning-answered.jpg) · [鼠标普攻](../../verification/valley/echo-3/spells/after/desktop-high/close-hit.jpg) |

## 实现与验证

- [战技渲染](../../valley/src/spellVisuals.ts)读取规则产生的投射物、冲刺、元素、护盾与事件。无新增贴图资源和运行依赖。盾值、伤害、命中半径、招架窗口与控制逻辑沿用当前规则。
- [几何批次](../../valley/src/spellMesh.ts)共用一个开启深度测试的非拾取网格，先画战技，后画敌方预警。每帧只更新活跃顶点与索引范围，容量为 4,096 个顶点，短时命中池 28 格。空闲时停画。位置和颜色数组合计 112 KiB，静态索引另计 12 KiB。低档减少曲线分段与次级亮点，保留技能主体。
- [桌面高档前](../../verification/valley/echo-3/spells/before/desktop-high/checks.json) · [桌面高档后](../../verification/valley/echo-3/spells/after/desktop-high/checks.json) · [触摸低档前](../../verification/valley/echo-3/spells/before/touch-low/checks.json) · [触摸低档后](../../verification/valley/echo-3/spells/after/touch-low/checks.json)。系统 Chrome 161.0.8212.0 在隔离测试档各拍 18 张操作截图和 1 张静息画面。桌面高档视口与绘制均为 1280 × 720。模拟触屏低档视口 844 × 390，绘制 625 × 288。分别按数字键、E、Q、G 和鼠标左键，或点击实际头像与技能按钮。记录血量、元素状态、出场身份、爆发能量消耗、连锁日志、红金预警和换人后的持续效果。新版八处画面另对照同一时刻的关闭批次画面，并逐图核对主体是否可见。
- [浏览器脚本](../../valley/tests/spell_browser.py)通过[独立预览挂钩](../../valley/tests/spell_fixture.mjs)固定钟庭检查点、机位与采样时间。复现时在本地构建副本启用 spellFixture 插件，输出至 valley/node_modules/.spell-preview/game/，用 127.0.0.1:8772 启动该副本的 serve.py，运行 python tests/spell_browser.py --both。对照构建摘要见各组数据。Node.js 24 的 npm test 共 119 项通过，含两个战技批次专项。

新旧同帧的战斗状态、伤害、能量、冷却、共鸣和预警索引计数逐项相符。实际抓帧中新批次的最高索引绘制量为高档 364 个三角形、低档 224 个三角形，含部分退化三角形。

画面来自黄昏下的固定检查点，未验证实体手机、持续帧率、全程冒险或首次玩家辨识率。石鼓贴身时可能出现表面裁边，旧版对照中也能看到。
