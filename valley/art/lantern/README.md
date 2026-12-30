# 奶家八位伙伴

[正面](front.png) · [背面](back.png) · [动作抽样](poses.png) · [八件信物随爆发展开](BellyChorus.png) · [导出核对数据](audit.json)

合照按两排从左到右排列。每个 Blender 工程保留每秒 40 帧的时间轴，19 段非线性动画按动作名分轨串放。金边奶滴胸针贯穿八套服装。

| 工程 | 造型 | 动作抽样 |
| --- | --- | --- |
| [绯灯](ember.blend) | 红狐的穗灯、白焰尾和金线褶裙 | BellyChorus |
| [泠汐](brook.blend) | 水獭的水手帽、燕尾飘带和锚纹披肩 | Greet |
| [逐羽](gale.blend) | 隼的飞行镜、分层羽翼和皮革邮袋 | Glide |
| [栗芽](moss.blend) | 松鼠的幼芽、雏菊、卷尾和铜壶 | Walk |
| [鸣弦](volt.blend) | 紫猫的音符耳坠和五弦小琴 | ReedDance |
| [雪绒](frost.blend) | 白兔的晶花、折耳和雪纹披肩 | Offer |
| [砂砾](dune.blend) | 穿山甲的叠鳞、石锤和皮围裙 | BellyDrum |
| [月眠](luna.blend) | 月蛾的弯月梳、渐变星翼和羽状触须 | Jump |

## 重建

从仓库根目录运行。需要 Python、NumPy、SciPy、Pillow、Blender 5.2 和 valley 现有的 Node.js 依赖。按本机安装位置设置 Blender 路径。重建会覆盖同名导出文件与工程，如有手工修改请先另存。

```powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
python -B valley/art/lantern/assemble.py
& $blender -b --factory-startup --python-exit-code 1 -P valley/art/lantern/studio.py
& $blender -b --factory-startup --python-exit-code 1 -P valley/art/lantern/studio.py -- grid
& $blender -b --factory-startup --python-exit-code 1 -P valley/art/lantern/studio.py -- grid poses
& $blender -b --factory-startup --python-exit-code 1 -P valley/art/lantern/studio.py -- grid skills
python -B valley/art/lantern/verify.py
node valley/art/lantern/verify.mjs
python -B valley/tests/heirloom_art.py
python -B valley/tests/bootwork_art.py
```

隔离预览时先把环境变量 `LANTERN_STAGE` 设为单独的目录绝对路径。此时游戏模型、头像、工程、合照及核对报告都在该目录读写。恢复正式路径前执行 `Remove-Item Env:LANTERN_STAGE`。单人重建时可给装配脚本附加英文 ID，给 Blender 脚本末尾追加 `-- ember` 等。合照和核对报告需齐备八人。使用 `-- grid draft back` 可快速检查正背面。

## 造型和材质

