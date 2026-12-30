# 风叶滑翔翼

[可编辑工程](BreezeWing.blend) · [生成器](build.py) · [游戏模型](../../../game/assets/valley-breezewing.glb)

青绢翼面的高度随跨度抬升，前缘竹骨撑起弧度，后缘每侧缝合六片向后掠的分羽。绣线与奶滴嵌纹顺着布面起伏。背鞍以窄竹臂接入双翼，收束带和青瓷风响居中。Blender 工程将双翼布面、分羽、竹骨、拉线和饰件分件保存，可用顶点绘制面板编辑 Paint。

| 游戏资产 | 约定 |
| --- | --- |
| 结构 | 一个名为 Wing 的根网格，单位变换，单个双面三角图元。包含法线和线性 COLOR_0，全部使用顶点色 |
| 大小 | 716,004 字节，14,988 顶点，29,200 三角形 |
| 坐标 | Blender 正 Y 向前、正 Z 向上。glTF/Babylon 右手系负 Z 向前、正 Y 向上 |
| 局部范围 | 翼展 4.857 米，高度 −0.359 至 +0.368 米，前后 −0.438 至 +0.902 米。横向距中心 0.57 米以内的构件都在 +Z 一侧 |
| 染色 | 在 preparePaintColors 后以青绿布面为着色区域，保留分羽奶白端、蜜金滚边、杏红带和青瓷件的原色。可用 G−R、G−B 和横向跨度共同筛选 |
| 展翼变形 | 背鞍中心和接头附近保持固定。外翼弯曲以跨度为权重，后掠分羽可按局部 +Z 坐标增加轻微颤振 |

## 角色贴合

用最终 GLB 与 12 名角色的实际 Glide 动画分别取 21 个相位，以三角面交叠检查贴合。下表为相对原挂点（脚下以上 1.52 米，奶蛋 1.30 米）的偏移。共 252 个姿势的静态模型表面无交叠。此检查覆盖 Blender 中的蒙皮姿势，运行时镜头、展翼和风动需另行复验。

| 角色 ID | 后移（米） | 抬升（米） |
| --- | ---: | ---: |
| frog、ember、volt | 0.08 | 0 |
| dune | 0.16 | 0 |
| luna | 0 | 0.22 |
| moss | −0.08 | 0.44 |
| mouse、egg、aban、brook、gale、frost | 0 | 0 |

## 重建

从仓库根目录执行以下命令。默认生成同名 Blender 工程和游戏模型。追加预览参数可将导出后的 GLB 重新载入，输出后上方、侧上方和腹面三张 Blender CPU 检视图。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -t 3 -b --factory-startup --python-exit-code 1 -P valley/art/breezewing/build.py
& $blender -t 3 -b --factory-startup --python-exit-code 1 -P valley/art/breezewing/build.py -- --preview valley/node_modules/lantern-breezewing
~~~

手工改模后可以从另存的工程导出，保留分件结构。命令末尾可用 `--glb` 指定独立导出路径。

~~~powershell
& $blender -t 3 -b --factory-startup valley/art/breezewing/BreezeWing.blend --python-exit-code 1 -P valley/art/breezewing/build.py -- --export-edit
~~~
