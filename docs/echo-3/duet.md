# 苔林合奏

在林间谱架听完回家歌，依次敲出水、风、叶、水，再回到谱架。按 G 仍能重听，按 F 可以和阿斑合奏。如果当前操作的是阿斑，奶蛙会来领奏。这里不要求先招募阿斑，也不改变队伍顺序。

## 怎么玩

进场后按 G 试敲第一段，练习不计分。按 F 开始三段正式合奏。先听领奏，等到「轮到你了」再跟着金圈敲。水滴是 F，叶子是 G，旋风是 J。横屏触摸直接点下方三个碗纹按钮。每次交接会先数两拍，静音也能看数字、图形、缩圈和敲击反馈。

结算后按 F 再来。随时可以按 Esc、跳跃、闪避或点「离开」。中途离开不写成绩，完整合奏只保留最高分，第一次得到正分时奖励一颗蜜果。

## 曲谱和记分

| 段落 | 碗纹顺序 | 每拍秒数 | 从首音算起的拍位 |
| --- | --- | --- | --- |
| 1 | 水 风 叶 水 | 0.80 | 0、1、2、3 |
| 2 | 叶 水 叶 风 叶 | 0.72 | 0、1、2、4、5 |
| 3 | 风 叶 风 水 叶 水 | 0.60 | 0、1、2、3.5、4.5、6 |

每段示范和复奏使用同一条时间线。模拟每秒 60 步。正式演奏敲对且误差在 125 毫秒以内得 10 点，在 230 毫秒以内得 7 点。练习放宽到 290 毫秒。错碗、漏拍、同时按多键都没有该拍分数。窗口外多按或同拍额外按键，每次再扣 4 点。总点数除以 150 换算为百分制，四舍五入，最低为零。

[规则](../../valley/src/duet.ts)只读模拟步和输入。[舞台](../../valley/src/duetView.ts)借用林间三只碗及其纹样，改变演奏时的显示位置，保留角色的规则坐标，结束后恢复原位。[音频](../../valley/src/audio.ts)沿用三种听音音色，合奏期间暂缓区域配乐和鸟鸣，敲碗即发声。

## 本机复测

在 valley 目录运行 `node --test tests/duet.test.ts tests/audio.test.ts`。四项合奏和五项音频测试通过。按每六步采样一次输入的已知路线，复奏接上全部 15 拍。三键齐按、空过、每七步夹杂攻击键的测试均得 0 分。

在已经启动预览服务的情况下，PowerShell 设置 `$env:ECHO_PREVIEW='1'`，运行 `python tests/duet_browser.py` 与 `python tests/duet_browser.py --touch --quality medium`。脚本复用 field_browser.py 的独立测试槽与存档读入流程，从已解开原谱的检查点进入。脚本读取测试状态选择按键和时间，使用系统 Chrome 键盘或触摸事件实际操作页面。

2026-12-13，Chrome 161.0.8212.0，预览脚本 SHA-256 前八位为 `9d07df49`。两轮均接上 15 拍、多敲 0 次、得分 100，首次蜜果 +1，重试退出、刷新恢复最高分均通过，未记录网页异常。

| 入口 | 检查记录 | 截图 |
| --- | --- | --- |
| 1280 × 720，高画质，键盘，开声 | [桌面记录](../../verification/valley/echo-3/preview-desktop-high/checks-duet.json) | [领奏](../../verification/valley/echo-3/preview-desktop-high/duet-listen.jpg) · [结算](../../verification/valley/echo-3/preview-desktop-high/duet-result.jpg) |
| 844 × 390，中画质，触摸，静音 | [触摸记录](../../verification/valley/echo-3/preview-touch-medium/checks-duet.json) | [第三段](../../verification/valley/echo-3/preview-touch-medium/duet-play.jpg) · [三碗归位](../../verification/valley/echo-3/preview-touch-medium/duet-exit.jpg) |

另用 640 × 320 触摸窗口检查了[阿斑出场时由奶蛙领奏](../../verification/valley/echo-3/preview-touch-medium/duet-aban.jpg)，[退出后切回奶蛙](../../verification/valley/echo-3/preview-touch-medium/duet-swap.jpg)成功。本次未做真人首次试玩、音频主观听评或实体手机延迟测量。
