# 安卓安装包触屏主线复核

仅用于本机 EchoValleyQA 模拟器（emulator-5574）。先使用原签名覆盖安装要测试的 3.0（16），核对历史旅程后再执行。测试会重新启动游戏进程，保留游戏和已有旅程。不要在玩家设备上运行。

Android 要求测试包与游戏使用同一签名。在其他开发环境复现时，用自己的本地签名分别构建游戏和测试包，在独立模拟器安装自建游戏。保留签名材料和生成的测试包在本地。

在项目根目录用 PowerShell 7 执行以下命令。第二条的参数对应已安装的游戏文件。

~~~powershell
pwsh -NoProfile -File valley/tests/apk_campaign/build.ps1
python -B valley/tests/apk_campaign/run.py 交付/奶家物语-回响谷-3.0.apk
~~~

构建使用项目已有的 Android 36 工具、JDK 和本机签名材料，生成单独的 testOnly 测试包。运行使用 Python 3.10、Playwright、websockets 16、Pillow 和 Node.js 24。测试程序核对模拟器、飞行模式、游戏版本及已安装包的 SHA-256 摘要，只安装测试应用。Android Instrumentation 在被测进程启动系统 WebView 调试，宿主通过本机临时端口连接。正常结束与异常退出均尝试移除端口、结束本次测试进程并卸载测试应用。测试器设有 30 分钟上限。

每次生成独立的 apk- 开头试验槽。使用低画质和每秒 30 帧的目标值，读取试验界面状态并复用 TouchCampaign 的路线及触点。仅在开始和重载时核对 WebView 读取的脚本、地图与样式摘要。为避免 Android WebView 的调试截图遗漏 WebGL 场景，脚本异步调用 Android 系统截屏，记录中央区域亮度并拒绝黑场。实际采图时间相对触点可能有小幅延后，运行结束前会等待每张截图写完。所有生成文件、运行记录和截图均在 valley/node_modules/.echo-apk-qa/ 下。仅 report.json 中 passed 为 true 的运行证明自动触屏走通且重载检查通过。模拟器数据不能替代首次试玩或实体机实测。
