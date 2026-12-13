# 《奶家物语：回响谷》主线触屏实测

**新版 Android 16 模拟器全触屏主线通过。** Chrome 在同一个空白试验档里完成四人、三石、修桥、两轮鼓印和聚餐，游戏时钟 395.10 秒到达结局，实际经过 408.50 秒完成刷新核对。旧版胜利页需要上滑，新版同一横屏视口可以直接点“去敲饭铃”。这是已知路线的单次通关，实体手机仍待验证。

## 新版 Android 16 模拟器复测

2026 年 12 月 13 日 19 时 48 分 50 秒，复制当时构建的 `game/` 到 8768 独立回环服务。运行脚本、地图、样式的 SHA-256 摘要分别以 `75ad871a2e95`、`fa08403a8bbe`、`238a7f8c7728` 开头。[分段记录和版本摘要](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/report.json)与[触点记录](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/inputs.jsonl)来自同一个独立新档。

| 游戏秒数 | 触摸输入与结果 |
| --- | --- |
| 18.30 至 82.72 | [招募阿鼠](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/05-mouse.jpg)后移动到三只引水碗的出水侧，各触摸一次交互提示。碗口方向依次为 [1、3、1](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/06-spout0.jpg)、[1、0、1](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/07-spout1.jpg)、[1、0、3](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/08-spout2.jpg)，第三次显示水轮转动提示。随后破岩、清敌、唤醒溪谷石、[招募奶蛋](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/17-egg.jpg)。 |
| 142.78 至 200.32 | 按水、风、叶、水敲碗，战斗中已激活东铃。[唤醒苔林石](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/35-grove.jpg)、[招募阿斑](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/36-aban.jpg)，采三束藤[在西岸修桥](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/49-bridge-w.jpg)，横穿至东岸采蜜果。 |
| 250.40 至 255.02 | 上次开翼后落回出发台。这次开翼前采样高度为台面上方 1.302 米，穿过[第一环](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/58-ring-1.jpg)、[第二环](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/59-ring-2.jpg)，[在孤台唤醒风石](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/60-wind.jpg)。 |
| 320.98 至 370.53 | 拖动镜头进入[钟庭](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/65-combat-boss.jpg)，采集提示已移至画面下方。远处首领的头部仍部分被血条遮住。两轮鼓印依次从 [2](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/80-drum.jpg) 降到 1、0，从 [3](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/97-drum.jpg) 降到 2、1、[0](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/100-drum.jpg)。保护阶段采样生命分别为 750.4 和 380.8。 |
| 370.53 至 375.52 | [胜利页](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/119-victory.jpg)主按钮上下边缘位于 216.96 和 254.96 CSS 像素，首屏完整显示。手指在 (433.14, 235.96) 点一次后离开胜利面板。随后开匣、[敲铃回营](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/122-bell.jpg)、触摸桌边提示开席。 |
| 395.10 | 看完[聚餐](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/124-dinner-1.jpg)，进入[第五只碗结局](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/128-credits.jpg)。胜利页与结局页的主按钮均通过中心命中检测，两个面板的滚动距离均为 0。结局面板显示行旅 6 分 35 秒，木匣 3/6，路上故事 0/11。 |

[刷新后](../../verification/valley/echo-3/touch-campaign/20261213-194850-android-f3baca/129-reload.jpg)角色仍在桌边，三石、双铃、木匣、击败列表、桥、裂岩、胜利、聚餐进度、队伍解锁与顺序和出场角色均与刷新前一致。首载与重载请求的版本号一致。Chrome 检查器已淘汰响应体，三项摘要均从同地址的本地服务回读后核对浏览器请求中的版本号、内容长度和修改时间。没有记录到浏览器错误。

全部 37 张截图通过解码检查。1,110 条输入中有 473 次按下，其中 123 次按下时有另一指在推摇杆。所有触点均已释放。当前触屏程序摘要以 `356110597b89` 开头，路线程序为 `14d2c17446c6`。脚本在每次运行时依据实际采样状态与地图重新选取触点。不同运行中的作战过程、耗时和输入数可能变化。本次不覆盖回信支线、瀑布和贴墙镜头专项。

