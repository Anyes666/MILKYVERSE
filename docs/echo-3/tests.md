# 3.0「第五只碗」交付验收

2026 年 12 月 13 日。包含结局剧透。安装包见 [EchoValley-3.0.apk](../../android-releases/EchoValley-3.0.apk)，更新内容见[版本说明](../../android-releases/3.0.md)。本页以交付脚本 `22a7b801d52b`、地图 `ca13446e68c8` 和样式 `7b358c4f75b8` 为准。下方专项分册中保留了开发阶段的结果。

## 两次从空档到饭后

| 检查 | 桌面 Chrome 161 | Android 16 安装包 |
| --- | --- | --- |
| 运行条件 | 1366 × 768，高画质，键盘鼠标 | 专用模拟器，飞行模式，WebView 133，逻辑尺寸 915 × 412，低画质，目标 30 帧 |
| 连续输入 | [1,431 条键鼠记录](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/inputs.jsonl) | [1,077 条触摸记录](../../verification/valley/echo-3/apk/touch/inputs.jsonl)，459 次按下、459 次抬起、159 次移动 |
| 途中进度 | [过溪招募](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/05-mouse.jpg)、[过桥](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/50-bridge-w.jpg)、[穿环](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/60-ring-2.jpg) | [引水](../../verification/valley/echo-3/apk/touch/08-spout2.jpg)、[阿斑](../../verification/valley/echo-3/apk/touch/36-aban.jpg)、[孤台](../../verification/valley/echo-3/apk/touch/62-wind.jpg) |
| 战斗 | [两印](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/78-drum.jpg)、[三印](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/94-drum.jpg)，[胜利](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/112-victory.jpg)时游戏钟 342.02 秒 | [两印](../../verification/valley/echo-3/apk/touch/80-drum.jpg)、[三印](../../verification/valley/echo-3/apk/touch/96-drum.jpg)，[胜利](../../verification/valley/echo-3/apk/touch/115-victory.jpg)时 349.95 秒 |
| 玩家触发结局 | [钟下应答](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/115-fifth-note.jpg)、[聚餐](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/118-dinner-1.jpg)、[结局](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/123-credits.jpg)，376.40 秒 | [报平安](../../verification/valley/echo-3/apk/touch/118-return-notes.jpg)、[第五声](../../verification/valley/echo-3/apk/touch/119-fifth-note.jpg)、[长桌](../../verification/valley/echo-3/apk/touch/121-table.jpg)、[最后一勺](../../verification/valley/echo-3/apk/touch/126-dinner-5.jpg)、[结局](../../verification/valley/echo-3/apk/touch/127-credits.jpg)，383.68 秒 |
| 重载后核对 | [桌边](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/124-reload.jpg)，实际耗时 381.73 秒。[完整记录](../../verification/valley/echo-3/expedition/20261213-211405-af05cc/report.json) | [桌边](../../verification/valley/echo-3/apk/touch/128-reload.jpg)，实际耗时 395.52 秒。[完整记录和逐张亮度](../../verification/valley/echo-3/apk/touch/report.json) |

两者从新建的独立测试档开始。驱动读取测试页的状态和地图，使用寻路函数决定下一次按键或触点，全程不写角色位置、战斗结果或剧情进度。四位伙伴到齐、三石、断桥、裂岩、双铃、两轮鼓印清空、邀请、聚餐均达成。胜利和结局的面板时长与游戏时钟相符。重载后核对队伍及进度，载入的构建一致，两份记录的错误列表为空。

上述用时反映已知路径的自动操作。测试压缩了阅读、找路与观察的时间。主线 15–25 分钟、慢逛 30–45 分钟仍是设计目标，需要真人首次试玩才能评估。

![回营聚餐，桌面高画质检查点截图](../../verification/valley/echo-3/field-desktop-high/reunion.jpg)

## 安装、旧版进度和相册

