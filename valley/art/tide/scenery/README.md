# 回响谷 · 离线景物制作

运行资源在 [Tide/Assets/Resources/Vistas](../../../../Tide/Assets/Resources/Vistas)，每件一份 VST2 网格。83 件另有实景烘焙贴图，14 件重设使用几何顶点色。调用 [TideVista.Place](../../../../Tide/Assets/Tide/Runtime/TideVista.cs)。范围与数量见[逐件清单](../../../../verification/valley/tide/vista/景物分配.tsv)。

## 重建

在工程根目录的 PowerShell 中运行。使用本机已有 Python、NumPy、Pillow、OpenCV 和 MSVC x64。离线动态库只在 `valley/node_modules/.tide/vista/` 使用，播放器不依赖它。脚本逐件处理，OpenCV 限制两个线程，数值库限制一个线程。原包只读，避免在 Unity 正在导入同一批资源时并行重建。

```powershell
& ./valley/art/tide/scenery/build_expose.cmd
python valley/art/tide/scenery/capture.py
python valley/art/tide/scenery/landforms.py
python valley/art/tide/scenery/rooms.py
& ./valley/art/tide/scenery/check.ps1
python valley/art/tide/scenery/audit.py --rehash
python valley/art/tide/scenery/repeat.py
```

单独改取景时可给 `capture.py` 和 `landforms.py` 同时传数字编号，例如 `5 33 74`。只有输入与取景参数保持不变时，才能用 `capture.py --resume` 续做。缓存包含取景颜色、深度、相机和诊断图，不进玩家包。改完重新检查同一角度、附近行走相机和远景遮边。

## 制作与取景

- 97 份 PLY 存的是 XYZ 和三角形索引，适合核查原始场景大致范围。云上岛链 084 的 PLY 顶点最高约在原点下 0.9 个单位，且不含材质和颜色。实景视深直接取 SPZ，不用 PLY 当游戏地板或阻挡。
- `expose.cpp` 专门处理这批训练好的 NGSP v3、零阶球谐资产。用包内的四元数、三轴尺度构造二维椭圆，近到远按透明度覆盖，累计覆盖超过 45% 时记录该像素的表面深度。从原件的 +Y 朝前、+Z 朝上转至 Unity 的 +Z 朝前、+Y 朝上。颜色换算与项目本地 Babylon 加载器一致。临时缓冲按件复用，不在手机上解码点云。
- `landforms.py` 根据手工取景、分区深度和轮廓边界重建有前后差的定向网格。外景按山腰、屋檐、塔身和海岸线处理天空。室内增加有厚度的边框与地台。村口、花铺、烤房和工作间换用自制图案。008 的取景避开原景左侧人形。近景用 `details.py` 构建可见侧面的花器、栏杆、灯、阀门、书册与石岸等。
- `rooms.py` 按底册重设 14 件，重建货格、暖灯、围坐长厅、检修间、圆窗等。按 24 个半球方向做顶点遮蔽。沿用空间布局线索，无需原图或点云贴图。
- 这些是可从正面小幅移动观察的景物。83 件实景只记录可见表面，不能环绕看背面、穿入室内，也不能提供可走碰撞。路网、室内空间、近景围挡和落脚面由各区实际场景提供。避免让玩家从侧边进入实景后面，外景底边放在山坡、岩石、海面或云层之后。

## Unity 契约

```csharp
GameObject view = Milk.Tide.TideVista.Place(parent, id, center, width, yaw);
```

- 坐标相对 parent，center 为前缘地平基准中点，宽度参数等比缩放，yaw 为度。yaw 为零时从 −Z 向 +Z 看。空旷处建议观察距离约 0.7 至 1.6 倍宽度。独立观景镜按宽度 1，目标点 (0, 0.28, 0.15)，072 和 095 下调至 (0, 0.15, 0.15)。左右转角尽量保持在 15° 内，俯角 3° 至 14°。独立视口要有适合天空镂空处的背景。
- 创建成功时只有一个 MeshRenderer。主场与观景镜同编号共享资源。销毁放置物或其父对象时释放引用，最后一个实例负责网格、材质与纹理清理。几何上传后释放 CPU 副本。贴图由 [TideVistaImporter](../../../../Tide/Assets/Tide/Editor/TideVistaImporter.cs) 设置 mipmap、透明边缘覆盖与 Android ASTC 6×6。WebGL 由 Unity 按目标纹理格式导入。贴图丢失或读取异常记录告警，返回空引用，调用方应保留退出操作。
- VST2 按小端写入。四字节标识后为顶点数、面数、贴图标志三个 uint16。每个顶点 14 字节，位置为三个 int16 除以 32767，UV 为两个 uint16 除以 65535，RGBA 为四个字节。最后一字节在 0 和 255 之间选择顶点色或纹理。每个三角形为三个 uint16。RGB 以显示色存储，着色器按工程色彩空间处理，线性雾使用场景参数。

本地校验记录见[实测说明](../../../../verification/valley/tide/vista/README.md)。来源、许可与对外分发仍须逐件核准。
