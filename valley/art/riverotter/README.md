# 奶家物语 · 汤团獭

[运行模型](../../../game/assets/valley-riverotter.glb)由小糯、芝麻和卷卷共用，沿用[野餐支点表](../../../game/assets/supper-picnic.json)中的 Tangtang。保留[旧野餐模型](../../../game/assets/supper-picnic.glb)中的其他道具。运行时只注册一套同名小獭，或为新模型指定独立的注册前缀并在创建小獭时传入此前缀。

[可编辑工程](riverotter.blend)使用米制，地面为 XY，正面朝 −Y。中文顶点组可以分别选择双颊、翻卷耳缘、触须、爪甲、流动糖霜、薄荷叶脉、针脚和背巾奶滴等部件。腮红、奶色口鼻和腹部斑纹直接画在连续曲面上。工程默认显示笑脸，切换表情时互换 TangtangHappy 和 TangtangSad 在视口与渲染中的可见性。眼线、虹膜和高光跟随 TangtangEyes 一起缩放。

## 导出与检验

导出时各节点先移到原点，网格保留相对于各自支点的坐标，再按原支点表组装工程。游戏使用 glTF 坐标 (x, z, −y)，顶点色为线性空间的 COLOR_0。交给现有 preparePaintColors 转换一次。模型不携带动画，动作继续由 [outdoors.ts](../../src/outdoors.ts) 驱动。

| 检查 | 结果 |
| --- | --- |
| 节点与面数 | 10 个同名独立根节点，各 1 个图元。含两套表情共 32,634 三角面，802,976 字节 |
| 挂点与尺寸 | 工程父子关系和支点匹配原表，运行版与工程顶点位置一致。各局部包围盒端点相对旧版最大差 36.61 毫米，出现在背巾，头部最大差 7.92 毫米 |
| 几何 | 每个独立曲面闭合，法线朝外，无零面积面、重复面及不共享顶点的同一曲面三角形相交。不同曲面以相交方式衔接 |
| 动作 | 喜悲各 5 个采样姿势，覆盖站立、左右半步和满步、抬头、侧倾、呼吸、摆尾与眨眼。每个姿势的可见曲面均能通过接触关系连到主体，脚底静止高度为 0，闭眼高 5.02 毫米 |
| 预览 | Blender 5.2 CPU 渲染笑脸、侧脸含泪、眨眼迈步、背面。闭眼沿用压到 5% 高的方式，近看仍有细线。采样检查仅覆盖所列姿势，实机光照与帧率须在游戏中另测 |

## 从项目根目录复现

先在临时目录生成草稿并校验。四张 540 × 540 预览与模型摘要都在临时目录。

~~~powershell
$b = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$tmp = 'valley/node_modules/lantern-riverotter'
& $b -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/riverotter/build.py -- --draft
& $b -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/riverotter/check.py -- --draft
~~~

下列正式重建会写入运行模型。清理脚本要求使用空的输出目录，复开检查后按需将清理版工程复制到本目录，保留已有手工修改的备份。最后一条命令同时核对本目录中的工程与运行模型。

~~~powershell
$zstd = 'D:\Program Files\Git\mingw64\bin\libzstd.dll'
& $b -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/riverotter/build.py
python valley/art/sanitize_blend.py --blender $b --zstd $zstd --output "$tmp/clean" "$tmp/riverotter.blend"
& $b -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/riverotter/check.py
~~~

