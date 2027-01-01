# 风起千屿 · 寄往明天 1.3.2

当前可玩入口只有 Unity 主世界。按 [操作说明](Tools/Desktop/渠道试玩.txt) 试玩，查看 [本次实测](../verification/valley/wind-thousand-isles-132/index.html) 与 [1.3.1 存档接续说明](../verification/valley/wind-thousand-isles-131/README.md)。版本码 32，电脑构建 `d36d9a97cbe591d4`，仅供本地测试。

- 「旅行设置 → 自定义布局」可修改 21 组操作和显示控件，布局按本机保存。常规触控、轻量画质与电脑端共用布局计算，预览不触发战斗。调整后在真实设备上再确认手感。
- 游戏图标原件为 [星柚与小满](Assets/Brand/StarCat.png)。Unity 构建脚本配置普通、圆形与自适应图标，电脑由装配脚本复制同一原图。角色参考为项目原设「蓝发星星猫」。

- 营地长桌、现场的行记、回信、邀约和培养均留在主世界。三座门继续连接各自的地区，退出回到进入的门外。请从主世界继续开发。
- 在根目录运行 `python -B Tide/Tools/Desktop/launch.py`，或双击「启动风起千屿.bat」。主世界服务只提供当前构建。浏览器接续旧档需同一用户资料、来源和旅程编号。旧档不回写。
- 本轮用 Unity 6000.3.30f1 的独立副本运行 Play Mode、Android 和 WebGL。将 `Assets`、`Packages`、`ProjectSettings` 复制到各自空目录，排除 `Assets/StreamingAssets/game`、`Assets/Plugins/Android/OldValley.aar`、`Assets/Characters` 和这三项对应的 .meta。最后一项目录是本机未完成的模型工作区。保留原工程和原始素材。运行 `Milk.Tide.TideCheck.Run` 检查游戏，构建用 `Milk.Tide.TideBuild.Player`。包含旧网页的副本会拒绝打包。
- 通过 `node Tide/Tools/Journal.mjs --check` 核对内容。电脑用 `python -B Tide/Tools/Desktop/install.py --source <WebGL副本>/Builds/Web` 装配。安卓用 `python -B valley/android/tideUnity.py --verify-apk <APK路径>` 检查。历史剧情回归由 `valley/tests/adventure_browser.py` 在临时端口运行，不接入玩家服务。

<details>
<summary>历史构建和旧版测试记录（不适用于 1.3.2）</summary>

## 风起千屿　寄往明天 1.3.0 体验版

[安卓测试包](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Android.apk)　·　[电脑同步包](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Desktop.zip)　·　[更名复测](../verification/valley/wind-thousand-isles-13/README.md)

本轮停在人物与世界的体验验收。Mate 70 Pro 由玩家本人验收。五位初见玩家的独立理解和无奖重玩仍待观察。新主线、支线和正式经济迁移尚未开启。

## 本次复测范围

版本码 30，电脑构建 `d98f77214ed80a6e`。本地体验，保留旧剧情和原旅程记录。安卓精细档稳定 60 帧尚未验收。120 帧为实验选项。

- 在溪边营地选地图上的花门，跟路穿林。再试从飞燕原到空车始发站，路线绕过玄月雪栈南坡护栏。手动上桥仍然走原来的坡道。
- 可到东岭南坡看烤房、书舍、花茶小灶和浅池，到晾潮埠进高窗书屋，在倒花城走灯花南街。地图和观景器中的素材参考不代表每栋房子都能进入。
- 开发复查可在单次 `Milk.Tide.TideCheck.Run` 设置环境变量 `TIDE_BRUSH_RUN=forest01`，查看 `Builds/PlayCheck/Brush/forest01` 下的记录。另一次设置 `TIDE_ROAD_PROOF=1`、`TIDE_ROAD_NAME=roads01`、`TIDE_WARD_PIXELS=1`、`TIDE_WARD_SIGHT=1` 复走原谷。每次换新标签，单独运行，完成后清除环境变量。
- [静态光照工具](Tools/SunStudy/README.md)与运行时分开。灯花南街在本次模拟器和 Chrome 的实包测试里有一批网格与编辑器顶点数量不同，自动保留基础着色。应用不会向错位网格写入预计算颜色。