## 较早的预览包

桌面 Chrome 触摸模拟从空白档到聚餐结局、刷新均通过。旧包 Android 16 模拟器单趟最远到达击败首领后的胜利页。各次试验使用独立存档，未拼接通关。

| 环境 | 经过和结果 |
| --- | --- |
| 桌面 Chrome 触摸模拟 | [新档](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/00-start.jpg)用奶蛙出发，招募阿鼠、奶蛋、阿斑，[架桥](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/51-bridge-w.jpg)，穿过[第二环](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/61-ring-2.jpg)。护鼓剩余数从 2、1、0 到 3、2、1、0，两段首领生命保持在 750.4 和 380.8。336.72 个游戏秒到达胜利页，[上滑前](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/111-victory-swipe.jpg)看不到继续按钮，[上滑一次](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/112-victory.jpg)后可点“去敲饭铃”。 |
| 桌面结局和重载 | 敲饭铃回营，触摸桌边交互后看完[聚餐](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/117-dinner-1.jpg)。游戏 359.82 秒进入[第五只碗](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/122-credits.jpg)。实际经过 367.05 秒完成[刷新](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/123-reload.jpg)，仍在桌旁，三石、击败列表、木匣、桥、裂岩、双铃、聚餐、队伍解锁与顺序及出场角色一致。三项资源摘要均一致，无浏览器报错。 |
| Android 16 模拟器 | 第二趟在同一新档完成[苔林石](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/35-grove.jpg)、[第二环](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/61-ring-2.jpg)、[风石](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/62-wind.jpg)和[两轮鼓印](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/108-drum.jpg)，到达胜利页。两段首领生命和零印状态与桌面一致。中止点见下文。 |

桌面[完整记录](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/report.json)含 36 张截图和 [1,099 条触摸事件](../../verification/valley/echo-3/touch-campaign/20261213-192618-desktop-d07273/inputs.jsonl)。444 次按下中 113 次为双指。Android 第二趟的 [1,028 条触摸事件](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/inputs.jsonl)中有 434 次按下，113 次为双指。按下数统计输入，实际换人和招架由游戏反馈单独记录。

## 范围和方法

较早预览包的运行脚本、地图、样式表的 SHA-256 摘要分别以 `71606155eee5`、`28e0198558e6`、`66e51c31df59` 开头。新版包摘要见本页首节。后续更换的构建需单独验证。

- 桌面端使用 Windows 独立 Chrome 161.0.8212.0 临时浏览器，启用移动设备视口和触摸模拟。Android 端使用项目专用的 EchoValleyQA 虚拟设备，Android 16，预装 Chrome 133.0.6943.137，屏幕 2400 × 1080，设备像素比 2.625，飞行模式。两端横屏视口均为 866 × 308 CSS 像素，低画质，目标每秒 30 帧。
- [触屏程序](../../valley/tests/touch_campaign.py) 复用[主线路线和验收条件](../../valley/tests/adventure_browser.py)。每次生成随机独立的 `trial=play` 测试槽，核对只有奶蛙、无主线进度。读取调试页的 `#playState`、可见按钮和反馈，用[步行规划器](../../valley/tests/browser_route.ts) 在游戏之外计算路径。没有注入游戏逻辑，没有写入存档、位置、战斗结果或时间。
- 两端输入均由 Chrome 开发者工具协议（CDP）的 `Input.dispatchTouchEvent` 送至浏览器。用触点推摇杆、点跑步、点头像、交互和拖动镜头。双指组合保留摇杆触点，另一指点攻击、战技、爆发、敲碗或跳跃。换人前先抬起摇杆。全程未发送键鼠操作，未调用网页按钮的点击方法。Android 调试桥（ADB）用于设备核验和本机转发。截图取自浏览器内容区。
- `inputs.jsonl` 每行记录实际经过秒数、最近采样的游戏秒数、触摸操作和目标及坐标。两个编号同时出现在 `touchStart` 里表示本次按下时有另一指仍在接触，`touchEnd` 只列指定抬起的触点或以空数组结束全部接触。`report.json` 的事件按游戏状态记录，截图编号与事件序号对应，界面绘制可能比状态采样晚一帧或多帧。
- 两端都知道目的地和谜题答案。运行时有截图、取样及其他工作负载，不用于比较设备性能和首玩速度。没有覆盖实体机、应用安装包、系统级触屏链路、音效、完整支线或陌生玩家能否自行解谜。

