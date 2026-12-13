# 第五只碗 · 饭铃节资产说明

所有形体在 Blender 5.2.0 LTS 里用脚本生成。原件使用真实网格与逐顶点颜色，含可单独选中的封闭网格块，未合并成实体打印模型。预览图由 Blender Cycles 直接渲染，使用展示灯光，物件总览按版面调整了各自的倍率。实际大小以清单为准。

[饭铃节源文件](../../model/valley/第五只碗-饭铃节.blend) · [场景 GLB](../../game/assets/supper-kit.glb) · [邻居源文件](../../model/valley/第五只碗-山谷邻居.blend) · [人物 GLB](../../game/assets/supper-friends.glb) · [分件坐标](../../game/assets/supper-friends.json)

## 饭铃节

![场景道具总览](../../verification/valley/echo-3/art/supper/festival.png)

用红瓦叠出锅盖，用青瓦斜脊和宽水轮区分磨坊。村口花、钟舌、桌布流苏和邮筒的小铃都用同一种铜金色。四只小碗各有饭粒与配菜，第五只碗有两片铜补丁、铆钉和裂纹，盛着鸡蛋、青菜和根茎。沿途可互动的引水碗复用这套釉面、纹样与修补痕迹。

[长桌近景](../../verification/valley/echo-3/art/supper/table.png) · [尺寸、边界和面数](../../verification/valley/echo-3/art/supper/manifest.json)

| GLB 节点 | 用途 | 宽 × 深 × 高，米 | 三角面 |
| --- | --- | --- | ---: |
| SupperHouse | 双窗花箱、铜铃、烟囱与锅盖瓦顶的圆屋 | 6.236 × 6.236 × 5.010 | 19,188 |
| MillHouse | 青瓦水磨主体 | 5.858 × 4.448 × 5.894 | 14,384 |
| MillWheel | 十四片桨板的水轮 | 2.882 × 0.873 × 2.933 | 6,320 |
| SupperTable | 四份小碗和补过的大碗 | 2.840 × 1.468 × 1.272 | 11,714 |
| SoupStall | 有轮子的条篷汤摊 | 2.928 × 1.825 × 2.614 | 6,470 |
| PostBox | 飞翼邮筒 | 1.453 × 1.019 × 2.241 | 2,826 |
| EchoBowl | 带底座的蓝釉碗 | 1.511 × 1.551 × 1.132 | 3,950 |
| FloralGate | 花束绕绳门楼 | 6.132 × 0.994 × 4.894 | 9,982 |
| WindMast | 风标塔与飘带 | 4.129 × 2.736 × 9.630 | 3,312 |
| WindRotor | 六片织物叶片 | 3.783 × 0.519 × 3.894 | 3,674 |
| MemoryArch | 缀苔石环 | 6.387 × 1.332 × 4.875 | 11,534 |
| RopePost | 绳桩与小铃 | 0.603 × 0.670 × 1.654 | 1,568 |
| DryingRack | 晾衣架 | 3.738 × 0.792 × 2.144 | 4,132 |

Blender 使用米，地面为 XY，向上为 +Z，正脸为 −Y。标准 glTF 导出后位置映射为 (x, z, −y)，正脸为 +Z。场景原件以基座为原点。两只轮子例外，都以轴心为原点，绕 Blender 本地 Y 轴转动。将下表的坐标作为子节点相对位置，随主体一起缩放与转向。

| 子件 | 主体 | Blender 轴心 | glTF 轴心 |
| --- | --- | --- | --- |
| MillWheel | MillHouse | (1.45, −2.05, 1.60) | (1.45, 1.60, 2.05) |
| WindRotor | WindMast | (0, −1.35, 7.15) | (0, 7.15, 1.35) |

按原尺寸，地面至 2.4 米高范围内，花门中央至少留出 2.62 米净宽，石环至少留出 3.14 米。按三角形投影保守取值，包含花叶。关卡缩放会改变实际间隙，碰撞体仍需在引擎中检查。

## 山谷邻居

![哞哞、呼呼和果果](../../verification/valley/echo-3/art/supper/neighbours.png)

