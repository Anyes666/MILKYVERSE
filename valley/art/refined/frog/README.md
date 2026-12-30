# 奶蛙 · 溪岸鼓手

[正面](front.png) · [背包](back.png) · [脸部](face.png) · [可编辑工程](frog.blend) · [核对数据](audit.json)

## 造型与来源

输入为 [3.0 奶蛙原始游戏蒙皮](../base/party-frog.glb)，与初次备份的 SHA-256 一致。保留原来的黄色梨形轮廓、绿色眼圈、小细嘴、浅色圆肚、棕色四指和三趾。沿原身体网格细分并调整脸颊及嘴角，重新绘制肚皮与雀斑，虹膜渐变和倒影跟随眼球。上眼睑带可闭合的细线。原始手指、脚趾与辅助关节沿用各自的蒙皮权重。

围巾按肩颈截面放样，使用亚麻经纬贴图，前襟是金边奶滴。腕带和脚环沿手足材质缝线生成，分别限定在对应关节附近采样。背后为带睡垫、皮带和睡莲扣的旅行包。

## 动作与检查

- 39 根骨骼、挂点层级和反绑定矩阵与原版一致。19 段动作逐轨对照时间和插值方式，16 段的所有采样值也一致。游戏模型共 88,319 个三角形，5,610,608 字节。
- [左拍](BellyLeft.png)、[右拍](BellyRight.png)及[双拍](BellyDrum.png)原来会把手掌送进腹部。仅修改这三段两侧的 ShoulderFlex、UpperArm、ElbowFlex、Forearm、Hand 旋转轨。按原上臂动作提取有符号的打击与蓄力曲线，重新确定上臂、前臂和手掌弧度，保留原打点和手指动作。其余抽查为[挥手](Wave.png)、[行走](Walk.png)、[滑翔](Glide.png)、[用餐眨眼](Taste.png)和[招呼](Greet.png)。
- 三段各取 13、14、21 个原采样点。对变形后的手部顶点，取最近腹部网格顶点的切平面估算有符号间距，单位为原生模型毫米。负值表示进入该切平面内侧。双拍第 9 个时间间隔末，左、右手最深处分别由约 −106 毫米减到 −6.67、−6.52 毫米，手指最近处约 +1.22、+1.17 毫米。原贴腹姿态保留腕内侧的局部交叠，三段全程最深约 −46 毫米，手指最深约 −2.8 毫米。此法只估算局部接触，不覆盖全部三角形相交、插值时刻或游戏中附加的装备。
- 图片由 Blender 5.2 使用 CPU 从游戏 GLB 导入并渲染。头像为 384 × 384 透明 WebP。工程保留 19 条非线性动画轨道，时间轴标记对应片段。引擎灯光与实机性能需在游戏中另行检查。

## 重建

在仓库根目录运行。需要项目已有的 NumPy、SciPy、Pillow 与 Blender 5.2。重建将更新同名 GLB、头像、工程和验证图。人工修改的工程请先另存。

```powershell
python -B valley/art/refined/frog/weave.py
blender -b -t 5 --factory-startup --python-exit-code 1 -P valley/art/refined/frog/studio.py
blender -b -t 5 --factory-startup --python-exit-code 1 -P valley/art/refined/frog/studio.py -- motions
python -B valley/art/refined/frog/audit.py
```
