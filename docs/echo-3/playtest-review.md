# 第五只碗独立试玩评审

2026-12-13，人工智能（AI）评审，以独立 Chrome 实际操作。桌面首轮从新档走到苔林，招募阿鼠和奶蛋，唤醒第一石，完成回家歌。首轮的三个高优先级问题均在后续构建做了针对性复测。

## 修订后复测

版本号取浏览器收到的脚本文件 SHA-256 摘要前 12 位。横屏均为桌面 Chrome 模拟触摸，844 × 390，未在手机上运行。

- `13a3cda0be81` 新槽以摇杆到达[东岸](../../verification/valley/echo-3/review/m08.jpg)，不敲碗也能看见脚印。到[河中央](../../verification/valley/echo-3/review/m09.jpg)仍指向对岸，[上岸](../../verification/valley/echo-3/review/m10.jpg)才转向木匣。招募阿鼠后直接走到苔林。战斗中在[水](../../verification/valley/echo-3/review/m28.jpg)、[风](../../verification/valley/echo-3/review/m30.jpg)、[叶](../../verification/valley/echo-3/review/m31.jpg)旁分别触摸招架，进度各自保持 1、2、3，失误数不变。[最后一音接通](../../verification/valley/echo-3/review/m32.jpg)。另在叶碗旁切至键盘按 G，[保持 3/4](../../verification/valley/echo-3/review/m25.jpg)。三块圆牌图案已可读。
- `cbe60d9a9ae3` 桌面重新走到 (-4.95, -32.81)，朝西角度与首轮相同，[镜头不再被挤近](../../verification/valley/echo-3/review/r04.jpg)。横屏[有对话](../../verification/valley/echo-3/review/n01.jpg)和[无对话](../../verification/valley/echo-3/review/n02.jpg)时交互按钮均固定于同一位置，旧版约 39 像素的跳动消失。地图可点[野趣](../../verification/valley/echo-3/review/n04.jpg)并[滑动列表](../../verification/valley/echo-3/review/n06.jpg)。

## 风口实走与待改提示

`cbe60d9a9ae3` 横屏新槽，奶蛙单人从营地[选择风口悬台](../../verification/valley/echo-3/review/n07.jpg)。地图、摇杆、疾跑、转镜头、招架、战技、普攻、跳跃、交互均能触发。这个路线可以先点亮风口石。

1. [岩壁前](../../verification/valley/echo-3/review/n14.jpg)有黄色预警，点跳进入攀爬后又掉回地面。先转向敌人，用招架、战技和普攻击退[守护兽](../../verification/valley/echo-3/review/n17.jpg)，再跳并向前推摇杆能登顶。战斗提示盖过了攀岩提示，右侧两个斜箭头难分，建议首次接近岩壁时高亮跳跃键。
2. 第一次滑翔穿过[首环](../../verification/valley/echo-3/review/n22.jpg)后，松杆继续前飘，错过第二环，落地时距起跳台 42 米。此次有截图间隔，不能据此断定转向过难。第二次在[台顶](../../verification/valley/echo-3/review/n28.jpg)先转镜头，让两环接近重合，再点跳、再点跳、推杆前进，[两环全亮](../../verification/valley/echo-3/review/n29.jpg)。建议起跳前提示“转动视角，让两环对齐”。
3. 点跳收翼后已在平台落地，走到[石前 1 米](../../verification/valley/echo-3/review/n32.jpg)仍提示“到石头上方，再按跳收翼”。应随落地改为“靠近回响石，点唤醒”。点击交互后[金纹和新目标均出现](../../verification/valley/echo-3/review/n33.jpg)。

## 首轮发现

下表均为脚本 `93eece85e1d8`、场景数据 `d3755af2dde2` 的观测，坐标为规则平面 (X, Z)。优先级 1 影响主路判断或进度，2 表示仍有明确的绕行办法。