| 身体节点 | 辨认特征 | 组装宽 × 深 × 高，米 | 三角面 |
| --- | --- | --- | ---: |
| Moomoo | 奶牛厨师，花形口袋、围裙背带、厨师帽和木勺 | 1.324 × 0.853 × 1.584 | 13,290 |
| Huhu | 灰蓝鸟邮差，羽毛帽、信封帽徽和斜挎小邮包 | 1.060 × 1.085 × 1.587 | 14,074 |
| Guoguo | 头顶双芽与白花，抱编织篮的果农 | 0.953 × 0.967 × 1.611 | 13,930 |

每位有身体、Head、Eyes、ArmL、ArmR、FootL、FootR 七个节点，用人物名作前缀。左右以角色自身为准，正面观察时 L 在画面右方。身体以地面为原点。Head 绕脖子转，Eyes 跟随 Head，缩放眼睛本地竖轴可以眨眼。手臂或翅膀从肩部转动，脚从胯部转动。哞哞的木勺在 ArmR，呼呼的包和果果的篮子随身体，果果手臂宜小幅摆动。

Blender 文件已建父子层级。两个 GLB 均为单位变换的独立节点，每件一个网格，一个绘制图元。用节点名查找，网格数据名另有 GEO- 前缀。人物须按 [JSON](../../game/assets/supper-friends.json) 的 parent 和 pivot 恢复父子关系，pivot 是父件局部 Blender 坐标，眼睛切勿再加一次头部偏移。导入器如果额外做了手性转换，应按引擎实际坐标适配。

[姿态抽查](../../verification/valley/echo-3/art/supper/pivots.png)展示转头、抬脚、展翼和眨眼。姿态只用于核对轴心，模型中没有烘焙动画。[分件清单](../../verification/valley/echo-3/art/supper/friends.json)

## 山谷守护者

[守护者源文件](../../model/valley/第五只碗-山谷守护者.blend) · [守护者 GLB](../../game/assets/supper-guardians.glb) · [分件坐标](../../game/assets/supper-guardians.json) · [分件清单](../../verification/valley/echo-3/art/supper/guardians.json)

![守卫与两种山谷生灵](../../verification/valley/echo-3/art/supper/guardians.png)

[团聚表情、转头与抬臂检查](../../verification/valley/echo-3/art/supper/reunion.png)

| 节点前缀 | 分件和动作 | 宽 × 深 × 高，米 | 三角面 |
| --- | --- | --- | ---: |
| Boss | 身体、Head、Eyes、Frown、Smile、Core、ArmL/R、FootL/R | 3.657 × 2.280 × 3.749 | 21,660 |
| Beast | 身体、Head、Eyes、ArmL/R 前爪、FootL/R 后爪、Tail | 1.465 × 2.543 × 1.361 | 11,438 |
| Wisp | 身体、Eyes、WingL/R、Tail | 1.845 × 0.838 × 1.279 | 5,042 |

守护者沿用老场景的正面方向，Blender 为 **+Y**，标准 glTF 为 **−Z**，角色左侧在 Blender −X。与村民共用父件局部坐标约定。风种精灵从地面上方 0.396 米到 1.675 米，组装时无需再加一整次悬空高度。两个预览为了排版单独抬高了精灵。

守卫的肩轴仍在 (±1.20, 0, 2.35)。鼓面用绳环和一圈铆钉固定，中心的铜铃用 BossCore 单独控制，轴心为 (0, 0.978, 1.751)。铃身的花与村民围裙上同款，守卫自己的围裙则故意缝得歪斜，留下橙色补丁和三道粗线。战斗用 BossFrown，团聚用 BossSmile。同一时间只显示一套眉嘴。两者与 BossEyes 都跟随 BossHead。在 Blender 里默认隐藏笑脸，GLB 中两组均导出，运行时须自行控制显示状态。

三种守护者共 23 件，38,140 个三角面，916,824 字节。[二进制几何核对记录](../../verification/valley/echo-3/art/supper/guardians-check.json)覆盖索引、顶点色、法线和三角形面积。已复开源文件核对全部分件父级和局部轴心，未改动原版造型库。

## 重建与核对

