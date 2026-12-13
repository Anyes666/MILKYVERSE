# 山谷日光、晚霞与接地阴影

2026-12-13 本机浏览器视觉复查。白天的天空和远山改成青蓝色，晚霞时转为橘紫色，灯窗和炉火周围留下暖光。桥下投影、浅水边缘与亮纹随场景变化。林地谱架和钟庭入口的视野也受本轮树木、门架位置调整影响。

## 实景对照

| 位置 | 日光 | 晚霞或触屏 |
| --- | --- | --- |
| 营地 | [帐篷、角色接地及小径](../../verification/valley/echo-3/lighting/river/camp.jpg) | [余晖和炉火](../../verification/valley/echo-3/lighting/sunset/camp.jpg) |
| 苔林 | [树冠层次和谱架](../../verification/valley/echo-3/lighting/day/forest.jpg) | [晚霞](../../verification/valley/echo-3/lighting/sunset/forest.jpg) |
| 木桥 | [桥下水色和高光](../../verification/valley/echo-3/lighting/river/bridge.jpg) | [触屏低档](../../verification/valley/echo-3/lighting/touch-low/bridge.jpg) |
| 磨坊 | [瀑布、水潭与引水槽](../../verification/valley/echo-3/lighting/day/mill.jpg) | [晚霞](../../verification/valley/echo-3/lighting/sunset/mill.jpg) |
| 山顶钟庭 | [移动前的门架切边](../../verification/valley/echo-3/lighting/study-1/court.jpg) | [移门后同机位日光](../../verification/valley/echo-3/lighting/day/court.jpg) |
| 烹饪与聚餐 | [灶前花草](../../verification/valley/echo-3/lighting/day/heat.jpg) | [晚霞聚餐](../../verification/valley/echo-3/lighting/sunset/reunion.jpg) |

## 实现与取舍

- 角色用随地形起伏的 6 × 6 网格，脚下接触阴影与侧向投影分开计算，主角腾空时减弱。桥面和高台沿用平面近似。轮廓随角色尺寸变化，没有逐关节投射。
- [地面贴图脚本](../../valley/art/ground_light.py)按落位、旋转和缩放分别绘制树冠、柱脚、屋檐和桌椅等近似轮廓。沿用 2048 × 2048 纹理，红、绿、蓝分别保存直射光可见度、草甸底色变化和接地明暗。静态投影方向固定，黄昏会改变颜色和明暗。改布局后需从项目根目录运行 `python valley/art/ground_light.py`，再到 `valley/` 运行 `npm run build`。
- [场景着色](../../valley/src/scenery.ts)一次生成 512 × 512 草叶与碎石笔触，使用多级纹理减轻远景闪烁。树叶按冠层高度与受光面分组。近镜头遮挡改按角色视线局部裁切，取消逐像素点阵。极近距离穿过实体仍可能看到裁切边缘。
- 主溪沿宽度细分 16 段，顶点取实际水位减规则地面高度。浅水、反光、流动波纹和修桥投影共用一次水面绘制，未增加全屏后期、实时反射或阴影贴图渲染。
- [环境光](../../valley/src/light.ts)和[瀑布](../../valley/src/waterfalls.ts)接入 `ValleyView.dusk`，0 为正午，1 为晚霞。此处验收了两个端点。任务触发、保存和过渡由玩法层控制。

## 复查依据

Node.js 24.18.0 构建通过。运行 `node valley/tests/waterfalls.mjs` 通过，三处引水槽抽样最小净空依次为 0.042、0.231、0.233 米。Chrome 161.0.8212.0 通过 [field_browser.py](../../valley/tests/field_browser.py) 的独立 IndexedDB 测试槽复查，输出单独存放。黄昏检查在测试网址上追加 `&dusk=1`。各组记录都包含构建摘要，浏览器报错列表为空。

| 轮次 | 实际范围 |
| --- | --- |
| [首轮](../../verification/valley/echo-3/lighting/study-1/checks-scenes.json) | 桌面高档 6 幅。发现钟庭前景门架截断与水面亮斑过方。 |
| [日光](../../verification/valley/echo-3/lighting/day/checks-scenes-pot-feast.json)与[晚霞](../../verification/valley/echo-3/lighting/sunset/checks-scenes-feast.json) | 桌面 1280 × 720 高档，分别 12、9 幅。含移门后六处场景、聚餐，日光另含烹饪。 |
| [水面复查](../../verification/valley/echo-3/lighting/river/checks-scenes.json)与[触屏低档](../../verification/valley/echo-3/lighting/touch-low/checks-scenes.json) | 再次缩短波峰、衰减远处细线。桌面高档 3 幅、Chrome 模拟触屏 844 × 390 低档 4 幅。 |

这些画面来自局部检查点，构建间角色选择与地点布置存在差别。触屏使用桌面浏览器模拟。本次没有测试实体手机、帧率、发热或连续全程。
