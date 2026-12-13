# 回响谷 · 三段旅程

原有「开始游戏」继续直达山谷。新玩家默认使用旅程一。标题的「旅程存档」可查看或进入三段旅程，主动选择的旅程会成为下次打开标题时的默认项。网址中显式指定旅程时，优先使用网址中的槽位。游戏内可在「行旅设置」中保存并回到标题切换。

| 标题槽位 | 进入地址 | 本机 IndexedDB 库名 |
| --- | --- | --- |
| 旅程一 | `adventure.html` | `milkwa.echo-valley.v1` |
| 旅程二 | `adventure.html?journey=2` | `milkwa.echo-valley.v1.journey2` |
| 旅程三 | `adventure.html?journey=3` | `milkwa.echo-valley.v1.journey3` |

## 摘要取值

- 标题读取已成功存入的游玩秒数、三枚回响石和已解锁角色。玩家调整当前编队人数不影响伙伴总数。旧档缺少队伍字段时，沿用游戏载入时依据木匣、回响石和钟庭胜利推断已解锁伙伴的规则。
- 「已达成结局」根据石鼓获胜、邀请和聚餐记录共同判定。只有钟庭获胜的旧档显示「钟庭获胜，待团聚」。标题读取没有存档记录的槽位时显示「尚未出发」，也不会创建空数据库。存储拒绝访问或读取失败时显示「暂时无法读取」，仍可尝试进入该旅程。
- 试验参数 `trial` 与素材图鉴 `view=nature` 仍直接转入原入口。普通旅程切换仅更新槽位参数，其他查询参数与地址锚点保留。

## 验证

用 Playwright 启动独立非持久 Chrome 161.0.8212.0，使用回环服务和合成存档。五种视口检查了标题和菜单控件的可见性与命中。保存摘要实读三种合成状态，覆盖旧档胜利、旅途中和完成聚餐，读取前后记录相同。限制两个浏览器存储接口后，标题仍可进入指定槽。无页面脚本错误，HTTP 请求无 400 及以上状态码。 [标题与游戏结果](../../verification/valley/echo-3/journeys/preview-title.json)

在 866 × 308 CSS 像素的 Chrome 触摸视口，用触摸摇杆移动旅程一的角色，经设置保存后依次切换旅程二与三并保存。三库均有写入，前面的记录在切换后逐项一致。旅程一保存了走动后的位置，后两段各自保存在营地起点。重新打开标题后直接继续旅程三，设置内显示「旅程三 · 本机自动存档」。 [桌面标题](../../verification/valley/echo-3/journeys/desktop-title.jpg) · [横屏菜单](../../verification/valley/echo-3/journeys/landscape-journeys.jpg) · [竖屏菜单](../../verification/valley/echo-3/journeys/portrait-journeys.jpg) · [游戏内保存](../../verification/valley/echo-3/journeys/landscape-game-journey.jpg)

标题原画截图复核覆盖桌面、超宽、手机横屏与竖屏。触摸测试由桌面 Chrome 提供，未在实体机或旧 Android 浏览器上运行本专项。三段旅程只测了入口、局部保存和重开，聚餐摘要使用合成记录。

首轮 866 × 308 横屏混合输入测试中，按 W 后第一次触摸设置会打开地图。触摸开始后，导航条向左移动了 50 CSS 像素，浏览器合成的点击落在地图按钮上。修复后按 W 前后设置按钮的横向位置均为 692 CSS 像素。下一次触摸的按下、抬起和点击均命中设置按钮，成功打开行旅设置。 [首轮输入事件](../../verification/valley/echo-3/journeys/hybrid-initial.json) · [修复复测](../../verification/valley/echo-3/journeys/hybrid-retest.json)

```powershell
python valley/tests/journey_menu.py
python valley/tests/journey_menu.py --url http://127.0.0.1:8766/game/
```
