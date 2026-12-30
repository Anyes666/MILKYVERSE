# 捎信的云鲸

[正侧](side.png) · [侧下仰望](below.png) · [背上](back.png) · [迎面](face.png) · [腹部](belly.png)

[可编辑工程](CloudWhale.blend) · [游戏模型](../../../game/assets/valley-whale.glb) · [造型脚本](whale.py) · [导出与渲染](build.py) · [饰物接触检查](contact.py) · [核查数据](audit.json)

奶家工匠把送家书的燕子绣在鲸腹，给信封盖了奶滴火漆。鲸背的奶滴里藏着一颗星，和鲸腹上同形的火漆相呼应。从地面仰望时，先看到曲线舒展的长鳍和五盏穗灯。飞到鲸背上方，能看到缝线、细鳞、旋云和一圈星图。

鲸身、嘴沿和象牙色下颌共用连续的截面网格。胸鳍和水平尾鳍从身内长出，鳍骨、绣线、灯绳和尾绫采用立体几何。模型按部位分成 19 个顶点组，进入编辑模式可以单独选择。五张预览采用 Blender 5.2 Cycles 双线程 CPU 渲染，染色与柔光用于造型检查。游戏光效、摆幅、帧率须另在实景确认。

## 运行时约定

| 项目 | 值 |
| --- | --- |
| 节点 | CloudWhale，单位变换，单网格单图元，无贴图、骨骼和内嵌动画 |
| 规模 | 25,892 个顶点，50,220 个三角形，1,234,640 字节 |
| 尺寸 | 翼展 20.600 米，长 24.583 米，含穗高 9.362 米 |
| 坐标 | Blender 正 Y 向前，正 Z 向上。glTF 和 Babylon 右手系为 (x, z, −y) |
| 静止边界 | Babylon 最小 (−10.3, −5.3662, −11.5828)，最大 (10.3, 3.9955, 13) |
| 颜色 | Paint 导出为线性 FLOAT VEC3 的 COLOR_0，由 preparePaintColors 转换一次 |

以下是建议的局部动画权重。p 取变形前的 Babylon 局部位置，c 为转换后的顶点色。胸鳍从 Blender |X| 约 3.8 米外逐渐发力，尾绫始于 Y=−6.48 米，水平尾鳍位于 Y=−8.73 至 −13 米。尾波从躯干中段向后传，在尾梢达到最大幅度。挂灯及缝线共用相同位置函数。运行时若采用顶点位移，需给静止包围盒预留摆幅。

~~~glsl
float wing = smoothstep(3.8,10.3,abs(p.x)) * (1.0-smoothstep(5.6,7.5,p.z));
float tail = smoothstep(0.0,12.9,p.z);
float glow = smoothstep(0.88,0.99,c.r) * smoothstep(0.68,0.89,c.g);
~~~

发光权重覆盖乳白腹部、暖色灯芯和部分金边。若只想强化五盏灯，可按下表中的灯心做空间衰减。坐标为摆动前的局部值，单位为米。

| 灯位 | Blender | Babylon |
| --- | --- | --- |
| 两胸鳍 | (±5.93, 0.6014, −2.95) | (±5.93, −2.95, −0.6014) |
| 两尾鳍 | (±1.91, −10.3204, 0.31) | (±1.91, 0.31, 10.3204) |
| 腹后 | (0, −1.8484, −4.03) | (0, −4.03, 1.8484) |

## 复现

在仓库根目录执行。第一条 Blender 命令在本目录的临时副本中重建，逐字节比对 GLB 和审计记录，复开工程核对三角数、色层和顶点组。几何共用[饭铃节工具](../supper_shapes.py)，检查封闭边、三角形面积、颜色、法线及零件接触。391 个封闭零件通过表面相交连成一组，仍可按部位独立编辑。第二条命令重写同名工程、模型、审计记录和五张预览，手改工程请提前另存。省略 --preview 可跳过渲染。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -b -t 2 --factory-startup --python-exit-code 1 -P valley/art/cloudwhale/build.py -- --check
& $blender -b -t 2 --factory-startup --python-exit-code 1 -P valley/art/cloudwhale/build.py -- --preview
~~~

