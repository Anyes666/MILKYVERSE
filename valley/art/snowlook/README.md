# 望雪台 · 双狐守灯

[Blender 工程](snowlook.blend)使用米制坐标，地面为 XY，北为 +Y。双狐抱灯面朝南偏内 18°，右灯关联左灯的网格。打开工程默认显示近景，远景对象以 Lod 结尾，已隐藏。灯上的卷花与地面嵌丝、本体分瓣、铜包边、石栏镂空、狐尾和羽片均有独立截面。颜色和近距离遮蔽信息在 Paint 顶点层。无贴图、动画、额外灯光或摄像机依赖。

## 接入

[游戏资源](../../../game/assets/valley-snowlook.glb)导出时所有节点都在原点，每节点一个图元。放置说明使用游戏规则坐标，转换到 Babylon 右手系时使用 (x, y, -z)。

| 对象 | 近景 | 远景 | 布置 |
| --- | --- | --- | --- |
| 圆台与两段石栏 | SnowLook | SnowLookLod | 规则 x 5、z 441，标高 36.1 |
| 双狐星灯，单灯网格复用两次 | SnowLight | SnowLightLod | 平台局部 x ±4.2、z +2.25，朝南向心转 18° |

平台半径 5.6 m，基座向下 1.8 m，拼花高 0.018 至 0.034 m。石栏沿半径 5.22 m 的弧线，自正北向东西两侧各 14° 至 53°，径向厚度至多 0.4 m。最窄开口超过 2.4 m。灯座最大半径 0.697 m，屋檐与风铃伸至半径 1.223 m，顶高 4.839 m。每个灯心位于 GLB 本地坐标 (0, 3.36, 0)，灯效由运行时决定。

[数值检查](audit.json)包括资源哈希、顶点与三角面数、法线、颜色、重复面、退化面、包围盒、模型位置与石栏范围。双灯加石台近景共 95,416 三角面，远景共 14,768 三角面。画面表现和帧率需以游戏现场验收为准。

## 重建

从仓库根目录执行，使用 Blender 5.2 和带 NumPy 的 Python。命令中变量为本地可执行文件及 Zstandard 动态库路径。正式构建写入游戏 GLB，并把待清理的工程置于本机工作目录。清理输出应选空目录，检查后再保留所需副本。

```powershell
& $blenderExe -b --factory-startup -t 3 --python-exit-code 1 -P valley/art/snowlook/snowlook.py
python valley/art/snowlook/audit.py
python valley/art/sanitize_blend.py --blender $blenderExe --zstd $zstdDll --output $newFolder valley/node_modules/lantern-lookout/snowlook.blend
```

仅试制可在第一行末尾追加 `-- --draft --preview`，第二行追加 `--draft`，跳过第三行。试制 GLB、CPU 预览和检查结果写入 `valley/node_modules/lantern-lookout/`。本次交付的工程已[清理本机目录并复开核对](sanitization-report.json)。
