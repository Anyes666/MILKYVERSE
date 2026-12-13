# 《奶家物语·回响谷》开发前研究与试玩设计

2026 年 12 月 13 日 · 对照仓库提交 `54686ac` 的 2.4 玩法 · 定向查读 11 项研究

**建议先把断桥到双铃做成一段可以自己读懂、可以绕行、值得回来的冒险。** 玩家从桥头发现旧路中断，从对岸铃声和林间缺口判断去向，可以搜集山藤修桥，也可以沿岸去浅滩。重返桥边时，桥面、可走路线和村民反应一起说明自己的选择改变了什么。这段路可以同时检查探索、角色作用、导航、叙事和低画质可读性。以下设计均为提案，尚未在本项目验证。

## 一、先锁定关卡中不能丢的东西

| 2.4 源码事实 | 对下一版的约束或建议 | 怎样检查 |
| --- | --- | --- |
| [布局脚本](../../../valley/art/layout.py) 的 `base_layout` 已有关键点留空、小径退让和远钟视线安排，`make` 还会拉伸地图并补种植被。 | 先画任务条件和通路，再放装饰。对**最终坐标**复查桥头、浅滩、抓点、滑翔落脚面、守卫场地及回程。 | 分别查站立空间、实际能走的路径、玩家镜头能看见的参照物。树干没有挡路，树冠依然可能挡住路标。 |
| [存档规则](../../../valley/src/save.ts) 允许三石异序。裂岩石需破岩和击败守护兽，苔林石需两枚不同风铃。山藤修桥是选项。[招募](../../../valley/src/story.ts) 和 [交互](../../../valley/src/simulation.ts) 通过 `nextRecruit` 依次开放阿鼠、奶蛋、阿斑。 | 把三石顺序和招募顺序分别记录。先完成苔林也保留成果，等前置伙伴加入后提示在哪里会合。三石齐但缺伙伴时，指向缺失伙伴。 | 带着两枚铃的进度去招奶蛋，回苔林无须再敲。三石未满或队员未齐时分别检查首领锁定。第三枚石的存档提示目前写着“钟庭开启”，应与 `bossReady` 的双条件一致。 |
| [已知路线回放](../../../valley/tests/journey.ts) 先裂岩、再修桥和双铃、最后滑翔，代码直接读取目的地坐标。 | 保留这条回归基线，另查首次来访、错过入口、掉落、折返、拒绝修桥。 | 自动走通证明给定输入可以到达。第一次玩能否读懂岔路、是否愿意绕路需要另外观察。 |

### 建议先做的场景脚本

1. **靠近桥头。** 从两岸都能看见断绳和缺失的桥面。对岸铃架在林冠之间露出轮廓，近岸沿河的脚印转向上游。玩家关掉声音后仍有方向。山藤贴近旧绳结或采集小径，避免用连续发光物替玩家选择路线。
2. **选择代价。** 山藤足够时修桥给出捷径。绕行者在浅滩看见冲下来的旧木板，获得同一段背景的另一条线索。两条路线都能抵达铃架，调查遗物不增加强制前置条件。
3. **做出改变。** 第一枚风铃回应后保持可辨的姿态或纹样，第二枚使石上两道纹样合拢。任一先敲都成立。远景、静音和读档后继续保留成功信号。若村民提到桥，按 `groveBridge` 分支，不能只按已招人数推断。
4. **回到熟悉的地方。** 修好桥后，村民可以恢复过桥活动。旧绳结仍留在桥边，解释这条路为何恢复。未修桥的通关存档仍显示断桥，避免世界变化与玩家行为冲突。

## 二、研究证据与适用范围

各项均列出实际查读的段落。研究结果只针对原研究条件。“落地”及下文测试均为本项目推论。

### 找路、支路与环境叙事

