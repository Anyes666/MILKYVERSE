# 奶家物语 · 回响谷

奶蛙从溪边营地独自出发，第一位伙伴阿鼠把挑战书藏在了路旁的木匣里。沿溪谷找到奶蛋，再循着苔林里的风铃结识阿斑。等四位奶家人一起走到钟庭，你就能用一路学会的招式，打断石鼓守卫的冲锋。

**第三人称冒险 · 四人实时换人 · 安卓可离线游玩**　[下载安卓版 2.4](https://github.com/Anyes666/MILKYVERSE/releases/download/android-v2.4/EchoValley-2.4.apk) · [电脑试玩与开发](#本地试玩与开发)

![第一章溪边营地，奶蛙站在帐篷与营火旁，右侧三位伙伴尚未解锁](verification/valley/party-combat-2.4/desktop-new-game.jpg)

*第一章起点，桌面版游戏截图。和营火旁的哞哞说话，就能打听到挑战书的下落。*

## 第一章怎么玩

探索和招募走的是同一条路。去溪谷找奶蛋，需要先震开裂岩、击退守护兽；到了苔林，两处风铃的回声会把你引向阿斑。沿途可以采蜜果、收山藤修桥，也要攀上岩壁，从风口滑翔到孤台。集齐三枚回响石、招齐四位伙伴，钟庭的首领战才会开启。

每遇到一位新伙伴，战斗就多一种选择。奶蛙可以近身拍击，也能从远处吐水泡；阿鼠擅长穿过敌群；奶蛋能在重击落下前撑起蛋壳；阿斑则举起放大镜，标记远处敌人的弱点。

![安卓离线版四人出场截图，依次是奶蛙、阿鼠、奶蛋和举着放大镜的阿斑](verification/valley/party-combat-2.4/apk-roster.jpg)

*安卓安装包画面。点右侧头像就能换人，金色边框标出当前角色。电脑端按 1～4 切换对应队员。*

## 为什么要换人

四位伙伴各自保留生命、能量和技能冷却。换人时，已经放出的水泡会继续飞，蛋壳护盾也会护住接替上场的队友。设计上，每个人的上一招都可以为下一位伙伴创造机会。

| 遇到的情况 | 可以试试 |
| --- | --- |
| 几只小怪挤在一起 | 奶蛙用水泡打湿一只，再切阿鼠疾冲穿过去。**扩散回响**会伤到附近的小怪，也把潮湿传给它们。 |
| 守护兽旁边还有敌人 | 阿斑用手镜标记弱点，奶蛙再补水泡。**折光共鸣**会从目标身上弹向附近的敌人，两招的顺序也可以对调。 |
| 石鼓守卫正要出手 | 奶蛋先开盾，再切到攒够能量的奶蛙，靠近释放「雷霆狂笑」。**震荡共鸣**会消耗护盾，震开守卫的防御，露出鼓心。 |

![桌面编队界面，阿斑位于二号位，右侧展示普攻、战技、爆发及前移后移按钮](verification/valley/party-combat-2.4/desktop-party.jpg)

*脱战后按 C 调整队序。把常用的两位搭档排在相邻位置，交战时按 E 释放战技、按 Q 释放爆发。*

## 下载重大版本

| 版本 | 主要内容 | 安卓安装包 |
| --- | --- | --- |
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
```

| 目录 | 维护内容 |
| --- | --- |
| valley/src、valley/art | TypeScript 玩法、剧情、输入与界面，角色配置、动画生成和场景脚本 |
| game | 可直接托管的网页、角色模型、纹理、解码器和运行脚本 |
| model、source | Blender 原工程、导出模型、建模与参考对照脚本。根目录 index.html 是独立模型查看器 |
| valley/tests、verification | 规则测试、通关回放、双端验收与历史美术和性能证据。查看结果时对照版本和设备 |
| valley/android、valley/harmony | 安卓 WebView 容器与打包脚本、鸿蒙工程。2.4 的安装与离线验收覆盖安卓 |
| 交付、android-releases | 既有项目交付资料、重大版本的签名安装包及说明 |

[详细玩法、资源重建与测试说明](valley/试玩与制作说明.md) · [2.4 十四项验收](verification/valley/party-combat-2.4/专项验收.md)

## 安卓构建与版本维护

Windows 上使用 JDK、Android SDK Platform 36 和 Build Tools 36.0.0，设置 ANDROID_HOME，把 javac、keytool 放入 PATH。进入 valley 执行 npm ci，再运行 PowerShell 命令 `./android/build.ps1`。新开发机首次构建会生成本地签名。正式升级包须由维护者使用原发布签名构建，签名文件与密码通过 ECHO_SIGN_FILE、ECHO_SIGN_PASSWORD 在本机提供。

贡献者从 main 新建分支，提交源码及同步构建结果，发起拉取请求时写明玩家可见变化、复现步骤和测试结果。修改角色或地图时同步提交对应资源和生成脚本。大型玩法变更应跑规则测试和第一章回放，并记录目标平台的操作结果。

发布重大版本时更新 valley/android/version.properties，递增 versionCode，构建并验证签名。在 android-releases 添加 EchoValley-版本.apk、同名版本号的 Markdown 说明及 SHA256SUMS 新行。合并进 main 后 GitHub Actions 校验归档并创建独立 Release。已发布版本保留原文件；小修正常合入 main，无需添加安装包。
