# 飞信接力 · 与阿鼠赛跑

在溪边营地西北的邮筒处交互。键鼠按 F，触屏点「和阿鼠赛跑」。镜头转向第一道门，青旗阿鼠立刻出发。首赛可以由奶蛙参赛，也可以用已经加入队伍的阿鼠和青旗影子同场跑。

- 依次穿过八道门。每次通过，任务栏更新与阿鼠在该门的用时差。两名跑者可以从同一个门的不同侧通过，内侧更省路。
- 键鼠长按 T 疾跑，触屏点疾跑键。第 3、6 道门前有左右摆动的青色信封，跑进信封下方的圆圈会恢复 37 体力。接近满体力时补到上限。
- 走完八门即可送达。阿鼠先到时仍可走完，首次送达奖励两颗蜜果。系统记录本档最快用时。再次开跑时，阿鼠展示同一条路线。
- 可从地图路线页结束当前接力。从手册的「野趣」点「飞信接力」可追踪邮筒。离下一门过远或超过赛程时限也会结束接力。

阿鼠使用本局已加载的原角色模型，额外复制动画目标和蒙皮骨架。青旗、短尾迹和脚下阴影用于区分角色。过门计时沿同一条演示路线生成，八道门的判定继续使用 2.33 米水平距离和 3.6 米高度差。赛跑过程保留在本局内，存档沿用最快用时字段和原有奖励事件。

## 验证

规则测试的 110 项全部通过，包含 4 项飞信测试。它们覆盖阿鼠路线与八门计时、碰撞净空、漏接全部飞信仍能送达、疾跑与接信超车、首次奖励、退赛、超时和旧纪录保护。TypeScript 类型检查通过。

独立 Chrome 从邮筒旁的临时检查点开始，载入后仅发送键鼠或触摸事件。阿鼠参考完赛时间约 28.25 秒。

| 操作与出场角色 | 用时 | 与阿鼠相比 | 接信 | 证据 |
| --- | ---: | ---: | ---: | --- |
| 键鼠疾跑，奶蛙 | 27.22 秒 | 快 1.03 秒 | 2 封 | [报告](../../verification/valley/echo-3/postal/desktop.json) · [整程录像](../../verification/valley/echo-3/postal/recordings/desktop.webm) · [超车画面](../../verification/valley/echo-3/postal/desktop-overtake.jpg) |
| 触摸摇杆疾跑，阿鼠 | 25.27 秒 | 快 2.98 秒 | 2 封 | [报告](../../verification/valley/echo-3/postal/touch.json) · [整程录像](../../verification/valley/echo-3/postal/recordings/touch.webm) · [同场画面](../../verification/valley/echo-3/postal/touch-overtake.jpg) |
| 键鼠步行，奶蛙 | 43.12 秒 | 慢 14.87 秒 | 0 封 | [报告](../../verification/valley/echo-3/postal/desktop-walk.json) · [送达画面](../../verification/valley/echo-3/postal/desktop-walk-finish.jpg) |

三趟均核对地图退赛后原地再发信、首次奖励两颗蜜果、重载保留最快用时和奖励、手册重新追踪邮筒。复看超车和终点截图确认青旗靠近镜头时缩小，结算保持可见。Chrome 能打开两段录像，时长分别为 33.52 秒和 31.36 秒。触屏检查使用桌面 Chrome 的 844 × 390 横屏触摸模式。未进行实体手机与首次玩家试玩。

规则检查使用 `node --test tests/postal.test.ts` 或 `npm test`。浏览器脚本 `python tests/postal_browser.py` 支持 `--touch` 和 `--walk`，读取 `valley/node_modules/.postal-preview/game` 的独立预览，并访问本机 `127.0.0.1:8770`。录制可用 `--no-video` 关闭。