**01　[Level Design Patterns That Invoke Curiosity-Driven Exploration: An Empirical Study Across Multiple Conditions](https://doi.org/10.1145/3474698)**

Marcello A. Gómez-Maureira、Isabelle Kniestedt、Max van Duijn、Carolien Rieffe、Aske Plaat，2021 年 9 月，CHI PLAY。查读[莱顿大学作者版](https://liacs.leidenuniv.nl/~plaata1/papers/_CHIPlay21__Shinobi_Valley.pdf)第 4 节、7.4 节及第 8–9 节。

- **证据。** 254 人的三维开放世界组间实验，操纵空间设计模式、有无目标、环境美术和报酬条件。记录路径、视角、即时感受和问卷。设计模式促进探索的效果随目标和报酬而变。局部反常物吸引短时察看。作者指出密林可能被当成不可越过的边界。
- **落地。** 在桥与浅滩分岔处，让玩家先看见一件可解释的异常物和可通行缺口。将遮挡留给可错过的小发现。记录从哪一侧接近、转向何处、是否抵达并能复述选择原因。
- **局限。** 部分条件样本小，实验安排的等待也可能引发无聊。偏离主路或停留久都不能单独证明好奇。

**02　[Game Level Design to Evoke Spatial Exploration: The Influence of a Secondary Task](https://doi.org/10.1145/3665463.3678811)**

Pedro Acevedo、Minsoo Choi、Huimin Liu、Dominic Kao、Christos Mousas，2024 年 10 月，CHI PLAY Companion。查读[作者版](https://mins-verse.github.io/assets/pdf/conf24-CHIPlay-SpatialExplorationSecondaryTask.pdf)第 3–5 节。

- **证据。** 28 人的先导实验交叉比较两种布局目标和有无金币。金币只放在空地，有金币组花在场景物件上的探索时间较少。多数体验量表未见显著差异。
- **落地。** 山藤和蜜果要提示地点用途。对照两版时固定数量、收益和主路长度，只变摆放位置，比较玩家是否发现浅滩、能否辨认铃架和返回主路。
- **局限。** 十分钟自由探索与本作有剧情的路线不同。原文 4.1.2 声称有金币组走访格子更少，但列出的均值方向相反。本报告不采纳该项方向，也不据此删掉采集玩法。

**03　[Archaeological Gameworld Affordances: A Grounded Theory of How Players Interpret Environmental Storytelling](https://doi.org/10.1145/3706598.3714036)**

Florence Smith Nicholls、Michael Cook，2025 年 4–5 月，CHI。查读[伦敦国王学院论文](https://kclpure.kcl.ac.uk/ws/portalfiles/portal/323422065/Archaeological_Gameworld_Affordances.pdf)首页、研究设计及第 6.3–6.4 节。机构封面 DOI 末位缺失，采用正文首页并与文献索引核对。

- **证据。** 202 人探索程序生成的废村后填写问卷。作者用扎根理论分析玩家如何从反常之处、物件的时间痕迹、歧义和意图推断事件。
- **落地。** 让断绳、下游旧木板与修桥后的新结指向同一事件。试玩后先问“这里以前发生过什么，你从哪里看出来的”，再问“现在能怎么过去”。允许不同故事解释，通路和交互条件应当清楚。
- **局限。** 单款游戏、匿名问卷、无后续访谈。研究能帮助挑选线索，无法保证某个道具传递唯一剧情。

**04　[Real and Illusory Interactions Enhance Presence in Virtual Environments](https://doi.org/10.1162/105474602760204318)**

Holger Regenbrecht、Thomas Schubert，2002 年 8 月，Presence 11(4)。查读[作者公开稿](https://www.hci.otago.ac.nz/pubs/2002_RegenbrechtSchubert_PRESENCEAugust2002_p425.pdf)摘要、实验与第 6 节。

- **证据。** 一项相关研究和两项实验分别考察自报交互可能性、自主移动以及预期可交互的效果。空间临场感、投入感、真实感的结果有区别。
- **落地。** 在玩家施放战技前，让风铃受风摆动，敲响后显示持续变化。分别问“你以为能对什么做什么”和“做完后看到了什么”，核对可见提示与实际反应。避免给纯装饰套用交互物的视觉提示。
- **局限。** 早期虚拟环境研究无法直接推断手机第三人称体验。动作预期值得检查，不能承诺添加环境动画必然提高沉浸感。

### 布局与可控生成

**05　[Generating Missions and Spaces for Adaptable Play Experiences](https://doi.org/10.1109/TCIAIG.2011.2149523)**

Joris Dormans、Sander Bakkes，2011 年 9 月，IEEE Transactions on Computational Intelligence and AI in Games 3(3)。查读[阿姆斯特丹应用科学大学刊印版](https://pure.hva.nl/ws/portalfiles/portal/149264/453867_Dormans_Bakkes_-_Generating_Missions_and_Spaces_for_Adaptable_Play_Experiences.pdf)任务与空间文法、表 I 和第 XI 节。

- **证据。** 用图文法表示非线性任务关系，再把任务转成空间布局。原型已实现任务和空间生成，表 I 将玩家模型的建立与利用列为尚未实现。
- **落地。** 为每个目标写清前置条件、获得的状态和可替代路线。把桥、浅滩、攀爬和滑翔作为有条件或单向的空间连接。重点验证从孤台离开、先拿苔林石再回去招人等返程。
- **局限。** 任务图的连通性无法担保真实高度、体力、碰撞和镜头条件下可达。当前手工目标点可直接沿用，无须引入运行时生成器。

**06　[Constraint Is All You Need: Optimization-Based 3D Level Generation with LLMs](https://doi.org/10.1145/3723498.3723840)**

Kaijie Xu、Clark Verbrugge，2025 年 4 月，Foundations of Digital Games。查读[作者简介与摘要](https://nortrom1213.github.io/publications/2025-04-1/)及[会议公开论文](https://pcgworkshop.com/archive/xu2025constraint.pdf)第 4–5、7、9–10 页。

- **证据。** 大语言模型将描述转为结构化约束，布局优化考虑边界、重叠、朝向、远近和可见性，再由代理试走。作者报告自动判为有效的比例为 88.22%，仍有钥匙不可达和超时的关卡。
- **落地。** 人工列出不可违反的约束，先拒绝占用抓点、停靠区、关键视线及必要路径的装饰候选，再按疏密偏好选景。记录布局种子、场景版本、失败坐标和阻挡物，使用实际移动逻辑复查。
- **局限。** 以规则盒体近似场景，验证限于一种游戏类型和一种代理玩法，真人验证列为后续工作。该比例不能移植到起伏山谷，也不构成引入大语言模型的理由。

### 非玩家角色的行为、通行与战斗反馈

**07　[A Survey of Behavior Trees in Robotics and AI](https://doi.org/10.1016/j.robot.2022.104096)**

Matteo Iovino、Edvards Scukins、Jonathan Styrud、Petter Ögren、Christian Smith，2022 年，Robotics and Autonomous Systems。查读 [arXiv 公开版](https://arxiv.org/pdf/2005.05842)开篇、顺序与回退节点的伪代码以及反复评估的讨论。

- **证据。** 综述把行为组织为条件、动作及其优先级，区分成功、失败、运行中。高优先级条件重新评估会影响进行中的行为。
- **落地。** 保留现有有限状态机。明确倒地、脱战、前摇、攻击、恢复与移动的优先级。只在确定可取消时中断动作。检查脱战后旧前摇是否残留，转到身后是否让已锁方向的冲锋瞬间掉头。村民让交谈暂时压过巡游，结束后恢复活动。
- **局限。** 综述大量讨论机器人，不能证明更换本作架构或增加状态数能改善游玩。

**08　[Theta*: Any-Angle Path Planning on Grids](https://doi.org/10.1613/jair.2994)**

Kenny Daniel、Alex Nash、Sven Koenig、Ariel Felner，2010 年 10 月，Journal of Artificial Intelligence Research 第 39 卷。查读 [arXiv 全文](https://arxiv.org/pdf/1401.3843)摘要、问题定义与可视直连原理。

- **证据。** 在网格搜索中检查节点能否直连，减少沿格边绕折。基础算法不保证连续空间最短路，论文允许穿过对角相接的障碍格角。
- **落地。** 先判断带角色半径的可行直线段。受阻时选能净空通过的绕行方向或退回，追击、回巢、击退和冲刺统一核对树、平台、断桥与深水。用窄缝、凹角、桥未修与已修成对测试。短程局部绕行要记录卡住案例。
- **局限。** 点在二维格上通过不等于有体积的角色能走。本项目若仅用局部避障，就不能宣称实现了 Theta* 或保证任意地形可达。

**09　[What Features Influence Impact Feel? A Study of Impact Feedback in Action Games](https://ieeexplore.ieee.org/abstract/document/10017782)**

Zhonghao Lin、Haihan Duan、Zikai Alex Wen、Wei Cai，2022 年 11 月，IEEE Games, Entertainment, Media Conference。查读 IEEE 索引摘要及 [arXiv 论文](https://arxiv.org/pdf/2208.06155)方法、表 II、讨论和结论。

- **证据。** 对 Steam 评论做语言分析和排序，比较前八与后八款的反馈特征。作者讨论音画一致性、信息明确性与运镜，且不同类型的游戏表现有差别。
- **落地。** [2.4 绘制](../../../valley/src/render.ts)中的首领冲锋条长 3.4，中心距 1.8。[2.4 模拟](../../../valley/src/simulation.ts)的名义位移为 8.4 × 0.76 ≈ 6.38，另有近身判定。条能指方向，但末端容易被误读为安全线。预警与判定应共用起点、方向、长度、宽度和前摇。静音时也要看清范围以及是否成功打断。
- **局限。** 评论相关性无法确定特效因果。以上距离来自源码，实际受伤还取决于离散步长、位置和闪避。论文没有给出招架窗口或手机镜头震动的推荐数值。

### 画面与可玩性验证

**10　[Perceptual Evaluation of an Interactive Forest Walk-through](https://www.cs.ucf.edu/~ceh/Publications/Papers/Virtual/VRW04MicikieviciusEtAl.pdf)**

Paulius Micikevicius、Charles E. Hughes、J. Michael Moshell、Valerie Sims、Hana Smith，2004 年 1 月，VR Usability Workshop。查读可见性策略、17 人的突变识别任务和结论，[作者机构目录](https://www.cs.ucf.edu/~ceh/Publications.html)核对会议。

- **证据。** 使用可见性管理不同细节层次的树木，测试移动速度、距离和模型细节变化怎样影响突变感知，存在个体差异。
- **落地。** [植被实例](../../../valley/src/sceneryInstances.ts)已有近远分层。低中高三档树木切换半径为 2.6、8、24。跨阈值步行、疾跑、旋转、从风口滑落，比较同机帧耗时中位数与第 95 百分位，同时看铃架、道路和攻击范围是否突然被遮住。出现来回跳变再试进出阈值分离。
- **局限。** 旧设备上的实验性能无法用作安卓预算。树木视觉连续也无法保证交互提示连续。

**11　[Gameplay Metrics in Game User Research: Examples from the Trenches](https://doi.org/10.1007/978-1-4471-4769-5_14)**

Anders Drachen、Alessandro Canossa、Janus Rau Møller Sørensen，2013 年，Springer《Game Analytics》第 14 章。查读[大学公开文本](https://cmps-people.ok.ubc.ca/bowenhui/game/readings/gameAnalyticsCh14.pdf)开篇、死亡热区叠图和第 14.8–14.9 节。

- **证据。** 两款游戏的四个开发案例。将死亡地点与原因、关卡构造交叉对照，再用观察和反馈解释。行为日志单独无法辨明动机。
- **落地。** 岔路记录进入、选择、返回和卡住位置，战斗记录前摇、范围内外、按键、受击及应对结果。按首次接触与重复尝试分开统计。桥头长时间停留后直接问玩家在找什么。
- **局限。** 开发案例提供诊断方法，不能给出全体玩家的完成率或停留时间标准。

## 三、建议的验证次序

1. **规则与走路。** 三石六种次序分别交叉修桥、走浅滩两种条件，得到 12 条候选路线。先查状态可达，再用正常输入复测。增加仅敲一铃后读档、同铃重复、低体力滑落、三石已齐但少一人的反例。若某条路线无法实际完成，记录失败点，不把状态测试算作通关。
2. **首次体验。** 新玩家分别试旧版与候选版。两组给同一目的，不透露路线，按触屏和键鼠分开记录。比较进入岔路后独立找到任一通路的人数比例，以及抵达后能说出选择依据的人数比例。看见提示却走不过去，与没有察觉入口分开登记。若样本小，逐例报告，不宣称总体优越。
3. **战斗与画面。** 同一招式检查范围内、范围外、临界帧、打断、落空、低画质静音和多敌遮挡。对照两版应固定敌人位置、镜头、技能和设备。若同时修改了行为与预警，总体差异不能单独归因给预警。测试记录留在本地，先保留失败输入和画面，再讨论调参。

## 检索范围与证据边界

围绕上述开发决策检索英文题名与关键词，包括 `level design patterns curiosity open world`、`procedural missions spaces 3D level constraints`、`environmental storytelling affordances`、`behavior trees`、`any-angle path planning`、`impact feel`、`forest walk-through perceptual LOD` 和 `gameplay metrics user research`。优先纳入可核对作者、年份、方法、结果与限制并能改变设计或测试的研究。同文多版本合并，营销性材料和无法核对的摘要不作依据。这是定向综述，未进行穷尽式检索或合并效应估计。

已尝试 [Google Scholar 检索](https://scholar.google.com/scholar?q=level+design+patterns+curiosity+exploration+open+world+games)、[ACM 数字图书馆](https://dl.acm.org/doi/10.1145/3474698)、[IEEE Xplore](https://ieeexplore.ieee.org/abstract/document/10017782) 和 arXiv。当前网络直连前三者分别返回 403、403、418。专门的论文检索接口也返回 403。改用常规站点检索、可见的 IEEE 索引、arXiv 正文、院校与作者公开稿交叉核对。未将受阻入口算作已阅读的全文。

本页记录开发前证据及建议。没有据此宣称本作已完成人体试玩、全部路线回放、实体手机性能测试或获得体验提升。
