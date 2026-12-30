# 奶家物语 · 溪畔与水帘邮局

[钓台与獭窝](creek.png) · [渡石与分拣场](paving.png) · [邮灯](lamp.png) · [可编辑工程](ford.blend) · [游戏模型](../../../game/assets/valley-ford.glb)

钓台上的锦鲤风灯下垂着小铃，旁边挂着红白浮子。鱼篓的篾片交错穿过竖筋。獭窝的三股柳条向入口降低，前沿铺一条带奶滴纹的青毯。过溪方向保留在两排箭纹上，青石中央嵌一对浅金脚印。邮局的信封纹朝向灯柱前后，分拣场地砖仅在边角饰叶，中央留给信包和邮戳。

| 游戏节点 | 旧三角面 | 新三角面 | 局部尺寸和落位 |
| --- | ---: | ---: | --- |
| FordStone | 1,466 | 2,996 | 宽 1.58 米，纵深 2.30 米，底面 −0.48 米，脚印最高 0 米 |
| Nest | 6,590 | 9,896 | 垫心高 0.109 米，保留原件偏心的旗帜范围 |
| Angler | 5,772 | 10,952 | 板面高 0.193 米，柱顶高 1.489 米 |
| LeafTile | 92 | 956 | 边长 1.78 米，厚 0.12 米，边缘最高 0 米，中部内凹 0.009 米 |
| MossLamp | 2,874 | 11,002 | 灯顶高 1.90 米，纸罩高 1.293 至 1.644 米，中心约 1.47 米 |

每种各一件共 35,802 个三角面，GLB 为 1,131,108 字节。实例数、可见性和细节层级都会影响场上绘制量。三张预览为 Blender Cycles 双线程 CPU 渲染，仅用于检查模型，游戏里的照明、镜头和交互另验。

## 接入

GLB 有五个同名根，每个一个图元，无局部变换。前后方向采用 Blender −Y 为正面，导出后是 glTF +Z。编辑工程里的陈列位置在导出后设置，部件可按中文顶点组选择。材质沿用原件的双面、粗糙度及线性顶点色，邮灯附带嵌入式两色发光条。游戏统一使用场景着色器，每份几何只运行一次 `preparePaintColors`。邮灯光晕用局部高度 1.47 米。地砖继续交给 `PostOfficeView` 以 36 个实例绘制。

旧件来自 `supper-picnic.glb` 和 `supper-post.glb`，加载时用独立前缀区分或在替换前剔除对应旧节点，避免向同一个模型库重复注册。保留旧资产供回退和复核。

## 从项目根目录复现

使用 Blender 5.2 与 Python 标准库，复用 [营地手艺](../campcraft/camp.py)、[钟庭雕刻](../monuments/carving.py) 和 [饭铃节网格](../supper_shapes.py)。正式重建会刷新 GLB、[尺寸记录](manifest.json)、预览和[几何验证](audit.json)。最后将临时工程清除本机路径并复开比较，输出到空目录后复制[复开记录](sanitization-report.json)和工程。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$zstd = 'D:\Program Files\Git\mingw64\bin\libzstd.dll'
$work = 'valley/node_modules/lantern-ford'
$clean = Join-Path $work ([guid]::NewGuid().ToString())
& $blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/fordcraft/build.py
python valley/art/fordcraft/audit.py
python valley/art/sanitize_blend.py --blender $blender --zstd $zstd --output $clean "$work/ford.blend"
Copy-Item -LiteralPath "$clean/ford.blend","$clean/sanitization-report.json" -Destination valley/art/fordcraft
~~~

试作时在 Blender 命令末尾追加 `-- --draft`，核验命令追加 `--draft`，省略清理及复制。试作只向临时目录输出。几何检查读取实际 GLB 的索引、坐标、法线、材质和顶点色，与旧件比对包围盒，排查重复面和退化面。渡石、地砖与獭窝另从上方在中央 0.5 米见方区域做九点采样，确认接触高度。
