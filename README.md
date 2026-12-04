# 奶家物语 · 回响谷

第一章是可离线游玩的第三人称冒险。玩家从溪边营地出发，陆续招募阿鼠、奶蛋和阿斑，利用换人、护盾和三种回响共鸣挑战石鼓守卫。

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
