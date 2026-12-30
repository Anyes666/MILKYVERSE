# 风起千屿

《风起千屿》是游戏正式名称。回响谷是主世界地名，寄往明天是本期体验版名称。

## 寄往明天 1.3.0 体验版

[下载安卓测试包](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Android.apk)　·　[下载电脑同步版](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Desktop.zip)　·　[启动与地图复测](verification/valley/wind-thousand-isles-13/README.md)

电脑端请完整解压 Desktop.zip，双击「启动风起千屿.bat」。需要 Python 3.10 或更高版本，以及支持 WebGL 2 的浏览器。安卓端请下载 Android.apk。已有测试版请保留原存档。

### 从源码运行

- [Unity 工程](Tide/) 使用 6000.3.30f1。原谷网页源码在 [valley](valley/)，使用 Node.js 24，进入该目录后执行 `npm ci`、`npm test`、`npm run build`。
- GitHub 自动生成的源码包不包含编译好的 Unity WebGL 大文件。可将同版 Desktop.zip 内的 `game/tide/Build/d98f77214ed80a6e` 目录复制到仓库相同位置，再运行根目录的启动脚本。自行构建 WebGL 后可执行 `python Tide/Tools/Desktop/install.py --source Tide/Builds/Web`。
- 运行资源随当前体验版提供，第三方景物素材的授权范围尚待核实。原始制作素材、签名文件和个人存档未随本次版本上传。

## 历史版本

### 潮游 1.1 · 安卓体验版

[在安卓模拟器里玩](在安卓模拟器里玩回响谷.bat)　·　[安卓测试 APK](交付/奶家物语-回响谷-潮游1.1-安卓测试版.apk)　·　[在 Unity 里玩](在Unity里玩回响谷.bat)　·　[电脑同步包](交付/奶家物语-回响谷-潮游1.1-电脑同步版.zip)　·　[试玩与制作说明](Tide/README.md)

从晾潮埠出发，过桥穿过纸门，或者向右沿溪找鲸门。沿无钟海的栈道向前，给驮星湾招手，等它低头就能登上鲸背。要回家，点左上「退出」就能回到原来的门外。穿过晾潮埠南侧的东岭旧道可以继续旧谷里的旅程。

这次开放 25 位旅伴试用，保留原有故事。安卓使用独立测试包，请保留原安卓应用及其存档。电脑完整解压后双击「启动回响谷·潮游.bat」。在本机也可直接使用 [Unity 工程](Tide/)。

[本机实测与限制](verification/valley/tide/README.md)　·　[看画面和录屏](verification/valley/tide/index.html)　·　[照棠原模与修正对照](verification/valley/tide/portrait/README.md)

## 旧谷 · 主世界 1.0