## 开发中止记录

1. [Android 首次启动](../../verification/valley/echo-3/touch-campaign/20261213-192039-android-5b6914/report.json) 到达营地，尚未输入就因 Chrome 检查器淘汰资源响应体而中止。后续若遇相同错误，程序从相同本机地址读取资源，对照浏览器的内容长度和最后修改时间。最终版本还核对哈希前缀与浏览器请求中的版本号。每个资源的取证方式记录在 `loads[].sources`，标记回读的摘要来自服务端资源。
2. [桌面首趟](../../verification/valley/echo-3/touch-campaign/20261213-192039-desktop-8d1c21/report.json) 已完成四人、三石和第一道鼓印。第 309.07 个游戏秒读到 `near=drum0`，程序当即检测交互按钮未命中，[随后截图](../../verification/valley/echo-3/touch-campaign/20261213-192039-desktop-8d1c21/82-failed.jpg) 可见“敲响水纹鼓印”。界面互动提示和测试状态刷新间隔不同，改为等待按钮在屏幕上可命中，如战中被推出圈便重新靠近。另在[钟庭入场](../../verification/valley/echo-3/touch-campaign/20261213-192039-desktop-8d1c21/67-combat-boss.jpg) 观察到对白、首领血条和采集提示叠在首领前方。
3. [Android 第二趟](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/report.json) 独立新档完成了两轮五印，第 385.37 个游戏秒出现[胜利面板](../../verification/valley/echo-3/touch-campaign/20261213-192124-android-4e2cf6/124-victory.jpg)。在该横屏高度下，首屏没有露出“去敲饭铃”。旧程序只尝试点按钮中心，因此在此中止。这一趟没验证敲钟、聚餐或刷新。新版增加了手指上滑查找按钮。
4. [Android 第三趟](../../verification/valley/echo-3/touch-campaign/20261213-192816-android-effcaf/report.json) 在风口起跳后[落回原平台](../../verification/valley/echo-3/touch-campaign/20261213-192816-android-effcaf/60-failed.jpg)。[触摸记录](../../verification/valley/echo-3/touch-campaign/20261213-192816-android-effcaf/inputs.jsonl)中两次按下间隔约 0.141 秒，第二趟成功穿环时约 0.250 秒。按键前上一帧的游戏时间可早于实际起跳，推测过早开翼导致高度不足。后续触屏程序增加离台高度至少 1.2 米的判定。按每秒 60 步的纵向运动单独校验，第 15 步离台约 1.227 米，早期样本与落地状态均不能触发开翼。这一条件已在新版 Android 路线实测，见首节。桌面端这次未重跑。

## 复现

从仓库根目录使用已构建的 `game/`。运行中保持构建不变。在独立终端启动回环服务，另一终端执行桌面端检查。报告的 `driverSha256` 记录当次测试程序版本。桌面通过时的主线路线摘要以 `eabcc6d25983` 开头，触屏程序为 `24c39957ef77`。此后主线路线已接入新版磨坊的站位操作，使用新路线时应配套新版游戏，单独记录结果。

```powershell
python valley/serve.py --host 127.0.0.1 --port 8768
python -B valley/tests/touch_campaign.py
```

Android 端使用[设备初始化说明](android.md)中的专用模拟器、横屏 Chrome、飞行模式和 9227 调试转发。确认 8768 未被其他任务转发后，再设置本轮独立映射。

```powershell
$adb = Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
& $adb -s emulator-5574 reverse tcp:8768 tcp:8768
try {
    python -B valley/tests/touch_campaign.py --android --adb $adb
} finally {
    & $adb -s emulator-5574 reverse --remove tcp:8768
}
```
