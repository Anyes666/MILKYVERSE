# 奶家物语 · 回响谷的邻居

[运行模型](../../../game/assets/valley-neighbors.glb) 和 [可编辑工程](neighbors.blend) 共用旧版 [动作支点](../../../game/assets/supper-friends.json)。工程已按原支点建立父子关系，三位居民横排陈列，可用中文顶点组选择服装和道具。运行模型在陈列前导出，每位七个独立根节点，每个节点一个图元，使用线性顶点色。头部的斑纹、腮红和雪羽面罩与脸共用曲面，眨眼时虹膜、上眼线和高光一同缩放。

| 居民 | 三角面 | 造型与动作 |
| --- | ---: | --- |
| 哞哞 | 33,228 | 波浪褶厨帽、铜铃与双层包边围裙。长柄木勺随右手 |
| 呼呼 | 29,748 | 翎羽邮差帽、缝线帽檐、信封和奶滴锁扣。邮袋留在躯干，两翼可独立挥动 |
| 果果 | 34,190 | 叶脉、花朵、栗皮靴、五色蜜果。果篮固定于躯干，挥手时离开篮沿 |

共 97,166 个三角面，2,332,324 字节。三个站姿均检查脚底高度，单节点包围盒各端点相对旧版的最大变化约 3.41 厘米。Blender 5.2 的 CPU 预览覆盖正面、侧身眨眼挥手和背面。闭眼沿用游戏的 7.5% 高度，极近处仍可见压扁的细线。游戏中交谈、聚餐与掌舵的取景以运行版为准。

## 在项目根目录复现

下列命令会重建运行模型。给第一条 Blender 命令追加参数 `-- --draft`，并给校验脚本追加 `--draft`，可仅在临时目录中查看新模型及三张预览。草稿模式不生成工程。正式工程使用已有工具清理文件浏览器目录并复开，输出到空的 clean 目录。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$tmp = 'valley/node_modules/lantern-festivalfriends'
$zstd = 'D:\Program Files\Git\mingw64\bin\libzstd.dll'
& $blender -b --factory-startup -t 3 --python-exit-code 1 -P valley/art/festivalfriends/build.py
python valley/art/festivalfriends/check.py
python valley/art/sanitize_blend.py --blender $blender --zstd $zstd --output "$tmp/clean" "$tmp/neighbors.blend"
~~~

完成后在临时目录中查看 `studio.png`、`wave.png`、`back.png` 与 `clean/neighbors.blend`。保留原始 `supper-friends.glb` 用于尺寸对照。
