# 奶家物语 · 营地与旅途

[聚餐](supper.png) · [营火和回声碗](hearth.png) · [旅行木匣与信箱](journey.png) · [沿路标记](road.png)

[游戏模型](../../../game/assets/valley-camp.glb) · [Blender 工程](camp.blend) · [导出尺寸](manifest.json) · [网格核验](audit.json) · [工程复开记录](sanitization-report.json)

餐桌四角各备一只饭碗和一双筷子。第五只碗保留蓝釉、金缮裂纹和两道锔钉，和沿溪的回声碗出自同一套轮廓。蜜果、汤里半颗蛋、萝卜片和葱花均有独立几何。桌布上的奶滴和叶片也出现在旗面、木匣内衬和信封蜡封上。Blender 工程可按中文顶点组选择各部件。四张预览图均为 Cycles 的 CPU 工作室渲染，未加入运行时光晕、风动或角色。

| 游戏节点 | 原三角面 | 近景三角面 | 定位与接入 |
| --- | ---: | ---: | --- |
| SupperTable | 11,714 | 9,222 | 桌板 2.84 × 1.38 米，台面高 0.789 米。中央餐具最高 1.2834 米 |
| Fire | 3,856 | 7,750 | 火焰高程 0.30 至 1.28 米。木柴、炭和石头全部低于 0.44 米 |
| EchoBowl | 3,950 | 4,066 | 碗底高 0.444 米，保留碗腔 |
| Lantern | 156 | 4,448 | 灯心在 Blender 局部 (0.5, 0, 1.69)，对应游戏局部 (0.5, 1.69, 0) |
| Chest | 92 | 6,234 | 箱盖铰链沿 X 轴，Blender 局部 Y 为 0.39，Z 为 0.604 米 |
| ChestOpen | 60 | 6,234 | 箱盖绕铰链旋转 −1.565 弧度，最高 1.437 米，后沿达到 Blender Y 0.705 米 |
| Sign | 50 | 4,328 | 上牌朝左，下牌朝右，背面有相同的物理指向 |
| Pennant | 53 | 5,344 | 两面家徽跟随同一曲面，旗杆顶高 3.263 米 |
| RopePost | 1,568 | 4,396 | 缆绳与挂铃朝 Blender −Y |
| PostBox | 2,826 | 7,504 | 有翼邮筒，背后为开锁取信的小门 |

各取一件共 59,526 个三角面，比原件合计多 35,201 个。场上面数取决于实例数和视距。木匣开合比对采用导出后的局部坐标，共 1,853 个固定点和 1,492 个箱盖点，绕轴变换后最大最近点误差约 0.000000157 米。开盖比旧件高，需在游戏内复核贴近木匣时的镜头，以及聚餐时面部和动作有无遮挡。

每个节点一个图元，变换为单位矩阵。编辑用的陈列位置在导出完成后添加。线性顶点色从 Paint 写入 COLOR_0，运行时只做一次 preparePaintColors。火焰与纸灯未烘入环境遮蔽，其他物件沿用 [钟庭雕刻工具](../monuments/carving.py) 和 [饭铃节几何](../supper_shapes.py)。仅对 Fire 使用局部高度权重 `smoothstep(.44, 1.28, position.y)` 即可让火尖摆动，保留木柴和石圈不动。

## 从项目根目录复现

使用已安装的 Blender 5.2 和 Python。正式导出刷新运行模型、尺寸记录与预览。工程先写入临时目录，最后一步将清理过文件浏览器路径的副本写入新目录并复开检查。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$zstd = 'D:\Program Files\Git\mingw64\bin\libzstd.dll'
& $blender -t 3 -b --factory-startup --python-exit-code 1 -P valley/art/campcraft/build.py
python valley/art/campcraft/audit.py
python valley/art/sanitize_blend.py --blender $blender --zstd $zstd --output valley/node_modules/lantern-campcraft/clean valley/node_modules/lantern-campcraft/camp.blend
~~~

仅试作时，在 Blender 命令末尾追加 `-- --draft`，在核验命令末尾追加 `--draft`，并跳过工程清理。试作只写入 valley/node_modules/lantern-campcraft。
