# 第五只碗 · 蜜果坡

[可编辑 Blender 工程](../../model/valley/第五只碗-蜜果坡.blend) · [游戏模型](../../game/assets/supper-orchard.glb) · [重建脚本](../../valley/art/orchard_kit.py)

蜜果用金橙色心形轮廓、双叶和蓝布结辨认。青釉小碗正反面有金麦与水滴，口内可见汤和三片香叶。藤筐的提把与篮沿由两种藤色编织，蓝布垂在篮沿，里面装六枚蜜果。饮水槽用低背檐让出取水一侧，两根磨圆木墩各有麻绳和花结小铃。坡地篱笆用两根弯木和两根埋桩组成，幼苗从一枚裂开的种核中抽出卷叶。

![蜜果坡道具合景](../../verification/valley/echo-3/art/orchard/hillside.png)

## 尺寸和挂点

Blender 以米为单位，XY 为地面，Z 向上。饮水槽的取水侧朝 Blender +Y，对应导出 glTF 的 −Z 和游戏北方。手持蜜果的蓝结及小碗的主装饰朝 Blender −Y。每套资产在二进制 glTF（GLB）中各占一个顶级网格、一个绘制图元，使用红、绿、蓝顶点色，可复用游戏的通用顶点色材质。工程中的各个工件保留中文结构组，以便选择和编辑木槽、花结、汤面等部件。

| 节点 | 宽 × 深 × 高，米 | 原点与局部高度 | 三角面 |
| --- | --- | --- | ---: |
| `HoneyPear` 手持蜜果 | 0.25 × 0.23 × 0.31 | 包含叶片的外接盒中心，−0.155 至 0.155 | 1,254 |
| `LittleBowl` 尝汤碗 | Ø0.37 × 0.165 | 碗腹中心，底面 −0.071，碗口最高 0.094 | 3,078 |
| `FruitBucket` 藤筐蜜果 | Ø0.82 × 0.70 | 底面中心，0 至 0.70 | 7,840 |
| `RestTrough` 饮水槽 | 2.40 × 1.10 × 0.77 | 底面中心，取水侧为 +Y，水面高度约 0.483 | 7,060 |
| `MeadowRail` 坡地矮篱 | 2.60 × 0.39 × 1.12 | 地面中心。桩底 −0.35，地上最高 0.77 | 4,076 |
| `PearShoot` 交友苗 | 0.36 × 0.32 × 0.45 | 底面中心，0 至 0.45 | 1,118 |

![尝汤碗、手持蜜果、交友苗及藤筐特写](../../verification/valley/echo-3/art/orchard/table.png)

![饮水槽取水侧、低背檐与卷绳](../../verification/valley/echo-3/art/orchard/trough.png)

## 验证与重建

- 六件合计 24,426 个三角面，GLB 为 680,404 字节。Blender 5.2.0 LTS 复开工程后核对了尺寸、单位变换、顶点色、索引、法线与封闭边。饮水槽开口取 9 个点，均直接命中高度约 0.483 米的水面。小碗开口取 9 个点，首个接触面为汤面或其上的香叶。矮篱按中心点放在沿木篱轴向 20% 的平面坡上，较浅一侧的木桩尖还有约 0.10 米埋入坡面。[几何与高度记录](../../verification/valley/echo-3/art/orchard/manifest.json)
- 系统 Chrome 用项目的 Babylon.js 加载并绘制了六件资产，核对单图元、尺寸、顶点色转换和克隆共享几何。坡面测量采用几何平面，场景摆放、交互和手机负载由游戏内验收确认。[浏览器记录](../../verification/valley/echo-3/art/orchard/browser.json)

在仓库根目录运行以下命令可重建资产、Blender 预览和检查记录。添加 `-- --check` 可只复开工程与模型进行核对。添加 `-- --assets-only` 可跳过预览渲染。手工编辑的工程请先另存，以免重建时覆盖。

```powershell
blender -b --factory-startup --python-exit-code 1 -P valley/art/orchard_kit.py
python verification/valley/echo-3/art/orchard/browser_check.py
```