- 核对 [1.0、2.4、3.0 摘要](../../android-releases/SHA256SUMS)，3.0 共 40,300,529 字节。包名 `game.milkwa.echovalley`，版本代码 16。2.4 和 3.0 的 v2、v3 签名及证书摘要一致，3.0 通过 16 KiB 页面和四字节对齐检查。无权限声明，支持 arm64-v8a、armeabi-v7a、x86、x86_64。[包检查](../../verification/valley/echo-3/apk/inspection.txt)
- 以 Android 16、x86_64、宿主显卡加速的专用模拟器，关闭网络。先安装 [2.4](../../verification/valley/echo-3/apk/upgrade/02-2.4-camp.jpg)，采果，回到系统再停进程，[重开确认两颗果](../../verification/valley/echo-3/apk/upgrade/05-2.4-reopened.jpg)。直接覆盖安装 3.0，查看[三个旅程](../../verification/valley/echo-3/apk/upgrade/08-slots.jpg)。[旧位置与蜜果](../../verification/valley/echo-3/apk/upgrade/09-restored.jpg)保留，能够[向哞哞问饭帖](../../verification/valley/echo-3/apk/upgrade/10-greeting.jpg)。
- 正常启动的旅程二从[空档](../../verification/valley/echo-3/apk/album/second.jpg)出发。完成[营地照片委托](../../verification/valley/echo-3/apk/album/album.jpg)，用[系统文件选择器](../../verification/valley/echo-3/apk/album/picker.jpg)另存。取回的 [JPEG 原图](../../verification/valley/echo-3/apk/album/export.jpg)为 960 × 392、70,308 字节。按返回从相册回山谷，再按一次出现[退出确认](../../verification/valley/echo-3/apk/album/exit.jpg)。冷启动[继续旅程二](../../verification/valley/echo-3/apk/album/continue.jpg)，[照片和邮戳仍在](../../verification/valley/echo-3/apk/album/reopened.jpg)。
- 安装包测试驱动第一趟在胜利面板刚出现时还尝试点战技，修正状态采样时差后第二趟通过。抽查调试截图发现 WebView 调试接口遗漏 WebGL 画面。同一存档同一段聚餐切换到 Android 系统截屏能看到三维角色。改为异步抓取系统合成画面并检查亮度后第三趟从空档重跑，通过 40 张截图检查。表中安装包数据取第三趟。[测试应用和复现](../../valley/tests/apk_campaign/README.md)仅限同签名专用模拟器，测试应用运行后已移除。

## 构建、规则与局部复测

| 检查 | 结果与证据 |
| --- | --- |
| 可重建 | 从已提交的 Git 树导出源码、已构建文件和资源至空目录，复用现有锁定依赖离线完成 TypeScript 检查、打包。重建前后 41 项网页资源与签名包逐字节一致。[双重比对](../../verification/valley/echo-3/apk/rebuild.json) |
| 规则 | [142 项通过，失败与跳过均为零](../../verification/valley/echo-3/rules.txt)。含首领阈值、邀请和晚饭中断恢复、旧档、技能与存档隔离 |
| 已知路线 | [七趟回放](routes.md)均通过。四位伙伴分别独自打完首领战。全路线 140,753 个固定步，约 39 分 06 秒模拟时间，含支线、饭后切磋及钓鱼随机性 |
| 段落重测 | [桌面高画质](../../verification/valley/echo-3/field-desktop-high/checks-home-feast-landing.json)和[触摸低画质](../../verification/valley/echo-3/field-touch-low/checks-home-feast-landing.json)用测试存档检查报平安、聚餐六段台词、席后重载及风口落台 |
| 碗琴 | 三种视口验证录曲、接唱、静音、重载、首餐和重聚。[桌面](../../verification/valley/echo-3/song-final/desktop.json)、[844 × 390](../../verification/valley/echo-3/song-final/touch-844.json)、[866 × 308](../../verification/valley/echo-3/song-final/touch-866.json)。数字波形与触发顺序的验证不包含真人听感 |
| 原创模型 | [15 个工程](../../verification/valley/echo-3/art/libraries.json)逐份复开，清理本机目录以外的解压字节保持一致。检查[全谷布置点](../../verification/valley/echo-3/art/supper/scene.json)和[表演动作](acting.md) |
| 帧率 | [场景、环境与采样原始文件](performance.md)。实际手机的性能、发热、续航和不同系统 WebView 兼容性未验证 |

## 研发阶段分册

交付前先后检查了[独立盲玩](blind-review.md)、[后期复玩](blind-late.md)、[操作评审](playtest-review.md)、[键鼠路线](expedition.md)、[安卓浏览器](android.md)和[触控路线](touch-campaign.md)。这些记录包含此前发现的阻塞、测试驱动误判与修复原因，对应各分册当时的构建。两趟交付验收的 37 张键鼠截图与 40 张安装包截图均随仓库保留。早期运行报告记载当时拍摄的总数，仓库保留文档引用的画面和代表性日志。

- 冒险与引导可查[寻路](trail.md)、[磨坊](mill.md)、[石壁](cliffs.md)、[水路](riverside.md)、[战斗](combat.md)、[技能效果](spells.md)和[光照](light.md)。
- 旅途中的选择见[水帘邮局](postal.md)、[合奏](duet.md)、[野炊与垂钓](fishing.md)、[晚萤](fireflies.md)、[碗琴](song.md)、[相册](album.md)、[旅程](journeys.md)、[手记](folio.md)和[声音](audio.md)。
- 本版没有新增章节、联网账户、云同步、全语音配音或鸿蒙新包。安卓包使用同一套本地浏览器游戏资源，运行需要设备支持硬件加速的三维绘制。
