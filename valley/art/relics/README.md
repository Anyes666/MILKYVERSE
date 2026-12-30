# 奶家旧物

[模型库](../../../game/assets/valley-relics.glb) · [Blender 5.2 工程](valley-relics.blend) · [重建脚本](build.py) · [校验](audit.py)

五件各用一个根节点、一个网格、一个图元。共 73,320 个三角面，文件 2,613,172 字节。Blender 里物件分开陈列，可按顶点组选取局部。导出前所有物件位于原点，地面在 Blender 的 XY 平面，朝南为 −Y。下表用 GLB 坐标，单位米，Y 向上，+Z 朝南，± 对应南北两面。

| 节点 | 三角面 | 宽 × 地上高度 | 特效参考点 |
|---|---:|---|---|
| Rune | 14,558 | 1.408 × 2.200 | 饭铃浮雕 (0, 1.26, ±0.49) |
| Seal | 18,676 | 3.336 × 2.750 | 星芒 (0, 1.30, ±0.725) |
| Chime | 18,748 | 1.988 × 2.690 | 主铃口 (0, 1.61, 0)，铃舌 (0, 1.518, 0) |
| Vine | 4,650 | 1.345 × 1.328 | 金结花心 (0, 0.55, ±0.218) |
| Crate | 16,688 | 1.120 × 0.778 | 奶滴徽记 (0, 0.38, ±0.454) |

线性顶点色包含近距离遮蔽，运行时使用 preparePaintColors。裂岩的亮缝由八瓣石块间露出的浅金岩芯形成，材质不带透明、发光或外部贴图。两只小铃口在 (−0.414, 1.757, 0) 和 (0.414, 1.893, 0)。

从仓库根目录试作，下列命令只在 valley/node_modules/lantern-relics 下生成模型和三张 CPU 预览。正式重建时删去两处 --draft，运行库会写入 game/assets，工程先保存在临时目录。用现有 valley/art/sanitize_blend.py 清除工程的文件浏览器路径并复开检查，再将副本放入本目录。

~~~powershell
& $blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/relics/build.py -- --draft --preview
python valley/art/relics/audit.py --draft
~~~

校验覆盖尺寸、根节点与材质、法线、颜色、索引和退化或重复面。贴地、碰撞、战技响应与实际帧率需在游戏内验收。
