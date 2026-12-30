# 星灯会 · 回谷的守护者

[运行模型](../../../game/assets/valley-guardians.glb) · [Blender 5.2 工程](valley-guardians.blend) · [造型脚本](build.py) · [结构校验](audit.py) · [动作与贴合校验](joins.py)

| 角色 | 三角面 | 造型 | 与原版各节点局部包围盒的最大单轴差值 |
|---|---:|---|---:|
| 叶灵 Wisp | 14,888 | 六片叶翼、双面脉络、背部稻穗奶滴纹和铜尾铃 | 3.66 厘米 |
| 守护兽 Beast | 28,124 | 杏色绒毛、耳蜗、象牙、波浪边鞍毯、藤编果篮与蓝瓷颈铃 | 4.71 厘米 |
| 石鼓 Boss | 33,898 | 金缮裂痕、冒热气的饭碗印、蓝瓷鼓圈、补丁围裙和铜铃 | 2.98 厘米 |

运行模型共 76,910 三角面、1,882,788 字节。以 [原版造型](../supper_guardians.py) 为轮廓参考，保留 [原关节表](../../../game/assets/supper-guardians.json)。Blender 工程按父子关系组装，根物件横向分开陈列，子部件保持原有相对位置。编辑模式可按顶点组选取衣饰，顶点绘制使用 Paint。BossSmile 和 BossFrown 互斥，工程默认展示后者。

游戏模型在组装前导出。23 个根节点各含一个三角图元，无节点变换、贴图或动画。Blender 正 Y 向前，正 Z 向上。glTF 负 Z 向前，正 Y 向上。线性 COLOR_0 包含渐变和局部遮蔽，运行时沿用 preparePaintColors。叶翼用浅色薄边表现透亮感，保持不透明。

## 从仓库根目录重建

~~~powershell
$blender='D:/Program Files/Blender Foundation/Blender 5.2/blender.exe'
$tmp='valley/node_modules/lantern-festivalguard'
& $blender -t 2 -b --factory-startup --python-exit-code 1 -P valley/art/festivalguard/build.py -- --draft --preview
python valley/art/festivalguard/audit.py --draft
~~~

试作模型和七张 CPU 检视图在临时目录。正式导出省略 --draft 和 --preview。构建脚本会写入运行模型，同时在临时目录生成可编辑工程。按下面的命令在空的 clean 目录中清除 Blender 记录的本机浏览目录，复开检查，再将脱敏工程复制到本目录。

~~~powershell
& $blender -t 2 -b --factory-startup --python-exit-code 1 -P valley/art/festivalguard/build.py
python valley/art/festivalguard/audit.py
python valley/art/sanitize_blend.py --blender $blender --zstd 'D:/Program Files/Git/mingw64/bin/libzstd.dll' --output "$tmp/clean" "$tmp/valley-guardians.blend"
Copy-Item -LiteralPath "$tmp/clean/valley-guardians.blend" -Destination 'valley/art/festivalguard/valley-guardians.blend'
& $blender -t 2 -b --factory-startup valley/art/festivalguard/valley-guardians.blend --python-exit-code 1 -P valley/art/festivalguard/joins.py -- --poses
~~~

结构检查直接解包新旧 GLB，核对节点、颜色、索引、法线、退化面、重复面、面数及局部和整身边界。贴合检查复核层级及原点，按 [战斗与待机](../../src/guardians.ts) 和 [驾车](../../src/cartView.ts) 的转角组合了两组姿势，另查静止姿势。三种姿势下，各角色可见网格的表面均通过相交测试形成一个连通组，容差 0.2 毫米。检查包含眨眼、笑脸切换、鼓心放大、扇翼、摆尾、抬臂和迈步。采样仅用于排查零件分离，镜头、连续动作和实际帧率需在游戏内验证。
