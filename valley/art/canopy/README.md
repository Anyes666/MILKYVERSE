# 回响谷 · 六种树木

从左到右依次为溪岸栎、青冠栎、雾杉、金叶木、山脊杉、白桦。三行分别是近景、中景、远景。远景为一张随镜头转动的平面，玩家绕行时仍会看到同一面树冠。

![近中远景对照](levels.webp)

[近景大图](preview.webp)与上图均由 CPU 从导出的 [GLB](../../../game/assets/valley-canopy.glb) 读取几何和顶点色后绘制。预览近似晴天正午光，不含游戏的雾、风、遮挡裁切和地形。图集按每种树的一个固定方位烘焙，水平投影留在原先的 8.6 × 9.45 米范围内。转向和昼夜会让中远景切换时的外轮廓及亮度略有变化。

## 编辑与运行

- [Grove.blend](Grove.blend) 按景别分三个集合。为便于编辑，三组原件平铺在场景中。近景网格的顶点组可选中树干、皮纹、根系、根际新叶、分枝、冠层及叶梢。远景 RGBA 图集已打包在文件内。
- [grove.py](grove.py) 定义树形、配色、枝梢与固定种子。[build.py](build.py) 构建 Blender 网格与顶点组，导出后才移动编辑原件。[bake.py](bake.py) 用带深度测试的正交投影烘焙并检查导出结果。重建会覆盖本目录的生成文件及游戏用 GLB，请将手改工程另存。
- 原件单位为米，Blender 的 XY 为地面。导出到右手系 glTF 后坐标为 `(x,z,-y)`，树根原点归零。保留原版树位、缩放、旋转及树干碰撞半径。每个名称对应单网格、单图元，近中景需双面显示，`preparePaintColors` 对每份几何只转换一次。远景从 `TreeFar0` 的基础色纹理取得整张图集。
- `Tree0` 到 `Tree5` 为近景，`TreeMid0` 到 `TreeMid5` 为中景，`TreeFar0` 到 `TreeFar5` 为远景。三角数、顶点数和边界见 [meshes.json](meshes.json)。

## 重建

使用项目现有的 Blender 5.2、Python、NumPy、Pillow、SciPy。在仓库根目录运行以下命令。命令中的 `blender` 可替换为本机可执行文件路径。

```powershell
blender -b --factory-startup -t 3 --python-exit-code 1 -P valley/art/canopy/build.py
```

脚本校验 18 个名称、图元、索引、面面积、顶点色、法线、三角数、图集边缘、UV 和资产体积，并重新打开 Blender 工程检查打包图。构建成功后应在游戏内另行检查三个景别的切换、镜头绕树与日落效果。