## 先玩一圈

- 可选一本空白旅程，从溪边营地用简千折出发。旧档会回到原安全点。新练习可以用免费四人队完成，长桌旁的旧友和其他原有角色仍保留在原旅程。
- 桌边按 F 入座，再按 F 分汤，C 交谈，R 翻旧物，L 进入原旅程，空格起身。需要继续原结局、邀约或正式聚餐时，进入原旅程后使用原来的记录。通过「保存并返回主世界」带回领队与队序，探索队伍按可用席位显示，探索奖励不写回原旅程。
- 起身后绕过汤摊，找能看见书架的红瓦圆屋。正门能直接走进，侧窗是「固定窗扇」的练习地点。电脑按住鼠标右键拖动、滚轮缩放，安卓在右侧空白处拖动、双指缩放。
- 按 C 或点右上多人图标，进「编队」。选席位和头像，再点右下的替换按钮。新档就能试齐 13 人。按 1–4 或点右侧头像可切换当前四席。沿用原队时先点「切回练习队再替换」。
- 按 M 或点左上地图，选择地点后按 T 或点「跟路」，自己移动会中止。原谷 48 站可按编号找。沿东岭到晾潮埠，可去高窗书屋和炉边起居室。跟路会停在纸门、花门或鲸门前，落地后从正中正常步行穿门。三个异界共 12 个副本、21 关，点左上「退出」回到原门外。
- 电脑一次只开一个游戏页。若从原旅程回程时另一页正在保存，保留回程页，先在另一页保存并关掉它，再回到回程页点「重新加载」。队伍和落脚点的回程记录自离开原旅程起有效十分钟。
- 旅行设置提供音乐、环境、角色语音和音效四项音量。精细画质先试 60 帧。安卓 120 帧是试验选项，网页跟随显示器。内置 60 秒自测记录游戏循环，暂停菜单、加载和后台期间不计时，屏幕实际呈现另测。
- 电脑完整解压后运行「启动风起千屿.bat」，保留服务窗口。需要 Python 3.10 或以上及启用硬件加速的 WebGL 2 桌面浏览器。Unity 使用 [原场景](Assets/Scenes/EchoValley.unity)，在编辑器内检查新世界。原旅程网页往返请用安卓包或电脑同步包。

---

## 以下为归谷 1.2.3 的历史说明


[安卓测试包](../交付/奶家物语-回响谷-归谷1.2.3-安卓测试版.apk)　·　[电脑同步包](../交付/奶家物语-回响谷-归谷1.2.3-电脑同步版.zip)　·　[用 Unity 玩](../在Unity里玩回响谷.bat)　·　[实测与差距](../verification/valley/return12/README.md)

[新版声音与风叶翼验收](../verification/valley/impact15/README.md) · [25 位旅伴逐个试听](../verification/valley/impact15/index.html) · [地区原声](../交付/归谷1.2.1-地区配乐/试听.html)

普通攻击和重击分开发力与兵器声，挥空只听破风，命中才有撞击。战技和爆发读同一位旅伴的招式台词。旅行设置可分别调节音乐、音效、环境音、角色语音。单听兵器时，保留音效，把另外三项调到零。跳起即展翼，空中再按跳跃进入滑翔，落地收起。

## 从原来的长桌开始

新旅程从回响谷溪边营地出发。沿用测试包旧档会读回上一次的安全落点。为了保留进度，想从头体验可以选一本空白旅程。长桌前按 F 或点「原旅程」，能继续先前的剧情、邀约和聚餐。选择「保存并返回主世界」后，旅伴页可以沿用刚才的队伍顺序和出战者。空位显示「试用借位」。

