# 奶家物语 · 铜锅与蜜果篮

[游戏模型](../../../game/assets/valley-pantry.glb) · [可编辑工程](pantry.blend) · [网格校验](audit.json) · [部件接触与汤面检查](contact.json) · [工程复开](sanitization-report.json)

五个网格沿用饭铃节的暖木、青釉和奶滴纹。铜锅两面的奶滴印对应晾巾上的绣线图案，也出现在饮水槽正面。木勺留在炉边，只有汤、手捏月牙饺、萝卜花和葱圈随烹饪起伏。果篮以交替穿过立筋的藤条收成辫口，六颗蜜果各带凹蒂和叶片。饮水槽的低檐铺两排错开的鱼鳞瓦，竹管下方有水纹。铜色反光和水面亮纹使用顶点色与几何，均为静态。

| 节点 | 原三角面 | 新三角面 | 朝向与接入 |
| --- | ---: | ---: | --- |
| Stove | 7,706 | 13,044 | 炉膛朝 Blender −Y，右侧仍是菜篮 |
| StoveSoup | 1,588 | 4,444 | 按原层级装在 Stove 上，局部高度 0.921 米 |
| DryingRack | 4,132 | 19,564 | 两面绣花，五条巾沿 X 排开 |
| FruitBucket | 7,840 | 12,004 | 落地摆放，篮高 0.70 米 |
| RestTrough | 7,060 | 9,344 | 低檐在 −Y，饮水侧朝 +Y，水面高约 0.479 米 |

每件各取一份合计 58,400 个三角面，较原件增加 30,074 个。文件 1,791,384 字节。场上开销取决于实例数及视距。原件仍保留在 supper-picnic、supper-kit 和 supper-orchard 中。

## 编辑与核验

- [建模脚本](pantry.py) 复用 [营地工具](../campcraft/camp.py)、[钟庭雕刻](../monuments/carving.py) 和 [饭铃节几何](../supper_shapes.py)。可在 Blender 里用中文顶点组逐件选取。展台位置及汤的父子关系在导出后设置。请使用 [构建入口](build.py) 导出游戏资产。
- 游戏文件含五个同名根节点，每件一个图元，变换为单位矩阵。局部包围盒六个边界与原件逐个一致。Paint 写入线性 COLOR_0，接入沿用 preparePaintColors 和 [原灶台挂点](../../../game/assets/supper-picnic.json)。
- 构建时验证闭合流形边。按网格连接及三角面接触合并后，每件只有一组相连部件。镶嵌、绣线和榫接处保留必要搭接。锅壁检查在汤体局部高度 −0.010 米的截面进行，取静止和上下极限三个高度，各沿 96 个方向投射。汤体向内壁最少嵌入 0.985 毫米，到外壁最少余 20.267 毫米。该抽样针对汤面接缝。
- [独立校验脚本](pantry_audit.py) 从 GLB 读取实际顶点、颜色、法线与索引，检查有限值、重复面和退化面。已用 Cycles CPU 低分辨率预览四种陈设。地图遮挡、游戏光照及操作由运行时验收覆盖。

## 从仓库根目录重建

使用本机 Blender 5.2 和 Python。默认重写游戏模型和接触记录，编辑原件及可选预览先写入临时目录。清理步骤需使用新的输出目录，复开成功后复制到本目录。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$zstd = 'D:\Program Files\Git\mingw64\bin\libzstd.dll'
$tmp = 'valley/node_modules/lantern-pantry'
& $blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/pantry/build.py -- --preview
if ($LASTEXITCODE) { throw '模型生成失败' }
python -B valley/art/pantry/pantry_audit.py
if ($LASTEXITCODE) { throw '游戏文件校验失败' }
python -B valley/art/sanitize_blend.py --blender $blender --zstd $zstd --output "$tmp/clean" "$tmp/pantry.blend"
if ($LASTEXITCODE) { throw '编辑工程复开失败' }
Copy-Item -LiteralPath "$tmp/clean/pantry.blend","$tmp/clean/sanitization-report.json" -Destination valley/art/pantry
~~~

仅试作时给 Blender 的 `--preview` 后及独立校验命令末尾都追加 `--draft`，跳过清理和复制。该模式只写临时目录。
