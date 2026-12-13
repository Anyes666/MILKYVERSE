# 山野野餐与苔林谱架

[可编辑模型库](../../model/valley/第五只碗-山野野餐.blend) 有 7 个根、18 个网格。游戏加载 [GLB 模型](../../game/assets/supper-picnic.glb) 和[同版 JSON 转轴表](../../game/assets/supper-picnic.json)。顶点色保存在 `COLOR_0`，各分件均已归一化，GLB 中的分件平铺在原点。按转轴表设置父子关系和本地位移即可复原。Blender 源文件已组装好，根节点的展台排列仅供查看。

Blender 使用米制，正面 −Y，左肢 L 在 +X。下表为 Blender 静止状态包围盒，含装饰。转轴表的 `pivot` 是相对父节点的 Blender 坐标。转换到游戏坐标时取 `(x, z, −y)`。除踏石外，所有根的高度零点均在脚底。

| 根 | 宽 × 深 × 高（米） | 三角面 | 摆放与动作 |
|---|---|---:|---|
| Tangtang | 0.692 × 0.724 × 0.830 | 9,472 | 汤团獭头部绕颈部转动，双臂、双脚和尾巴分别挂在身体上。双眼与两套表情均跟随头部。 |
| Bounce | 3.300 × 3.329 × 1.341 | 11,526 | 琴菇的 BounceCap 在 0.781 米处压缩回弹，伞盖半径 1.65 米，中央落脚高度约 1.30 米。 |
| Stove | 1.717 × 1.241 × 1.178 | 9,294 | StoveSoup 含浮在汤上的菜，轴高 0.921 米。灶口在前侧约 (0, −0.58, 0.32)，锅柄、木勺留在底座上。 |
| Angler | 1.123 × 0.918 × 1.489 | 5,772 | 灯架与鱼篓连在同一块岸边木墩上。 |
| Nest | 1.473 × 1.431 × 0.697 | 6,590 | 汤团獭脚底放在草窝中心上方 0.109 米，正面留出口，后方有爪印旗。 |
| FordStone | 1.580 × 2.300 × 0.480 | 1,466 | 根在顶面中心。顶高 0，底高 −0.48，浅金脚印和箭头指向 −X。反向摆放时绕竖轴转半圈。 |
| MusicStand | 1.450 × 0.910 × 1.585 | 6,326 | 正面由左向右为水滴、风、叶、水滴，两页下方圆点依次标 1 至 4 拍。图案中心高约 1.24 米。 |

汤团獭走失时显示 `TangtangSad`，团聚时改为 `TangtangHappy`，两者互斥。眨眼只缩放 `TangtangEyes` 的竖轴。眼睛的局部转轴高 0.191 米，算上颈部为 0.546 米。预览里的招手动作由脚本摆出，游戏自行驱动分件。下图是 Blender 渲染，分组图按展示需要调整了各件大小。

![琴菇、石锅、岸灯、迷路的汤团獭、草窝与踏石](../../verification/valley/echo-3/art/supper/picnic.png)

[汤团獭归窝与笑脸](../../verification/valley/echo-3/art/supper/tangtang.png) · [苔林谱架正面](../../verification/valley/echo-3/art/supper/score.png)

## 重建与核验

在项目根目录使用 Blender 5.2 运行[生成脚本](../../valley/art/supper_picnic.py)。该操作会重写野餐模型库、游戏模型、转轴表、部件清单和三张预览。

```powershell
blender --background --factory-startup -t 8 --python-exit-code 1 --python valley/art/supper_picnic.py
```

脚本逐件检查流形边及导出属性，写出[部件清单](../../verification/valley/echo-3/art/supper/picnic.json)。本版另外独立读取 GLB 检查索引、顶点色、法线、三角形面积、分件名称和装配尺寸，并在 Blender 重开源文件核对父子与局部转轴。合计 50,446 个三角面，1,408,028 字节。[独立核验记录](../../verification/valley/echo-3/art/supper/picnic-check.json) 含本版文件摘要，重建脚本不会更新该记录。模型检查未覆盖游戏碰撞和实际镜头下的可读性。