| 想看什么 | 在游戏里怎么走 |
| --- | --- |
| 老地图和新街区 | 营火旁向圆屋走，过溪桥沿旧路上东岭。按 M 打开地图，选纸门后按 T 跟路。经过东岭栈道到晾潮埠，手动移动可以打断跟路。 |
| 两间可以进去的屋子 | 地图首页第 5 项指向育苗廊南面的高窗书屋，从北面进去看拱窗、石壁炉和扶手椅。第 6 项指向炉边起居室，走进南门，看双书柜、茶桌、熊猫和窗外。 |
| 三座门 | 主世界只有回响谷。靠近纸门、花门、鲸门后，亲自穿门去纸风群岛、倒花城、无钟海。地图只指路。点异界左上「退出」回同一座门外。|
| 角色与战斗 | 按 3 切荀照棠，按 C 再点眼睛看正脸和八个动作。追踪「挂穗试刃」试连击、格挡、战技与爆发。到倒花城找白瓷步偶，到无钟海试骑驮星湾。|
| 探索记录 | 四区各有八枚星贝和一条巡游路线。在设置里查「星贝手记」。观景器可以查看世界素材，场景内可以走到的范围以道路、门洞和碰撞为准。详见[逐件核对](../verification/valley/return12/landscape/README.md)。 |

## 启动

