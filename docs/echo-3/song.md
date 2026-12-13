# 六色碗琴 · 写一支饭铃曲

营地琴台前按 **F** 或点交互提示。用数字 **1～6**、鼠标或手指敲碗，可以划过一排，也能同时按几只。试试 1、3、4、5，停一停，伙伴会听着最后几声接一句。还没招到伙伴时，哞哞来接唱。

- 点 **录一段**，第一声开始计时。上限为 8 秒或 24 音，提前完成可点停录。按 **R** 开始或停录，退格键撤一音，空格试听，Esc 离开。撤音后再敲会补在原来的时刻。
- **设为饭铃** 会记住当前旋律和音色。第一次开饭和重聚时都能听见这支曲子。**改用原曲** 保留上一次保存的作品。离开琴台前没有设为饭铃的新录音不会覆盖旧曲。
- 瓷碗从新档就能玩。钓到鱼、唤醒任一回响石、穿过两道风环后，分别能选溪滴、木梆、风哨。静音时可以照常敲和录，需要声音时点 **开声音**。

[可编辑六色碗琴](../../model/valley/第五只碗-六色碗琴.blend) · [建模脚本](../../valley/art/song_stage.py) · [琴台预览](../../verification/valley/echo-3/art/song/song.png) · [七个网格的尺寸与面数](../../verification/valley/echo-3/art/song/manifest.json)

## 记录与回放

每个旅程单独存一份曲子。浏览器本地存储键由 `songKey(journalName(search))` 产生。记录只含启用状态、音色、碗序和距首音的毫秒数，无需麦克风。若存储写入失败，琴台会说明只在本页生效。读取时对记录长度、数值范围和时序做校验。

六只碗的音高从 D4、E4、升 F4、A4、B4 排到 D5。回放保留玩家的时序。伙伴借最后至多三音的节奏作答，答句音距由伙伴决定，间隔在 140 至 460 毫秒之间。新伙伴加入或切换主角后，接唱人可能改变。

声音在本地合成，复用游戏的 Web Audio 上下文与结尾混音通道。试听和聚餐都先合成整段碗声，再交给音频设备统一调度。画面按真实时间触发每次敲击。切后台和静音沿用游戏现有处理。

## 复验

在 `valley/` 执行 `node --experimental-strip-types --test tests/song.test.ts tests/audio.test.ts`。新增 7 项和原有 10 项通过，覆盖时间边界、撤音、接唱、存档隔离、音色与音高及旧声音调度。

从仓库根目录执行 `python valley/tests/song_browser.py`，默认用 `game/` 和本机 8781 端口。可用 `--game` 指定预览目录。浏览器用独立测试档预设琴台与餐桌检查点，注入数字音频探针，在同一阵容下比较试听、首次聚餐与再次聚餐实际送入混音器的碗声音频缓冲区。混音还含对白和场景声，因此三次混音峰值可以不同。


| Chrome 测试档 | 试听、开饭、重聚共同的碗声指纹 | 即兴峰值 | 回应峰值 | 实景 |
| --- | --- | --- | --- | --- |
| [键鼠 1280×720](../../verification/valley/echo-3/song/desktop.json) | `6b72a23e` | 0.01327 | 0.02210 | [琴台](../../verification/valley/echo-3/song/desktop-new.jpg) · [回放](../../verification/valley/echo-3/song/desktop-playback.jpg) · [首次](../../verification/valley/echo-3/song/desktop-first.jpg) · [重聚](../../verification/valley/echo-3/song/desktop-repeat.jpg) |
| [触屏模拟 844×390](../../verification/valley/echo-3/song/touch-844.json) | `c4679c5e` | 0.01979 | 0.02210 | [琴台](../../verification/valley/echo-3/song/touch-844-new.jpg) · [回放](../../verification/valley/echo-3/song/touch-844-playback.jpg) · [首次](../../verification/valley/echo-3/song/touch-844-first.jpg) · [重聚](../../verification/valley/echo-3/song/touch-844-repeat.jpg) |
| [触屏模拟 866×308](../../verification/valley/echo-3/song/touch-866.json) | `478d6af4` | 0.01878 | 0.02377 | [琴台](../../verification/valley/echo-3/song/touch-866-new.jpg) · [回放](../../verification/valley/echo-3/song/touch-866-playback.jpg) · [首次](../../verification/valley/echo-3/song/touch-866-first.jpg) · [重聚](../../verification/valley/echo-3/song/touch-866-repeat.jpg) |

三档都测到点击第四只碗后，第四只碗的光环亮起。哞哞接唱时，第二只碗亮起。解锁后切到木梆，由阿鼠回应。试听、保存、刷新、改回原曲和试验槽隔离都通过。触屏模拟还检查了一次快速划过六碗、双指同时按两碗和从离开键划出取消。桌面另外模拟了存储写入失败，确认界面提示只在本页生效，再次打开仍能看到这 24 音，原存储内容未改变。

各次输入的时刻不同，指纹按同一行比较。指纹用 32 位 FNV-1a 哈希算法计算，仅作回归比对。峰值为音频探针在短时间内读到的浮点绝对值，量程为 1。静音后上下文挂起，探针无新采样。记录对应[整合预览摘要](../../verification/valley/echo-3/song/build.json)。此处验证到聚餐起奏、接唱并跳过至结算，不代表整趟冒险、实体手机或真人实听。
