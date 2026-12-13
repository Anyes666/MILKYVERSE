# 磨坊引水碗

旧版靠近碗连续按四次交互键即可转通三只碗。现在用站位指定碗口方向。顺着地上的铜槽找下一只碗或水轮，走到槽边的箭头踏板，按 F 或点交互。转错时能看到碗口朝错侧漏水，换边再扳。同一站位反复按只会试水。

- 四位伙伴都能扳碗。奶蛙也可在当前来水的碗边使用水滴冲击，直接接通该段。水滴冲击保留原战技冷却。
- 可以提前布置下游，水流到了才填碗和亮槽。接通的上游、已转起来的水轮和已经取得的裂岩回响石都会持续保留。使用原存档中的三只碗方向，从旧进度继续。
- 亮菱标出当前来水的碗，铜槽和箭头显示落脚方向。踏板在槽旁横移约 0.8 米，脚下提示在槽沿之外。流动水线、碗口和界面进度提供无声线索。

## 验证

- 规则检查覆盖踏板与地图、真实交互连按、乱序布置、能否使用奶蛙战技及已通水保护。运行 `node --test tests/mill.test.ts` 可复跑。TypeScript 类型检查及完成磨坊时的 106 项规则均通过。
- 从空白存档以每秒 60 步走已知路线，三段均用踏板通水。主线路线 564.33 秒，探索路线 1673.32 秒，均完成晚饭尾声。[主线](../../verification/valley/echo-3/playthrough/journey.json) · [探索](../../verification/valley/echo-3/playthrough/completionist.json)
- 两次独立 Chrome 检查点分别使用键鼠与触屏模拟。用阿鼠走错第一只碗、同侧重复、改对朝向、接通三只、刷新查进度。另用奶蛙点战技，并读取已有裂岩回响石的旧存档。检查点验证操作和画面，可玩性仍需由首次玩家完整走一次才能评估。[键鼠](../../verification/valley/echo-3/mill/desktop/checks.json) · [触屏](../../verification/valley/echo-3/mill/touch/checks.json)

复现时，将 `valley/build.mjs` 复制为同目录临时脚本，把副本中的 `node_modules/.echo-preview` 改为 `node_modules/.mill-preview`，再用 Node.js 执行副本并附 `--preview`。在 `valley/` 运行 `python node_modules/.mill-preview/serve.py --host 127.0.0.1 --port 8769`，另开终端执行 `python tests/mill_browser.py`，加 `--touch` 可跑触屏。浏览器用独立测试槽。
