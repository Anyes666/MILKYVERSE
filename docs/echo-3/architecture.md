# 3.0 工程结构与重建

## 从输入到画面

1. [标题](../../valley/src/index.html)与[旅程选择器](../../valley/src/journeyMenu.js)根据当前旅程进入冒险页。[入口](../../valley/src/main.ts)建立存档、地形、镜头与界面，加载 Babylon.js 9.38.1 的本地构建。沿用现有角色骨骼、解码器和浏览器输入，选型依据见[开源调研](research/tech.md)。
2. [输入](../../valley/src/input.ts)与[触屏布局](../../valley/src/touchLayout.ts)将键鼠和触点汇成每步的方向、按下与持续按住状态。[模拟](../../valley/src/simulation.ts)每秒推进 60 步，限制积压，菜单暂停。显示按[帧率调度](../../valley/src/frameRate.ts)取样，60 帧及以上插值。安卓安装包可用原生时钟。
3. [世界](../../valley/src/world.ts)负责高度和碰撞。[问路](../../valley/src/trail.ts)采用八邻接网格搜索并复用工作数组，已修吊桥和裂岩开启会影响路线。[敌人](../../valley/src/enemy.ts)的近身判断、冲刺扫掠、预警和应答共享招式数据。[两轮鼓印](../../valley/src/drum.ts)在伤害跨越阈值时截断，同帧后续攻击不能跳过解印。
4. [饭铃节](../../valley/src/festival.ts)协调地点交互、演出和旅途目标。[回声、旧物和规则](../../valley/src/supper.ts)按地点保存。[手记](../../valley/src/fieldbook.ts)与[引路](../../valley/src/guidance.ts)读同一份进度。[镜头和表演](../../valley/src/render.ts)只读故事状态，使用[统一座位和节拍](../../valley/src/homecoming.ts)。[声音](audio.md)在本地合成，文字承载对白。
5. [构建脚本](../../valley/build.mjs)先生成资源版本号，再打包脚本和样式，最后按内容摘要改写 HTML 引用。本机网页与安卓容器都读取这套资源。仓库固定构建结果和直接拼接的文本字节，避免在新系统检出后换行符与摘要不符。

## 存档与恢复

[旅程一](../../valley/src/journeySlot.ts)沿用原数据库。旅程二、三有不同后缀。测试使用独立名称。[事件写入](../../valley/src/save.ts)在同一 IndexedDB 读写事务内读取最新状态、验证动作和写入修订。内存档用于规则测试与存储不可用时的临时会话。照片单独保存在[旅程相册](../../valley/src/albumStore.ts)，饭铃与部分偏好使用浏览器本地存储。

| 已写入的事实 | 下次进入 |
| --- | --- |
| 已有对应的回响石 | 补齐该地机关进度，已解开的路继续开放 |
| 已击败守卫，尚未邀请 | 到古钟下敲铃，重播四音和第五声 |
| 已邀请，尚未完成晚饭 | 营地入暮，可在桌边开席 |
| 看完或主动跳过晚饭 | 保留结局，开放重聚与切磋 |

聚餐开场只存安全位置和队伍。离开应用、切换旅程或网页重载不会把开场标作宴席已结束。参见[中断检查](../../valley/tests/supper.test.ts)和[三份旅程](journeys.md)。

## 画面与资源

[高、中、低三档](../../valley/src/settings.ts)的像素比上限分别为 1.5、1.25、1，缩放因子为 1、1.08、1.35。地形按分块和坡度调整细分。植被实例、树冠、瀑布、岩层及粒子按距离与画质切换细节。碰撞、任务、可行动范围与存档规则一致。实测见[性能记录](performance.md)。

地图 X 东、Z 北、Y 向上。Blender 使用 XY 地面，运行时的 Babylon.js 右手坐标为 (x, y, −z)。[全谷编辑本](supper-art.md#编辑全谷)对齐发布地图的 5,660 个布置点。三处瀑布、任务点和生灵分组可编辑。游戏实际加载分件二进制 glTF 文件与地图数据。

| 想改什么 | 从哪里改 |
| --- | --- |
| 地形与落点 | 依次运行 [布局](../../valley/art/layout.py)、[地面烘焙](../../valley/art/ground_light.py)，再用 Blender 运行 [全谷组装](../../valley/art/festival_scene.py)。关卡扩展见 [饭铃节位置](../../valley/art/festival_layout.py) |
| 四位伙伴与二十段新动作 | [伙伴表演、预览和验证](acting.md) |
| 邻居、石鼓、磨坊与道具 | [饭铃节](supper-art.md)、[山野野餐](picnic-art.md)、[留声与灯会](echo-art.md)、[水帘邮局](post-art.md) |
| 栗壳车、蜜果坡、挎包、碗琴 | [栗壳车](cart-art.md)、[蜜果坡](orchard-art.md)、[挎包脚本](../../valley/art/trail_pack.py)、[信物预览](../../verification/valley/echo-3/art/pack/pack.png)、[挎包清单](../../verification/valley/echo-3/art/pack/manifest.json)、[碗琴](song.md) |

[15 份工程复开检查](../../verification/valley/echo-3/art/libraries.json)逐份记录原始和交付摘要。公开前用 [Blender 5.2 路径清理工具](../../valley/art/sanitize_blend.py)把文件浏览器保留的目录重置为相对路径，复核其余解压字节一致。美术清单中的工程摘要对照公开副本。全谷保留追加来源的相对路径记录，实时外链库和缺失对象均为零。工具需指定本机 Blender、Zstandard 库、独立输出目录和待处理的本项目工程。

## 验证和安卓构建

[启动、操作和依赖说明](../../valley/试玩与制作说明.md)列出主要命令。日常检查在 `valley/` 执行 `npm test`、`npm run build`、`node tests/journey.ts`。加 `--all` 跑带支线的一整趟。构建预览用 `npm run build -- --preview`，单独输出到忽略目录，避免替换正在被验收的网页。

Windows 安装 Java 开发工具包 17、Android SDK 36、Build Tools 36.0.0，设置 `ANDROID_HOME`，把 javac、keytool、adb 放入 PATH。PowerShell 7 从项目根目录运行下列命令。首行默认重新构建网页。要直接打包当前已验证的网页，另加 `-UseBuiltGame`。

~~~powershell
./valley/android/build.ps1 -Offline
python valley/tests/apk_assets.py 交付/奶家物语-回响谷-3.0.apk
~~~

[安卓容器](../../valley/android/app/src/main/java/game/milkwa/echovalley/ValleyActivity.java)拦截本地资源请求。导出照片由用户在系统文件选择器指定位置。游戏无网络和存储权限声明。正式升级需延续原签名。全新开发机创建自己的本地签名后只能覆盖同一密钥签署的版本。公开仓库不包含私钥、密码或调试测试包。
