# 《回响谷》主线键鼠实测

**第三趟通过。** 2026 年 12 月 13 日 18 时 46 分，独立 Chrome 161.0.8212.0 从新档连续走完主线，未中断、未跳过饭桌动画。游戏时钟 360.80 秒到达结局，实际经过 365.34 秒完成重载核对。首载和刷新时脚本、地图摘要一致，测试未记录浏览器错误。查看[完整事件与版本摘要](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/report.json)及 [1,443 条键鼠记录](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/inputs.jsonl)。

## 第三趟的关键节点

| 游戏秒数 | 结果与截图 |
| --- | --- |
| 0.15 至 13.93 | [奶蛙单人新档](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/00-start.jpg)，查看第五只碗，过溪开匣，[招募阿鼠](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/05-mouse.jpg) |
| 73.03 至 73.97 | 三碗引水、破岩、击退守护兽，[点亮溪谷石](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/17-crag.jpg)，[招募奶蛋](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/18-egg.jpg) |
| 129.52 至 129.98 | 从[谱架听曲](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/20-score.jpg)，按水、风、叶、水敲碗，双铃响后[点亮苔林石](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/36-grove.jpg)，[招募阿斑](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/37-aban.jpg) |
| 178.02 至 234.72 | [采藤修桥](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/51-bridge-w.jpg)，[攀爬](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/59-climb.jpg)，滑翔穿过[第一环](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/60-ring-1.jpg)与[第二环](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/61-ring-2.jpg)，[点亮风石](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/62-wind.jpg) |
| 297.52 至 336.12 | [进入钟庭](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/66-combat-boss.jpg)，轮换四人，破除[两道鼓印](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/79-drum.jpg)与[三道鼓印](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/94-drum.jpg)，出现[胜利面板](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/111-victory.jpg) |
| 339.50 至 341.23 | 点击“去敲饭铃”，开匣，靠近古钟按 F [回到营地](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/113-bell.jpg)，再到桌边按 F [开席](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/114-table.jpg) |
| 360.80 | 看完[饭桌对话](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/115-dinner-1.jpg)，出现[第五只碗结局](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/119-credits.jpg)。[刷新后](../../verification/valley/echo-3/expedition/20261213-184618-ce206e/120-reload.jpg)仍可在桌边选择“再开一席” |

第三趟的脚本摘要前 12 位为 `4d98d30b3eff`，地图为 `3a84a5ea6624`。脚本首载 HTTP 200，重载 HTTP 304。34 张截图均可解码。单次运行期间有一次自动重新规划步行方向，发生在呼呼旁的蜜果处。游戏记录到 17 次回声招架，没有记录到全队战败。

- 鼓印剩余数依次为 2、1、0 和 3、2、1、0。两轮保护期记录到的生命分别保持在 750.4、380.8，五道印均有对应的 F 按键与响铃事件。G 招架破印见第二趟记录。第三趟首轮护鼓截图中能看到阿斑站在守卫侧边，按采样坐标算，两者中心相距约 1.59 米。没有逐帧核对所有角度的遮挡。
- 胜利面板显示 5 分 36 秒，结局面板显示 6 分整，与本页游戏时钟取整一致。刷新前后核对了三石、双铃、桥、裂岩、木匣、击败列表、胜利标记、队伍解锁与顺序、出场角色和聚餐进度，角色仍在桌边。
- 这次是已知路线单次通关，主线结局时木匣 3/6、留声石环 0/8、汤摊 0/8、路上故事 0/11。后续另行构建的版本需单独核对摘要。

## 复现

从仓库根目录运行本地服务。服务已启动时，直接使用第二个命令。

```powershell
python valley/serve.py --host 127.0.0.1
python valley/tests/adventure_browser.py
```

[测试程序](../../valley/tests/adventure_browser.py) 使用系统 Chrome、Python Playwright 和 Node.js 24。每次启动独立临时浏览器，访问 `http://127.0.0.1:8765/game/?trial=play&quality=high&slot=<随机独立槽>`，视口 1366 × 768。通常模式下运行时钟由游戏控制。独立测试槽与正式存档分开，Chrome 关闭后临时档不保留。

所有移动都靠按键。程序读取 `#playState` 与界面反馈，按当前镜头方向换算 WASD，按 T 疾跑，靠游戏内交互、战斗和过场推进。[步行规划器](../../valley/tests/browser_route.ts) 在浏览器之外调用项目的 `findTrail`，地图来自当次 Chrome 收到的响应。浏览器未注入游戏代码，未写入存档、角色数值、位置或时间。程序知道目的地和谜题答案，不能据此估计新玩家所需时间、解谜难度或自主发现率。触控、真机、音效和全部支线未纳入这项测试。

