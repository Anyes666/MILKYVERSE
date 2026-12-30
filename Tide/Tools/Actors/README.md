# 回响谷 Unity 角色导入

从 Unity 菜单选择 **Milk → Tide → Sync actors**，或以批处理执行
`-executeMethod Milk.Tide.TideModelImport.Sync`。该入口调用本机 Python 3.10、NumPy 和 Node.js 24，
只读 `game/assets/party-*.glb`、`game/assets/tide/catalog/*.glb` 及两套面部测量参数。
离线转换不联网，Unity Runtime 无需 Python 或 glTF 解析器。

- `Tide/Assets/Resources/Actors/<id>.tideactor` 由 ScriptedImporter 导入为原生 GameObject。
  可以直接 `Resources.Load<GameObject>("Actors/" + id)`。所有动作在根节点的 Legacy
  Animation 上，默认待机，不自动播放。骨名、大小写和片段名沿用 GLB。
- 预制体朝 +Z、Y 向上、根缩放为 1。模型、法线、四元数和逆绑定矩阵已统一反射 X。
  队员按 `valley/art/party-moves.json` 和 `valley/art/tide/party-moves.json` 的
  `scale` 在外层乘一次。居民已有 Stage 节点，保留自带比例。
- 顶点按影响权重降序归一化。阿斑保留八权重，动画质量设置应允许
  `QualitySettings.skinWeights = SkinWeights.Unlimited`。其余蒙皮网格上限四权重。
  奶蛋和阿鼠的稀疏表情导入为混合形状。透明金鱼写深度，避免后层鱼鳍叠透。
- 星雨九人和四位新队员复用 `valley/src/starSilkFace.ts` 与
  `valley/art/tide/faces.json` 内的静态测量值。仅这 13 位用第二套 UV 保存未蒙皮坐标。
  睁闭眼由材质 `_Lid` 控制，负值使用自动节奏，0 睁眼，1 闭眼。覆盖时对实例使用
  MaterialPropertyBlock，保留原有材质和其他覆盖值。
- `Actors/.tide-cache.json` 保存来源、转换脚本和各项产物的 SHA-256。
  缺失或改动的衍生文件在下一次同步时重建。已移除的来源不会触发自动删除。
  `Actors/_maps` 中的贴图由 Unity 按目标平台压缩，彩色图最长边 2048，数据图 1024，
  保留多级渐远纹理，关闭 CPU 图片副本。按需实例化，切区释放不用的引用。

## 轻量档

角色源模型先由 `prepare.py` 生成。同步菜单随后执行 `node Tools/Actors/travel.mjs`，读取名册和导入流，给 13 位有面部标记的旅伴各写一份 `Assets/Resources/Travel/*.tidelod` 索引。单独运行请从仓库根目录执行下列命令。

```powershell
node Tide/Tools/Actors/travel.mjs
node Tide/Tools/Actors/travel.mjs --check
```

复用既有的 meshoptimizer 1.1.1。缺少 `valley/node_modules/.starfall/package/meshopt_simplifier.js` 时可把 `MILKWA_MESHOPT` 指向对应模块的本地 file URL。已经导入的工程直接播放不需要此工具。每份索引记录源文件 SHA-256，Unity 在导入时比对，并从同一批原始顶点提取位置、法线、UV、皮肤权重及逆绑定矩阵。面部保护区内的三角形整片保留。金鱼和钓线保留原子网格。统计见[逐人记录](../../../verification/valley/tide/portrait/travel.json)。

场景中两套渲染器共享骨架和材质，每帧只显示一套。轻量档在游玩时启用简化的服装及身体，留影和角色展台使用原网格。Play Mode 在同一机位分别渲染原网格、轻量网格和空场，测两套前景的交并比，再检验拍照、返回和恢复精细档。此检查用于发现模型丢失或大幅错位，不足以判断脸型和运动。另看[照棠的转头、眨眼和实机画面](../../../verification/valley/tide/portrait/README.md)。

## 独立验收

`TideModelCheck.cs` 在 Tools 下，正常构建不编译。仅在名为 `QaProject` 的测试副本中，
将其与 `Assets/Tide/Editor/TideModel*.cs`、`TideTravelImporter.cs` 放到副本同名 Editor 目录，复制
`Assets/Tide/Shaders/Actor*`、`Tools/Actors/prepare.py`、`Tools/Actors/portrait_atlas.py`、`Packages` 和 `ProjectSettings`。
在副本的上一级按相对路径放置两套面部参数。环境变量 `TIDE_ACTOR_SOURCE` 可指向只含样本的
`game/assets` 副本，保留其内部子路径。批处理执行 `Milk.Tide.TideModelCheck.Run`，
需图形设备，结果在 `QaProject` 同级的 `report/`。

在仓库根目录执行以下命令，离线生成待机尺寸并比对原生采样结果。此检查另需 SciPy。
`--packed` 指向全量 100 个已转换的数据，`--native` 指向上述样本结果。来源哈希或
衍生件不一致时停止比对，避免把旧样本计入新版本。

```powershell
python -B Tide/Tools/Actors/audit.py --packed Tide/Assets/Resources/Actors --native valley/node_modules/.tide/unityimport/report
```