| 优先级 | 操作与实景 | 建议及验收依据 |
|---|---|---|
| 1 | 从营地西望，[河岸](../../verification/valley/echo-3/review/10.jpg)看不到任务说的横排踏石。(-7.34, -32.76) 的脚下只有水，按 G 才有[引路线](../../verification/valley/echo-3/review/12.jpg)。到 (-11.12, -31.98) 仍在[河中央](../../verification/valley/echo-3/review/13.jpg)，目标已转向右方的木匣。 | 在水面上画出与通行带一致的踏石，接近西岸再切目标。不按 G 也应能看清落脚点。 |
| 1 | 东岸 (-4.97, -32.76) 朝西，镜头方向角 -1.572 弧度。沿岸向北挪动时[画面被奶蛙头部占据](../../verification/valley/echo-3/review/11.jpg)，站着仍不恢复，往前走才恢复。 | 限制镜头最近距离，优先淡化近处岩石。在相同位置前后挪动，检查角色和对岸是否同时可见。 |
| 1 | 苔林战斗中，按 F 敲水、风，在风纹碗 (-185.18, 228.06) 不动。左上提示“变金时按 G 接招”。按一次 G，[2/4](../../verification/valley/echo-3/review/48.jpg) 变成[走调 0/4](../../verification/valley/echo-3/review/49.jpg)，失误数从 3 到 4。避开 G 后[四音接完](../../verification/valley/echo-3/review/52.jpg)。 | 战斗时让 G 只负责招架，保留 F 敲音。逐个检查三只碗旁按 G 是否保持进度和失误数。 |
| 2 | 裂岩已开，守护兽仍在时，石碑旁显示[唤醒提示并盖住敌人血条](../../verification/valley/echo-3/review/29.jpg)。按 F 又提示[先震开裂岩](../../verification/valley/echo-3/review/31.jpg)。 | 依当前进度只提示先击退守护兽，战斗中将非必要交互移开。 |
| 2 | [林间谱架](../../verification/valley/echo-3/review/38.jpg)形似营地邮筒。[水](../../verification/valley/echo-3/review/41.jpg)、[风](../../verification/valley/echo-3/review/42.jpg)、[叶](../../verification/valley/echo-3/review/44.jpg)三块圆牌正面都是深青色空白，玩家需靠外圈颜色或贴近后的文字识别。 | 给谱架加谱面，确认三种图案在玩家靠近的方向都能读出。 |

## 操作与体验

- [开局](../../verification/valley/echo-3/review/01.jpg)的大蓝碗和金色标记在同一视线内，目标明确。走近哞哞按 F 就能推进故事，无需来回找人。[阿鼠入队](../../verification/valley/echo-3/review/16.jpg)后按 2 切换，当前任务随即指向 191 米外的水碗。
- 从阿鼠到磨坊分四段疾跑，共按住前进与疾跑约 36 秒，途中停下来观察和调整方向。前两段约 21 秒主要穿越[林间空地](../../verification/valley/echo-3/review/19.jpg)，到余下 81 米才有大石门作方位参照。建议把现有邮差支线的起点放到引路线上，给赶路中的玩家一次主动选择。
- [磨坊全景](../../verification/valley/echo-3/review/21.jpg)能看清三只碗和水车。前两只各按一次 F，第三只按两次。接对后水槽变蓝，第三只转错时[指出了方向](../../verification/valley/echo-3/review/25.jpg)，比仅显示计数更有用。
- 阿鼠用 E 破岩后，遇敌按 G 得到[招架和回响反馈](../../verification/valley/echo-3/review/28.jpg)。敌人绕到身后，背对它时连续普攻未降其生命，手动转向、换人、用战技和大招后[击退守护兽](../../verification/valley/echo-3/review/33.jpg)。此战能体会朝向和换人的价值。一次战斗不足以判断角色平衡。
- [唤醒第一石](../../verification/valley/echo-3/review/34.jpg)并[招募奶蛋](../../verification/valley/echo-3/review/35.jpg)后切换至奶蛋。林间回家歌显示“水、风、叶、水”和当前音，静音时也有线索。桌面点击声音开关后，浏览器报告网页音频上下文处于运行状态，采样率 48 千赫。按 F 听曲期间观测到振荡器与缓冲音源创建。未进行人耳试听，不评价混音、音色和设备外放。

## 测试范围

已先读项目工作记录和操作键位，未预读本轮源码、路线攻略或回放。通过 Playwright 在独立临时浏览器打开本机玩家入口，桌面 1366 × 768。按画面决定下一步，从东岸找踏石时开始辅助读取 `#playState` 核对位置、镜头和任务。没有写入游戏状态、传送、导入存档或连接个人浏览器。操作间浏览器仍在运行，不能据此计算真人用时、反应速度和通关率。未测终局首领。

[测试槽、操作与状态采样](../../verification/valley/echo-3/review/observations.json)按执行顺序保留。重建过程中有一次[模型缺失](../../verification/valley/echo-3/review/m01.jpg)，新场景数据和旧脚本同时加载，资源同步后新槽正常。上述结果分属三个构建，未在单一版本全程重跑。
