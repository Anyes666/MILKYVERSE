# 星灯会 · 奶家街坊

[正面](front.png) · [背面](back.png) · [可编辑模型](homes.blend) · [导出核对](audit.json) · [近景模型](../../../game/assets/valley-homes.glb)

金边奶滴从伙伴胸针延伸到家门、瓦檐、摊幌和帐布。圆屋每片瓦按翻边、瓦腹和压瓦位置着色，磨坊的脊瓦、木榫与背面花窗保留水车空间。汤摊有筷筒和收纳抽屉，帐内有两床铺盖、吊灯和行囊。顶点色烘入 0.34 米以内的局部遮蔽，细部可按 Blender 顶点组选择。两张图由 Cycles 在 CPU 上渲染，游戏内光照与镜头另行核对。

| 游戏节点 | 原网格三角形 | 近景三角形 | 增量 |
| --- | ---: | ---: | ---: |
| SupperHouse | 19,188 | 31,456 | 12,268 |
| MillHouse | 14,384 | 34,700 | 20,316 |
| SoupStall | 6,470 | 14,550 | 8,080 |
| Tent | 3,407 | 15,600 | 12,193 |

四件模型按原名整件替换。GLB 每节点一个图元，局部变换为单位矩阵，使用线性 COLOR_0，由 preparePaintColors 转换一次。Blender 地面 XY、正面朝 -Y，导出时转换为 glTF 的 Y 向上。编辑工程中的水车用于核位，游戏继续单独加载原先的 MillWheel，挂点为 Blender (1.45, -2.05, 1.60)，游戏 (1.45, 1.60, 2.05)。

近景圆屋、磨坊与汤摊局部高度 1.92 米以下的顶点最大水平半径与旧件一致，分别约 3.0905、3.0929、1.5499 米。后窗花槽、灯穗与侧窗沿比原墙体外凸，尤其是磨坊后侧花槽。帐篷保留旧支架坐标与锚绳朝向。实际贴墙移动、镜头避让和切换距离需在游戏内核对。

## 从项目根目录重建

使用 Blender 5.2，复用 [饭铃节工程](../../../model/valley/第五只碗-饭铃节.blend) 的本地网格与 [几何工具](../supper_shapes.py)。帐篷沿用 [基础场景脚本](../assets.py) 的悬垂曲线。模型导出在预览排版之前完成，编辑工程中的位置和旋转只用于看样。重建会覆盖本目录同名工程、核对记录和近景 GLB，手工修改请另存。省略末尾的 -- --preview 可跳过双面渲染。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -t 3 -b --factory-startup --python-exit-code 1 -P valley/art/architecture/homes.py -- --preview
~~~