从仓库根目录使用 Blender 5.2 分别重建。下列命令会重新写出同名源文件、游戏资产、清单和预览，手工调整前先另存。生成器共用 [网格与颜色函数](../../valley/art/supper_shapes.py)。

~~~powershell
blender --background --factory-startup --python-exit-code 1 --python valley/art/supper_kit.py
blender --background --factory-startup --python-exit-code 1 --python valley/art/supper_friends.py
blender --background --factory-startup --python-exit-code 1 --python valley/art/supper_guardians.py
~~~

[几何核对记录](../../verification/valley/echo-3/art/supper/geometry-check.json)基于两份导出二进制逐件检查顶点、索引、颜色、法线和三角形面积。饭铃节共 13 件，99,054 个三角面，3,428,904 字节。邻居共 21 件，41,294 个三角面，1,016,836 字节。两包都不依赖外部贴图。资产级检查未涉及游戏渲染、碰撞、真机帧率和玩家操作。

## 编辑全谷

[可编辑全谷](../../model/valley/第五只碗-全谷.blend) · [营地取景](../../verification/valley/echo-3/art/supper/home.png) · [磨坊取景](../../verification/valley/echo-3/art/supper/mill.png) · [浅潭与出水道](../../verification/valley/echo-3/art/supper/pond.png) · [组装统计和布局摘要](../../verification/valley/echo-3/art/supper/scene.json)

打开全谷即可编辑，原件已随文件保存。按地形与流域、原野植被、山石与遗迹、村落、邻居、采集、敌人、任务点、取景分组。重复出现的物件共用网格，移动其中一座房子只影响该实例，进入编辑模式改顶点则会同步所有同款房子。若只改一处造型，先对该物件的网格数据执行“建立单用户副本”。任务点与飞信路线保留为空物体，需要显示时打开视图叠加里的“附加物体”。

[组装脚本](../../valley/art/festival_scene.py)读取[原场景模板](../../model/valley/回响谷-场景与生灵.blend)、九份新模型库（饭铃节、邻居、守护者、野餐、留声与灯会、水帘邮局、栗壳车、蜜果坡、六色碗琴）、[地图](../../game/assets/valley.json)、[邻居轴心](../../game/assets/supper-friends.json)、[守护者轴心](../../game/assets/supper-guardians.json)、[野餐轴心](../../game/assets/supper-picnic.json)和[村民坐标](../../valley/src/story.ts)。实例按地图中的 (x, y, z) 映射至 Blender 的 (x, z, y)，方向沿用原场景的 −a。水轮和风轮跟随主体。每只守护者能单独摆姿势，同名部件复用同一个网格。

[野餐库](picnic-art.md)在全谷中按用途分组。村落下分别有谱架、踏石、琴菇、汤锅、岸灯和草窝。伞盖和汤面是独立子物体。三只汤团獭位于山谷邻居下的 `kit0`、`kit1`、`kit2` 分组，直接读取地图中 `kind=lost` 的位置。每只獭都能分别显示笑脸或哭脸，默认隐藏笑脸。三只獭的 30 个部件共用 10 份网格。

在地形与流域下，每处瀑布分别有水幕、浅潭和出水道。浅潭的物体原点在潭心，出水道从离开潭面处起算。水面取自地图中由[河床脚本](../../valley/art/stream_beds.py)写入的 `pool` 与 `outlet`，静态版沿用[游戏水景](../../valley/src/waterfalls.ts)的断面与宽度，边缘延入河床。组装时直接读取已挖好的地形，避免重复改变地面高度。

脚本只输出全谷文件、核对记录和可选预览。地图改动后从仓库根目录执行下行，去掉末尾的 `-- --preview` 可跳过三张预览。

~~~powershell
blender --background --factory-startup --python-exit-code 1 --python valley/art/festival_scene.py -- --preview
~~~

本文件用于编辑静态场景。地形与路径读取实际高度网格，草地颜色、溪流和瀑布使用静态近似。桥面、尚未打开的箱子和全部敌人同时可见，未绑定某个玩家的进度。镜头、雾、远景山峰的运行时调位、战斗特效与流水动画由游戏端另行处理。近景预览仅在保存全谷以后隐藏距离相机超过 75 米的高细节植被。
