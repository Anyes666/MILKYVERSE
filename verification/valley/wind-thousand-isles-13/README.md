# 风起千屿　寄往明天 1.3.0 更名复测

2026-12-30　游戏正式名称为《风起千屿》。回响谷保留为地名，寄往明天为本期体验版名称。更名不推进剧情。旧版安装包、证据与原插画保留原名。

[安卓测试包](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Android.apk) · [电脑同步包](https://github.com/Anyes666/MILKYVERSE/releases/download/fengqi-v1.3.0/Fengqi-Qianyu-1.3.0-Desktop.zip) · [交付文件校验值](build/delivery.json) · [安卓包内容](build/current-apk.json)

## 启动与读档

- 安卓应用标识仍为 `game.milkwa.echovalley.tideunity`，版本码 30，版本名 1.3.0。应用名由清单和系统应用列表分别确认。仅在专用 Android 16 测试模拟器覆盖安装。安卓工具不识别中文文件路径，安装时采用文件名为 QA01.apk 的副本。安装后的文件与交付 APK 的 SHA-256 一致。
- 模拟器上原测试旅程 2 仍在。点「启程」回到花门前，打开地图，再返回现场，运行记录未发现错误。[应用列表](android-apps.png) · [标题](android-title.png) · [花门](android-world.png) · [地图](android-map.png) · [返回](android-back.png)
- 电脑同步包解压到空目录，运行包内启动程序，以独立 Chrome 配置打开 1600 × 900 的正式入口。用回车进入营地，按 M 打开地图，再按 Esc 返回，浏览器测试未报告异常。[标题](desktop-title.png) · [营地](desktop-world.png) · [地图](desktop-map.png) · [返回](desktop-back.png)
- [原谷横屏](old-title.png)与[原谷竖屏](old-phone.png)保留原画，调整取景后用页面文字显示新名。检查了桌面、超宽、平板、手机横竖屏及窄屏共六种尺寸，另看了两种尺寸的加载页。网页入口保留原存档键与旅程槽。

## 构建复核

- [Unity Play Mode 标题](play-title.png)的字库已包含「屿」。Play Mode 通过 5,343 项检查。原谷 Node.js 24 测试 1,252 项通过，构建成功，本地服务 6 项测试通过。
- Unity 采用独立构建目录，沿用 1.3.0 的角色范围，未引入开发中的独立 Characters 素材。安卓构建中的 8,918 个 Assets 与 Packages 文件逐项一致，包内原谷 2,966 份资源通过校验。
- 电脑构建 `d98f77214ed80a6e` 的 2,980 个源文件中，只有安卓专用的 `Assets/Plugins/Android/OldValley.aar` 与安卓构建目录不同，差异位于 classes.jar。该插件不参与 WebGL 运行，电脑包不含 AAR 或 APK。交付 ZIP 中 2,982 项通过校验。
- 复验交付文件可在工程根目录运行 `python -B -X utf8 Tide/Tools/Desktop/package.py --check`。旧的本地构建缓存不用作本次交付。

本次仅复测更名涉及的入口、启动与地图操作。未连接实体手机，未验证玩家的个人存档或重测帧率。