[证据目录](../../verification/valley/echo-3/expedition/) 以运行时间和随机槽尾号分组。`report.json` 的 `wall` 是从启动测试到采样经过的实际秒数，包含加载和暂停。`game` 是本页游戏时钟秒数，刷新后重新计时。`loads` 记录浏览器实际请求地址与脚本、地图的 SHA-256 摘要。HTTP 304 表示浏览器复用同一地址的缓存，沿用此前该响应体的摘要。`inputs.jsonl` 每行按顺序记录实际秒数、按键前最近一次采样的游戏秒数、动作和按键或鼠标参数。截图编号对应事件序号，文件间有未拍照的事件。

## 开发时的首趟记录

[首趟事件](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/report.json) 与 [输入](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/inputs.jsonl) 来自同一临时新档，脚本摘要前 12 位为 `cbe60d9a9ae3`。这趟按当时的固定步回放路线，先修桥再折返苔林。开发中分段调用测试，保留了处理东铃问题的等待时间。该版本没有后续新增的护鼓阶段。

- 已招募四人、唤醒三石、击败首领、按 F 敲钟回营地、按 F 开席，看完 [聚餐](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/78-dinner-1.jpg) 和 [结局面板](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/82-credits.jpg)。结局时游戏时钟 435.50 秒，实际经过 439.47 秒。面板显示 6 分 54 秒，少算约 21 秒。
- 回家歌已完成时，奶蛙在战斗中的爆发提前震响东铃。游戏仍提示需要奏回家歌。测试最初要求在东铃看见交互提示，因此暂停。核对 `song=4`、双铃及战斗事件后同档继续，记录在 `driver-resume-chime-east`。后续程序会在抵达目的地时再次核对是否已经响铃。
- [第一道风环](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/42-ring-1.jpg) 已在滑翔，任务栏依旧提示再次按空格。[钟庭入场](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/48-combat-boss.jpg) 保持正北视角时首领在左侧边缘，仅部分可见。
- [刷新后](../../verification/valley/echo-3/expedition/20261213-182452-4ccf97/83-reload.jpg) 队伍、三石、已击败的敌人、木匣、双铃、修桥、裂岩与聚餐状态均一致。读取重载脚本时遇到 HTTP 304，在同一浏览器核对两次请求地址后继续验证。地图摘要前 12 位从 `2fbad791fb9a` 变为 `30d94980d12e`，脚本摘要未变。首趟结论仅覆盖当时实际加载的版本。

## 整合版第二趟的中止记录

[第二趟事件](../../verification/valley/echo-3/expedition/20261213-183723-6ee21b/report.json) 和 [输入](../../verification/valley/echo-3/expedition/20261213-183723-6ee21b/inputs.jsonl) 记录至最后一击。脚本摘要前 12 位为 `368435221673`，地图为 `30d94980d12e`，全新档，先苔林后修桥。测试保留 `passed=false`，未验证这一趟的胜利面板、敲钟、聚餐或刷新。

1. 奶蛙爆发再次提前震响东铃，事件 `already-chime-east` 记录了正确提示“两铃和鸣 · 去唤醒苔林石”。[第一道风环](../../verification/valley/echo-3/expedition/20261213-183723-6ee21b/60-ring-1.jpg) 的任务指引已改为“穿过两环，飞向孤台”。
2. [第一轮护鼓](../../verification/valley/echo-3/expedition/20261213-183723-6ee21b/79-drum.jpg) 从 2 道印降为 1、0，首领生命保持在 750.4。[第二轮护鼓](../../verification/valley/echo-3/expedition/20261213-183723-6ee21b/94-drum.jpg) 从 3 道依次降为 2、1、0，生命保持在 380.8。按键和事件记录可对应四次进圈按 F、一次按 G 回声招架。第一轮近身时守卫身体遮住玩家，已反馈。
3. 游戏时钟 337.53 秒记录到奶蛙爆发、震荡共鸣、94.48 伤害和敌人消失，当时 `won` 尚为假。旧测试在胜利写入前重新寻路，行走循环依赖游戏时间，暂停时无法超时。测试进程没有同档恢复入口，已单独结束，25 张截图和 1,357 条键鼠记录保留。修订后的驱动会等待胜利写入，遇到面板时停止移动，步行上限按实际时钟判断。