**电脑浏览器版 · 主世界 1.0**　[本机进入山谷](http://127.0.0.1:8765/game/) · [第一次怎么玩](valley/主世界1.0试玩指南.md) · [本地验收](verification/valley/unified-1/README.md)

从溪边的桌子出发。跟着金色标记敲响小屋的门，下次打开地图时，桥对岸等着你的可能就是那封没有写收件人的信。48 站故事、回响石与聚餐连成一条主线。按 M 找人，走到身边按 F。双击根目录的 **启动回响谷.bat** 就能启动本机服务。

## 安卓历史版本

下方的 3.0 安装包和图片记录原安卓版本。它们不包含本次主世界整合。

**3.0 · 第五只碗**　[下载安卓离线版](https://github.com/Anyes666/MILKYVERSE/releases/download/android-v3.0/EchoValley-3.0.apk) · [电脑试玩](#本地试玩与开发) · [操作与卡关提示](valley/试玩与制作说明.md) · [版本验收](docs/echo-3/tests.md)

溪边有个规矩，回家一个，就敲一下碗报平安。那晚涨大水，哞哞只听见四声。现在桌上摆好四只小碗，还有一只打着铜补丁的大蓝碗。阿鼠写了张饭帖，收件人一栏空着。

![安卓 3.0 游戏截图，营火旁哞哞请奶蛙过溪找饭帖，长桌上放着五只碗](verification/valley/echo-3/apk/upgrade/10-greeting.jpg)

*安卓 16 模拟器离线画面。已经玩过 2.4 的话，请直接覆盖安装。旅程一沿用旧进度，想从头听故事可以选另一本空白旅程。*

## 安卓 3.0 的第一章怎么玩

和哞哞打招呼，踩过溪边的石头，去木匣旁找阿鼠。剩下的路自己挑。引水让磨坊转起来，跟阿斑听苔林里的回家歌，或从东面的风口起飞。山谷里有三枚回响石，每一枚都记着涨水那晚的一段声音。

![山顶俯瞰，奶蛙刚穿过第二道风环，前方是孤台和第三枚回响石](verification/valley/echo-3/expedition/20261213-211405-af05cc/60-ring-2.jpg)

*穿环后松开方向，飞到台面上方再收翼。桌面版 3.0 键鼠全程记录。*

找齐四位伙伴和三枚石头，再去山顶。钟庭的鼓印亮起时，可以跑进光圈敲印，等金圈出现时敲碗应答，也可以引石鼓撞响它。**战后记得亲手敲响饭铃，回营地桌边开饭。** 路上寄出的信、找回的旧物和你录的曲子都会影响这顿饭。

沿途还能顺着水声找邮局，带小獭回窝，或跟阿鼠的影子赛跑。遇到守护兽，试着在它扑来时接一拍，再分它一颗蜜果。地图和手记里可找下一处想去的地方，饭后也能继续。

## 为什么要换人

四位伙伴各自保留生命、能量和技能冷却。换人时，已经放出的水泡会继续飞，蛋壳护盾也会护住接替上场的队友。设计上，每个人的上一招都可以为下一位伙伴创造机会。

| 遇到的情况 | 可以试试 |
| --- | --- |
| 几只小怪挤在一起 | 奶蛙用水泡打湿一只，再切阿鼠疾冲穿过去。**扩散回响**会伤到附近的小怪，也把潮湿传给它们。 |
| 守护兽旁边还有敌人 | 阿斑用手镜标记弱点，奶蛙再补水泡。**折光共鸣**会从目标身上弹向附近的敌人，两招的顺序也可以对调。 |
| 石鼓守卫正要出手 | 奶蛋先开盾，再切到攒够能量的奶蛙，靠近释放「雷霆狂笑」。**震荡共鸣**会消耗护盾，震开守卫的防御，露出鼓心。 |

脱战后按 C 或点队伍头像调整编队，电脑用 1～4、手机点右侧头像换人。迷路时按 G 或点碗，听回声、看路标。音量调低时还有文字与图形提示。

## 下载重大版本

| 版本 | 主要内容 | 安卓安装包 |
| --- | --- | --- |
| [3.0](android-releases/3.0.md) | 第五只碗、自由顺序解谜、钟庭应答、回营团聚、三本独立旅程 | [下载 3.0 备份](https://raw.githubusercontent.com/Anyes666/MILKYVERSE/main/android-releases/EchoValley-3.0.apk) |
| 2.4 | 三段招募剧情、四人即时轮换、独立生命与技能、三种战斗共鸣 | [下载 2.4](https://raw.githubusercontent.com/Anyes666/MILKYVERSE/main/android-releases/EchoValley-2.4.apk) |
| 1.0 | 最早留存的可玩安卓版本，供体验原始冒险与对照 | [下载 1.0](https://raw.githubusercontent.com/Anyes666/MILKYVERSE/main/android-releases/EchoValley-1.0.apk) |

[GitHub Releases](https://github.com/Anyes666/MILKYVERSE/releases) · [安装包 SHA-256 校验值](android-releases/SHA256SUMS)。本仓库的首次源码快照对应 2.4。1.0 保存了原签名安装包，缺少该版独立源码快照。后续只归档新增章节、角色体系、核心玩法等重大变化。

## 本地试玩与开发

安装 Python 3 后，Windows 双击根目录的启动回响谷.bat，或从根目录执行以下命令，再打开 http://127.0.0.1:8765/game/ 。

```sh
python valley/serve.py --open
```

修改游戏请安装 Node.js 24 和 npm，在项目根目录运行以下命令。浏览器加载 game 下的构建结果，修改源码后需要重新构建。

```sh
cd valley
npm ci
npm test
npm run build
node tests/journey.ts
node tests/journey.ts --explore
node tests/journey.ts --all
node tests/unified_journey.ts
```

| 目录 | 维护内容 |
| --- | --- |
| valley/src、valley/art | TypeScript 玩法、剧情、输入与界面，角色配置、动画生成和场景脚本 |
| game | 可直接托管的网页、角色模型、纹理、解码器和运行脚本 |
| model、source | Blender 原工程、导出模型、建模与参考对照脚本。根目录 index.html 是独立模型查看器 |
| valley/tests、verification | 规则测试、通关回放、双端验收与历史美术和性能证据。查看结果时对照版本和设备 |
| valley/android、valley/harmony | 安卓 WebView 容器与打包脚本、历史鸿蒙工程。3.0 发行为安卓与浏览器 |
| 交付、android-releases | 既有项目交付资料、重大版本的签名安装包及说明 |

[项目状态](docs/echo-3/STATE.md) · [故事与结局（含剧透）](docs/echo-3/world.md) · [玩法设计](docs/echo-3/design.md) · [研究资料](docs/echo-3/research/index.md) · [工程结构](docs/echo-3/architecture.md) · [可编辑的全谷](docs/echo-3/supper-art.md#编辑全谷) · [性能记录](docs/echo-3/performance.md)

[详细玩法、资源重建与测试说明](valley/试玩与制作说明.md) · [2.4 十四项验收](verification/valley/party-combat-2.4/专项验收.md)

## 安卓构建与版本维护

Windows 上使用 JDK、Android SDK Platform 36 和 Build Tools 36.0.0，设置 ANDROID_HOME，把 javac、keytool 放入 PATH。进入 valley 执行 npm ci，再运行 PowerShell 命令 `./android/build.ps1`。新开发机首次构建会生成本地签名。正式升级包须由维护者使用原发布签名构建，签名文件与密码通过 ECHO_SIGN_FILE、ECHO_SIGN_PASSWORD 在本机提供。

贡献者从 main 新建分支，提交源码及同步构建结果，发起拉取请求时写明玩家可见变化、复现步骤和测试结果。修改角色或地图时同步提交对应资源和生成脚本。大型玩法变更应跑规则测试和第一章回放，并记录目标平台的操作结果。

发布重大版本时更新 valley/android/version.properties，递增 versionCode，构建并验证签名。在 android-releases 添加 EchoValley-版本.apk、同名版本号的 Markdown 说明及 SHA256SUMS 新行。合并进 main 后 GitHub Actions 校验归档并创建独立 Release。已发布版本保留原文件。小修正常合入 main，无需添加安装包。