- [身形和剪裁](travellers.py)沿截面构建连续衣袖、手掌、褶裥和鞋面。袖管从肩到指端按截面过渡蒙皮。模型采用 glTF 米制坐标，Y 向上，正 Z 朝前。
- [头部](faces.py)将额纹、口鼻、两颊和颈部接在同一曲面上。[眼口](face_expression.py)贴合面部起伏，[耳尖和毛束](face_plumes.py)按物种分形。道具和披肩见[服装](wardrobe.py)、[金工和宝石](wardrobe_forms.py)、[翼羽与尾部](wardrobe_wings.py)。
- [后颈和耳背](groom.py)沿头骨后半圈重排截面，按物种调整毛束的走向、层次和渐变。绯灯的白焰尾与栗芽的卷尾各用一张闭合网格，顺着尾巴弧度调整外缘、短绒和尾根。砂砾的背鳞沿中脊隆起，尾甲的边缘交错。后颈、外耳和尾巴分别跟随原有头骨、耳骨和尾骨。饭铃挎包由[游戏](../../src/packView.ts)挂到胸骨上，单独打开角色工程时看不到。
- [表面处理](finish.py)在绑定姿态上用四档半径采样接触遮蔽，沿原网格平滑并烘入线性顶点色。眨眼层不参与遮蔽。布面、眼漆、发光珐琅和金属各占一个绘制分组。每个 GLB 内嵌一张 64×64 斜纹图，毛面避开纹样。织纹使用 16 位归一化纹理坐标和 KHR_texture_transform，眼部以 KHR_materials_specular 控制额外反光。金属保留漫反射分量以适应游戏里的天光和日光。
- [衣摆](hemwork.py)沿衣身下缘接出内衬、褶裥和外套开衩。[故事四人](story_stitches.py)和[邀约四人](draw_stitches.py)分别用绣线、领结、系带和肩扣表现身份。[靴面](bootwork.py)按每个纹样落点所在的三角形插值蒙皮权重，跟随脚踝变形。缝线沿用四组原材质。
- [角色动作](gestures.py)按掌心和肘部目标求解肩肘旋转，把每人的待机、行走、战技及爆发分别烘入骨骼。运行时按路程推进步相，急停的脚踝收步和肩部过渡交给引擎，在战斗开始时结束过渡。动作在制作端完成求解，游戏端仍按原第 3 帧和第 13 帧触发两种技能。
- [八件信物](heirlooms.py)依次为枫叶提灯、折纸船、带翅邮笺、橡果苗、金音符、六角冰晶、嵌金石锤与星盘。用胸骨下的独立挂点记录位置、转向和缩放，按待机、走路和施法时掌心的轨迹烘入关键帧。其他动作收起信物，砂砾把锤子别回身侧。信物沿用衣饰绘制分组。
- [装配](assemble.py)从[固定基模](../refined/base/party-frog.glb)读取骨架和 19 段动作时间轴，保留 Chest、Hand.L、Hand.R 等挂点，按造型增加耳部或触须、眨眼、尾部或翅膀的动作。三个拍击动作按服装厚度重设肩、肘和掌的击打弧线，沿用原蓄力与节拍。模型未包含原奶蛙网格、贴图及面部形态键。

## 验证范围

[信物检查](../../tests/heirloom_art.py)按约 48 Hz 采样 19 段动作。八人共 3,257 次信物可见的姿态。对网格顶点及三角形中心检查头部、外套截面和离地距离，核对握持点与手掌的偏移。见[逐动作报告](../../../verification/valley/lantern/rig/keepsakes.json)。抽样不覆盖所有发饰、衣摆与手指之间的接触。

[鞋面检查](../../tests/bootwork_art.py)把饰线与对应的鞋面三角形一起蒙皮，在 10,240 个姿态上沿法线测量间距。最小采样间隙 0.141 毫米，鞋底最低点没有因绣花改变。详见[逐人检查](../../../verification/valley/lantern/rig/bootwork.json)。

[摄影脚本](studio.py)从实际 GLB 回读模型，用 Cycles 在 CPU 上渲染透明头像和合照。保存后重新打开工程，检查织纹已打包、19 条轨道及多帧头骨位置。合照的灯光和展台仅用于展示。游戏光照、装备叠放与相机效果以游戏内为准。

[Python 检查](verify.py)核对文件散列、图片、动画时长、绑定矩阵、索引、三角形面积、法线、权重及关节数据。报告中的 lowestY 记录绑定姿态低于 0.36 米的顶点在动作各关键帧上的最低高度范围，单位为模型原生米，未叠加游戏偏置。palmGapX 记录三个拍击动作中，双掌样本沿脊柱局部横轴的最小间隔。样本取手骨权重超过 0.7 的布面顶点，此检查不覆盖整套服装的碰撞。[Babylon.js 无界面检查](verify.mjs)读取同一批 GLB，复核散列、四个绘制分组、纹理缩放与动作时长，并在每个动作四个时点检查节点变换。
