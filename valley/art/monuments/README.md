# 回响谷 · 钟庭与山门

[运行模型](../../../game/assets/valley-monuments.glb)　[可编辑工程](valley-monuments.blend)　[几何校验](audit.json)　[活动范围](clearance.json)　[包围盒](manifest.json)

![钟庭、饭铃和石鼓](court.png)

饭铃口沿留空，仰视能看到钟舌。奶滴、两片叶和外圈构成家徽。铜制莲瓣围绕下沿，钟架采用三层弧瓦、起翘铜脊和两侧红穗。记忆石门的螺旋和裂岩门的金色裂隙分别对应回声和碎岩。每一件有单独的原点与一个顶点色网格。局部明暗用 12 条半球射线采样 32 厘米内的遮蔽，方向光、远雾与黄昏留给游戏处理。

| 原名 | 原三角形 | 新三角形 | 接入注意 |
|---|---:|---:|---|
| BellFrame | 360 | 21,904 | 柱心在局部 X 轴正负 2.47，游戏中放大 2.8 倍 |
| Bell | 1,756 | 10,828 | 原点在悬挂处，局部高度 5.1，空中琴菇也使用它 |
| CourtPillar | 108 | 5,742 | 六面石鼓沿用原实例和碰撞 |
| RiftArch | 332 | 12,480 | 独立封石仍由游戏控制 |
| MemoryArch | 11,534 | 16,968 | 螺旋保留，两面均可辨认 |
| FloralGate | 9,982 | 17,640 | 两根木柱与碰撞中心对齐，保留三铃与彩旗 |
| BridgeFrame | 1,088 | 14,004 | 立柱、两端落脚板和绳栏常驻 |
| BridgeDeck | 372 | 13,224 | 31 块桥板与底梁随修桥开关显示 |
| WindMast | 3,312 | 10,930 | 叶轮沿用 supper-kit 的 WindRotor，Blender 轴心 (0, −1.35, 7.15) |

计数按模型各一件，相比原先 28,844 个三角形，现为 123,720 个，增加 94,876 个。钟架比单件建议增量上限多 1,544 个三角形，用于保持三重瓦檐和双面飘穗。场上可见面数随实例数和相机改变。原模型库保留，加载时按原名替换，沿用 preparePaintColors 和 painted。不要将同一件重复实例化。

## 检查与预览

以下为 Blender 5.2 的 CPU 工作室渲染。渲染风车时直接读取原有六叶风轮，仅用于组装检查。场景取景、战斗遮挡、修桥交互和设备性能需在游戏中单独确认。

[饭铃仰视](casting.png)　[记忆石门和裂岩门](stone.png)　[花门与信风轮](festival.png)　[修复前](crossing-open.png)　[修复后](crossing.png)

- 导出检查覆盖无额外节点变换、每件一个图元、索引有效、无相同三角面、无退化三角形、顶点色和单位法线。
- 在 ±0.247 弧度内取 101 个摆角，钟身最大半宽为 1.9343，柱身内侧约为 1.984。杆件连接位置不在此项检查范围。
- 风轮轮毂之外的叶片与塔身，在旋转轴方向的顶点间隔约为 0.0362 米。门洞与桥栏数据是顶点坐标估计，不代表角色碰撞测试。
- Blender 的 XY 为地面，正 Z 向上。GLB 用 Y 向上，局部坐标转换为 (x, z, −y)。

## 复现

在工程根目录运行。沿用现有 Blender 5.2 和 Python，不需新增插件。正式构建会刷新本组运行模型与预览。仅试作可把第一条命令末尾加上 `-- --draft`，生成物只写入 `valley/node_modules/lantern-monuments/`。

```powershell
blender -b --factory-startup -t 3 --python-exit-code 1 -P valley/art/monuments/build.py
python valley/art/monuments/audit.py
python valley/art/sanitize_blend.py --blender $blenderExe --zstd $zstdDll --output $newFolder valley/node_modules/lantern-monuments/valley-monuments.blend
```

最后一步使用本机 Blender 和 Zstandard 动态库的完整路径，将独立可编辑副本写入新目录，清理文件浏览器路径并复开对比。当前交付的 [复开记录](sanitization-report.json) 与模型工程均已保留。
