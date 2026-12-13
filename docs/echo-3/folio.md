# 山谷地图与野趣手记

山谷地图把原先连排的野趣清单换成一页印章。点印章可找活动地点、看玩法与记录。附近推荐优先挑 27 米以内暂无游玩记录的活动，在这片范围内都玩过时，仍可去最近的落脚点。白天先在晚萤印章上提示黄昏，附近入口优先留给此刻可去的活动。

- 野趣首访有 12 枚印章。野炊与送汤收在「掌勺」，吃过晚饭才出现「切磋」。岸边钓位、两向竞渡、邮局三关、果树、小獭、回家歌与合奏、留声台、琴菇、飞信均保留原来的去处、线索和进度。已见鱼种、灯数、最快时间等来自当前旅程的存档。
- 首日能从「饭铃」前往六色碗琴，按数字键 1–6 或滑过彩碗，等伙伴接唱。可录制 8 秒、24 音，选为开饭铃。手记从同一旅程读出保存的音数和选用状态。
- 地图上用金色菱形标出下一步，用点线画到这一步的可步行路线，用蓝色标出当前野趣的地点。跟光点走会保留正在追踪的地点，也可恢复自动指路。前往野趣时，过溪提示同时展示最终要去的地点，例如「从这里过溪 · 去飞信接力」。接力开始后，收信和过门提示优先于路过守护兽时的分果子提示。
- 手记可以在沿路约定和留声石环之间切换。回访继续使用已开放的地点，战斗中、带小獭或端汤时会解释当前为何不能回去。

## 操作验证

测试启动独立网页构建和独立旅程槽。前半从新档开始，后半用预置存档检查成绩回显及小獭回窝。TypeScript 类型检查与当前工作区 139 项规则测试也已通过。

| 环境 | 操作 | 记录 |
| --- | --- | --- |
| Windows Chrome 1280 × 720 | 实际键鼠输入 | [结果](../../verification/valley/echo-3/folio/song-integrated/desktop/check.json) · [手记](../../verification/valley/echo-3/folio/song-integrated/desktop/06-notes.jpg) |
| Windows Chrome 844 × 390 | Chrome 触屏事件 | [结果](../../verification/valley/echo-3/folio/song-integrated/touch/check.json) · [琴曲重载](../../verification/valley/echo-3/folio/song-integrated/touch/10-saved-bell.jpg) |
| Windows Chrome 866 × 308 | Chrome 触屏事件 | [结果](../../verification/valley/echo-3/folio/song-integrated/short/check.json) · [十三枚印章](../../verification/valley/echo-3/folio/song-integrated/short/07-stamps-later.jpg) · [飞信过溪提示](../../verification/valley/echo-3/folio/song-integrated/short/09-postal-crossing.jpg) |
| Android 16 模拟器 Chrome 866 × 308 | Android 系统触摸输入（ADB），饭铃接入前 | [结果](../../verification/valley/echo-3/folio/final/android/check.json) · [野趣首屏](../../verification/valley/echo-3/folio/final/android/03-stamps.jpg) |

四种环境均按实际输入点钟庭地图地标、继续与取消追踪、走附近入口、点北桥下蓝色钓点、重载保留踏石旁钓点、回访营地、指向水帘邮局、滑动手记与追踪留声石环。饭铃集成后，三种 Windows Chrome 窗口均逐一检查新档和饭后档的首屏尺寸，实际录了 3 音、设为饭铃并重载，手记均显示「已设饭铃」。早期测试发现 866 × 308 的快捷入口被裁掉，短屏间距修正后复测通过。实体手机和首次全程试玩未验证。

旧脚本改成先进入对应印章，再选钓位、邮局、晚萤或飞信。在集成构建实跑了 [地图触屏](../../verification/valley/echo-3/folio/integrated-regressions/maps-touch/checks-maps.json)、[邮局键鼠](../../verification/valley/echo-3/folio/integrated-regressions/post-desktop/checks-post.json)、[晚萤触屏](../../verification/valley/echo-3/folio/integrated-regressions/hunt-touch/checks-hunt.json) 和 [飞信触屏](../../verification/valley/echo-3/folio/integrated-regressions/race/touch.json)。飞信实际通过八门，收了两封青色飞信，第六门显示「接住青色飞信可恢复体力」，赛后成绩保留，仍可从手记追踪起跑邮筒。
