# Android Chrome 验收

使用项目专用的 `EchoValleyQA` Android 虚拟设备。系统为 Android 16（API 36），预装 Chrome 133.0.6943.137。Android Emulator 37.3.10 使用 Windows Hypervisor Platform 加速和宿主 NVIDIA GeForce RTX 5060 Laptop 显卡。模拟屏 2400 × 1080 像素、420 dpi，Chrome 保留地址栏，横屏游戏视口 866 × 308 CSS 像素。

接触输入经 Android Debug Bridge（ADB）的 Android 系统触屏注入。Chrome 开发者工具协议用来导航和读状态，截图由 Android 系统采集。游戏走 ADB 反向转发访问电脑回环服务，虚拟设备在飞行模式下关闭无线网络，Chrome 以无账号且关闭使用统计的方式初始化。模拟器数据只用于本地 Android 浏览器的兼容性与负载观测。本轮没有 Android 实体机，实体机流畅度、发热、续航以及应用安装包待单独验证。

## 触屏与存档

- 四人编队专项通过。新档只开放奶蛙，另外三个头像锁定。预置存档中依次切换阿鼠、奶蛋、阿斑、奶蛙，显示角色与头像同步，普攻、战技与爆发响应，切换未重新请求模型。将阿斑前移、切到阿斑，再刷新后，出场角色、队伍顺序和四位伙伴的生命、能量、熟练度符合预期。无控制台错误。[结构化结果](../../verification/valley/echo-3/controls/android-controls.json) · [编队面板](../../verification/valley/echo-3/controls/android-party.jpg) · [角色实景](../../verification/valley/echo-3/controls/android-roster.jpg)
- 初版横屏实测的跳跃与普攻按钮边缘相交，外接矩形重叠约 44 × 8.2 CSS 像素。调整默认布局后，两按钮外接矩形垂直间距约 8.7 CSS 像素，六个动作按钮中心都能命中。该复测包的运行脚本哈希以 `ffa01358` 开头。[初版截图](../../verification/valley/echo-3/android/iterations/20261213T103914.218368Z/01-camp.jpg) · [复测测量值](../../verification/valley/echo-3/android/20261213T104059.862208Z/controls.json)
- 同一修正构建中，竖屏旋转提示、横屏摇杆、与哞哞交谈、拖动镜头、敲碗、跳跃、按住蓄力、闪避、从野趣页追踪营地钓点、地图回访营地均已实测。键位编辑能拖动敲碗，并在叠到闪避上时提示冲突。[旋转提示](../../verification/valley/echo-3/android/20261213T104059.862208Z/00-portrait.jpg) · [野趣手记](../../verification/valley/echo-3/android/20261213T104059.862208Z/04-fieldbook.jpg) · [重叠提示](../../verification/valley/echo-3/android/20261213T104059.862208Z/05-layout-overlap.jpg)
- 键位保存有一处可复现故障。在不拖动按键时点保存，面板能关闭。拖动敲碗到无冲突位置以后，等待 1 秒再点保存，浏览器收到了触屏按下和抬起，却没有生成点击事件，面板仍打开。按住 110 毫秒再抬起与偏离按钮中心 10 CSS 像素点按也复现。自定义键位与本次营地新档的刷新检查在此处中断。四人编队独立专项的 IndexedDB 本机存档刷新验证已通过。[停留在键位编辑的截图](../../verification/valley/echo-3/android/20261213T104059.862208Z/error.jpg) · [输入日志](../../verification/valley/echo-3/android/20261213T104059.862208Z/controls.json)

- 以上拖动后无法保存的问题已在后续构建修复。触屏抬起必须仍在保存按钮内，键盘与鼠标保留原点击路径。重复覆盖冲突、恢复默认、拖动、保存、刷新整套操作，敲碗中心在刷新前后都是 (477.02, 180.45)，哞哞交谈与营地地点也保留。脚本退出码 0。[重新验证的设备记录](../../verification/valley/echo-3/android/20261213T104459.852365Z/controls.json)

## 初步性能数据

变更中的版本用奶蛙、低画质、目标每秒 30 帧进行了 8 秒短测。正式方案使用每场 20 秒、每项重复 2 次，涵盖营地、苔林、钟庭。交付时的正式采样另见[性能记录](performance.md)。[短测原始记录](../../verification/valley/echo-3/performance/android-smoke/20261213T103820.812886Z/frames.json)

| 场景 | 平均帧率 | 第 95 百分位帧间隔 | 超过 50 毫秒的帧 | 有效命中（造成 / 承受） |
| --- | ---: | ---: | ---: | ---: |
| 营地探索 | 30.00 | 37.9 毫秒 | 0 / 240 | 0 / 0 |
| 苔林战斗 | 29.92 | 47.9 毫秒 | 8 / 240 | 7 / 3 |

## 复现

从仓库根目录启动 `python valley/serve.py --host 127.0.0.1`。已有 Android SDK 时，在 PowerShell 运行以下命令。启动脚本只使用仓库忽略目录 `valley/node_modules/.local-android` 和专用虚拟设备，系统镜像取自已安装的 SDK。

```powershell
$adb = Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
./valley/tests/android_echo_avd.ps1
& $adb -s emulator-5574 shell getprop sys.boot_completed
```

等待系统启动值为 `1`。首次打开 Chrome 时，在 Chrome 初始界面关闭使用与崩溃统计，选择无账号使用，拒绝通知。

```powershell
& $adb -s emulator-5574 shell cmd connectivity airplane-mode enable
& $adb -s emulator-5574 shell svc wifi disable
& $adb -s emulator-5574 shell svc data disable
& $adb -s emulator-5574 shell cmd window user-rotation lock 1
& $adb -s emulator-5574 reverse tcp:8765 tcp:8765
& $adb -s emulator-5574 forward tcp:9227 localabstract:chrome_devtools_remote
& $adb -s emulator-5574 shell am start -n com.android.chrome/com.google.android.apps.chrome.Main
```

触屏专项在唯一测试槽中执行。已有队伍测试预置全员解锁和满能量，覆盖四位伙伴各自的普攻、战技、爆发和重开后的队伍状态。该项只使用关卡回放生成的测试存档。

```powershell
$env:PATH = "$(Join-Path $env:ANDROID_HOME 'platform-tools');$env:PATH"
python valley/tests/android_echo.py --adb $adb
python valley/tests/party_browser.py --android --serial emulator-5574
python valley/tests/browser_frames.py --android --quality medium --fps 60 --seconds 20 --repeats 2 --tag android-medium-60
python valley/tests/browser_frames.py --android --quality low --fps 30 --seconds 20 --repeats 2 --tag android-low-30
./valley/tests/android_echo_avd.ps1 -Stop
```

帧率脚本先预热 5 秒，再采样渲染循环实际间隔。营地使用移动输入，苔林与钟庭需要至少一次有效命中。测试时请保持 Chrome 前台，并暂停宿主电脑上的其他渲染任务。
