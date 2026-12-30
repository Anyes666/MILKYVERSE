# 奶花母树

母树沿弯曲的树脊分出四层花枝。树下可以看见五只金铃、青绿编绳和两面刻着「平安」「归来」「团圆」的家书。近景用网格折出五片花瓣和花心，远景保留不对称的花冠、垂穗和五只金铃，省去花瓣与小木签。

[MilkTree.blend](MilkTree.blend) 按近远景分集合，初始只显示近景。两棵树共用脚下原点，切换编辑时请隐藏另一棵。用顶点组分别选取根脊、皮纹、枝叶、花房、木签和铃，顶点色属性名为 Paint。[mother.py](mother.py) 中的 SPINE、BRANCHES 和 BELLS 控制骨架和挂饰。

## 接入

[游戏 GLB](../../../game/assets/valley-milktree.glb) 共 6,130,292 字节。每个根节点为一个三角网格、一个图元，材质双面，无纹理。游戏载入后使用 preparePaintColors 将线性 COLOR_0 转换一次。按米放置，正面朝南。Blender 的 (x,y,z) 导出为 glTF 的 (x,z,-y)。

| 节点 | 三角形 | 顶点 | 最高点 | 水平半径 | 高度 ≤ 2.8 m 的半径 |
|---|---:|---:|---:|---:|---:|
| MilkTree | 119,618 | 123,144 | 20.587 m | 11.723 m | 1.340 m |
| MilkTreeLod | 9,890 | 5,564 | 19.987 m | 11.430 m | 1.338 m |

半径向上取整至毫米，包含埋地部分。脚下留出半径 1.36 m 的树干位置。五只铃的 glTF 局部中心依次为 (-4.35,3.83,1.15)、(-3.69,4.65,3.81)、(2.93,3.62,0.68)、(4.53,3.89,1.18)、(-0.48,3.69,-4.17)，两档共用。布置动态光点时应用树的世界变换。

## 复建与检查

用 Blender 5.2 在仓库根目录运行。第一行覆盖生成的 GLB 和 Blender 工程，手改工程请另存。第二行只在临时目录重建，对照现有 GLB 的完整字节并复开现有工程。

```powershell
blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/milktree/build.py
blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/milktree/build.py -- --check
```

[build.py](build.py) 直接检查导出文件中的节点、三角形面积、索引、法线、顶点色、包围范围和体积。平地净空同时检查穿过 2.8 m 高度的边。坡地落点、摄像机与昼夜照明需在游戏里核对。