- **安卓**　安装本机 Unity 测试 APK，横屏运行。包名为 `game.milkwa.echovalley.tideunity`，版本 1.2.3，版本代码 25。支持 ARM64、x86_64。左下推摇杆移动，右侧空白处拖动转镜，双指缩放。设置中可调画面、声音和帧率。精细 60 为目标，120 是试验档，实际帧率以设备测量为准。
- **专用模拟器**　[启动脚本](../在安卓模拟器里玩回响谷.bat)只启动已安装的版本。验收用独立临时实例，退出后不会把测试安装或进度写回日常实例。核对版本时以本页 APK 与[校验记录](../verification/valley/return12/build/delivery.json)为准。
- **Unity**　双击根目录「在Unity里玩回响谷.bat」。也可用 Unity Hub 添加本目录，打开 [EchoValley](Assets/Scenes/EchoValley.unity) 点播放，或选「回响谷 → 进入试玩」。点击 Game 窗口取得焦点。场景在播放时生成。手动开编辑器时，进原旅程需要在根目录运行 `python valley/serve.py --host 127.0.0.1`，启动脚本已包含这一步。
- **电脑**　完整解压同步包，双击「启动回响谷·潮游.bat」。需要 Python 3.10 以上、支持 WebGL 2 且启用硬件加速的桌面浏览器。保留服务窗口，在[本机入口](http://127.0.0.1:8765/game/tide/)等待首次加载。直接打开 HTML 无法启动 Unity。

键鼠用 WASD 移动，右键拖动转镜，滚轮调整距离。X 切换步行，Shift 闪避或持续冲刺，空格起跳展翅，再按滑翔。J 或鼠标左键攻击，U 重击，E 战技，Q 爆发，Tab 锁定，1 到 4 切人，F 交互。C 旅伴，M 地图，T 跟路，P 留影，Esc 设置，F2 帧率。原旅程沿用[原操作](../valley/主世界1.0试玩指南.md)。

## 存档与边界

三本旅程相互独立。Unity 自由探索与原旅程按槽号衔接，各自记录进度。原旅程仍由包内旧程序运行，电脑使用同源页面，编辑器打开浏览器。回传队员顺序和出战者，不在两个系统间写通训练资源、招募或剧情。安卓旧独立应用的私有存档不会自动迁移，请保留原应用。浏览器要沿用同一主机名、端口和用户配置。设备之间没有云同步。

## 继续维护

运行源为 [Runtime](Assets/Tide/Runtime/)，锁定的编辑器版本见 [ProjectVersion.txt](ProjectSettings/ProjectVersion.txt)。[场景接口](场景接口.md)和[景物表](景物表.tsv)记录区域分工。执行顺序如下。

1. 读[开发规范](../回响谷开发规范.md)。旧谷、旅伴或旧道有变动时先在 `valley` 用 Node.js 24 跑构建和回归，再从根目录执行 `python -B valley/android/tideUnity.py`，更新原生桥和内置离线资源。原图重烘依次执行 `node Tide/Tools/oldValley.mjs`、`node Tide/Tools/ValleyGround.mjs`、`node Tide/Tools/ValleyProps.mjs`。保留旧谷原件和历史验收目录。
2. 角色按[绑定和烘焙](../valley/art/tide/旅伴烘焙.md)、[Unity 导入](Tools/Actors/README.md)处理。眼鼻轮廓可用 `python -B valley/art/tide/check_petal.py` 复核。远处居民与机关的网格从原件用 `node Tide/Tools/Actors/distant.mjs` 重烘，追加 `--check` 可逐件校验。名册和字库由 `python -B Tide/Tools/bake.py` 更新。不要直接修改编译后的模型或运行包。
3. 用独立测试工程或关闭交互式编辑器后执行下方命令。Play Mode 检查启用图形，不加 `-quit`，结束时自行退出。检查日志结束码及遗漏点。角色动作另用 `Milk.Tide.TideCheck.Reel`，再执行 `python -B Tide/Tools/QA/reel.py 输出.mp4` 编码。全员录制时将进程环境变量 `MILK_TIDE_REEL` 设为 `roster`，编码器加 `--roster`。
4. 构建使用 [TideBuild](Assets/Tide/Editor/TideBuild.cs)。安卓工程需要 Android Build Support、SDK、NDK 和 JDK，电脑同步工程需要 WebGL 模块。独立的电脑构建副本排除 `Assets/StreamingAssets/game`，由同步包另带旧谷，避免重复装载。安卓须包含它。本机 SDK 在 `D:\anzhuo`。不要在模拟器长测中关闭可能重启 ADB 的编辑器任务。
5. 从同一来源收集 `Tide/Builds/Tide.apk` 和 `Tide/Builds/Web`。先核对上一次产物并单独留档。依次执行 `python -B valley/android/tideUnity.py --verify-apk Tide/Builds/Tide.apk`、`python -B Tide/Tools/Desktop/install.py`、`python -B Tide/Tools/Desktop/package.py --refresh-proof`、`python -B Tide/Tools/Desktop/package.py --check`。分离构建时，装配脚本加 `--source` 指向 Web 目录，打包前设 `TIDE_APK` 指向实际 APK。最后执行[双端实测](../verification/valley/return12/README.md)。

```powershell
# 在仓库根目录执行，MILKWA_UNITY 指向已安装对应平台模块的 Unity.exe
& $env:MILKWA_UNITY -batchmode -projectPath "$PWD\Tide" -force-d3d11 -executeMethod Milk.Tide.TideCheck.Run -logFile "$PWD\Tide\Builds\check.log"
& $env:MILKWA_UNITY -batchmode -projectPath "$PWD\Tide" -nographics -buildTarget Android -executeMethod Milk.Tide.TideBuild.Player -quit -logFile "$PWD\Tide\Builds\phone.log"
# TIDE_WEB_PROJECT 指向已同步的独立电脑构建副本
& $env:MILKWA_UNITY -batchmode -projectPath $env:TIDE_WEB_PROJECT -nographics -buildTarget WebGL -executeMethod Milk.Tide.TideBuild.Player -quit -logFile "$PWD\Tide\Builds\desktop.log"
```

音源和烘焙顺序见[声音制作说明](Tools/Sound/README.md)。本机测试包沿用晾潮埠主题，加入地区配乐、旅伴台词和分层动作声。第三方素材仍待逐件核实改作和分发许可。没有发布、外发或正式签名。当前阶段到体验验收为止，等待用户确认后再按主线优先、支线后置继续。

</details>
