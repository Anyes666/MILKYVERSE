# 南湾 · 归帆邮船

[右舷](side.jpg) · [左后方](aft.jpg) · [俯视甲板](deck.jpg) · [小尺寸轮廓](distant.jpg) · [分组工程](PostSkiff.blend) · [游戏模型](../../../game/assets/valley-skiff.glb) · [检查记录](audit.json)

主帆两面都缝着一封带翅膀的家书，封蜡上有奶滴。前帆三道白浪呼应船首的三根卷羽。沿着舷窗往后看，双灯中间是舵轮，彩色邮袋和捆好的包裹之间，木座上还留着一封未入袋的信。

## 模型接入

- 静态模型只有一个节点 PostSkiff、一个网格和一个图元。共 28,776 个三角形，805,184 字节。无贴图、骨架或动画。Paint 色层随 GLB 导出为线性 RGB 浮点 COLOR_0，交给项目的 preparePaintColors 转换一次。
- 原点是船中水面。Blender 船首朝 +Y，高度为 Z。Babylon 局部坐标为 (x, z, −y)，船首朝 −Z。船的静止水线长 6.7522 米，计入尾舵。含盘绳最宽 2.670 米，首灯至尾舵共 7.786 米。桅顶高 7.624 米，最低点在水面下 0.590 米。
- 灯罩半径约 0.188 米。下表坐标随船体变换。灯光、航线和水面反射由运行时控制。预览是 Blender 的静态试渲，小尺寸图仅检查轮廓。

| 灯心 | Blender（米） | Babylon（米） |
| --- | --- | --- |
| 船首 | (0, 3.85, 1.14) | (0, 1.14, −3.85) |
| 左舷尾灯 | (−0.81, −2.68, 1.72) | (−0.81, 1.72, 2.68) |
| 右舷尾灯 | (0.81, −2.68, 1.72) | (0.81, 1.72, 2.68) |

## 制作与复查

[造型脚本](skiff.py)使用项目既有的[基础形状](../supper_shapes.py)、[顶点着色](../highworks/craft.py)和[云鲸曲面工具](../cloudwhale/whale.py)。编辑工程可按 16 个顶点组选择船身、帆、邮袋等部件。342 个封闭零件通过表面接触连成一组。

在仓库根目录使用 PowerShell 执行。第一条 Blender 命令在本目录下的临时副本中重建，检查网格边、三角形面积、法线、尺寸、灯位记录和零件接触，逐字节比对游戏模型与检查记录，再复开工程检查顶点组和色层。第二条重写同名工程、游戏模型、检查记录及四张预览，手工改动应提前另存。省略 --preview 可跳过试渲。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -b -t 2 --factory-startup --python-exit-code 1 -P valley/art/postSkiff/build.py -- --check
& $blender -b -t 2 --factory-startup --python-exit-code 1 -P valley/art/postSkiff/build.py -- --preview
~~~
