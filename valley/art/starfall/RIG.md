# 星雨 · 导入约定

每个角色在同目录的 `<id>.py` 提供 `def bind(p, f, uv, n, rgb)`，由 `bake.py` 调用。输入是保留原文件坐标和 UV 的精简网格，分别为 N×3 位置、M×3 三角面索引、N×2 UV、N×3 法线和 N×3 顶点采样色（sRGB，0 到 1）。均为 NumPy 数组，索引为整型，其余 float32。允许改动工作副本、重分片或补足遮挡面。返回 `p, f, uv, n, bones, weights`。拓扑不变时直接传回原数组。导出端按最强四项归一化。

* 工作缓存 `valley/node_modules/.starfall/<id>.npz` 有上述五个输入键。Python 环境用项目原有的 NumPy、SciPy。坐标 Y 向上，+Z 朝前，+X 为人物左侧（.L）。原坐标不缩放，整体落地和中心线偏移由导出端处理。
* `bones` 是按父到子的插入顺序排列的 dict，`{name: (parent_name_or_None, (x,y,z))}`，坐标是绝对空间旋转支点，静止局部四元数为单位。仅 Root 无父级，位于两脚中间地平面。指定主链为 Root → Hips → Spine → Chest → Neck → Head。左右两侧均为 Chest → Shoulder.L → UpperArm.L → Forearm.L → Hand.L，Hips → Thigh.L → Shin.L → Foot.L → Toe.L（.R 同理）。Shoulder 是锁骨内端，UpperArm 为肩关节，Forearm 为肘，Hand 为手腕，Shin 为膝，Foot 为踝，Toe 为前脚掌。
* `weights` 为 `{name: 一维 float 数组}`，长度同最终顶点数。权重非负、有限，和约 1。身体、衣服与发丝连接处要有缓冲。UV 接缝两侧同位置的顶点需同权重，刻意分离的封口几何除外。
* 次级骨用 `Hair1.L, Hair2.L, ...`，后发中间使用 `.C`，可另用 `Braid1.R, Curl1.L, Ahoge1.C, Ribbon1.R, Cape1.L, Skirt1.F, Skirt1.B, Skirt1.L, Skirt1.R, Skirt2.FL, ...`。F 前、B 后。骨数建议 < 78。导出端按前缀分别赋予动态，可在同一文件额外提供 `def accents(pose, t, phase, drive, turn, clip)` 针对单件调节。pose 为骨名到 xyz 欧拉角度数组的 dict，t 秒，phase 0..1，drive 0..1，turn -1..1。附加道具骨务必注明用途。
* 人物 ID 分别是 `eve` 伊芙琳、`verna` 薇尔娜、`sunny` 晴铃、`peach` 桃绒、`aster` 星柚。模型输出 `game/assets/party-<id>.glb`。源文件保持只读。
