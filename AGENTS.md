# 回响谷项目

- 正常开发先读 [最新工作记录](docs/echo-3/STATE.md) 与 [制作说明](valley/试玩与制作说明.md)。根目录是独立角色查看器，玩家入口是 `game/`，运行期改动从 `valley/src` 重建。
- 在 `valley/` 用 Node.js 24 执行 `npm test`、`npm run build`。冒险变动还要跑 `node tests/journey.ts` 和 `node tests/journey.ts --explore`。本机用 `python valley/serve.py --host 127.0.0.1`。测试用独立测试槽，保留玩家存档、原始建模工程和历史版本证据。涉及完整剧情或聚餐分支时，补跑 `node tests/journey.ts --all` 及 `python tests/adventure_browser.py`。
- 规则坐标 X 向东，Z 向北，Y 为高度。Blender 地面为 XY，Babylon 右手系使用 (x,y,-z)。规则每秒 60 步。改变地形、碰撞、镜头与预警时检查同一位置的判定和实景。
- 发布证据见 [3.0 验收](docs/echo-3/tests.md)。按需选择可公开的报告与截图。原始签名材料、独立测试应用与模拟器状态只留在本机。
- 研发记录以项目里的版本号与实测为依据。模拟器、实体机、已知路线、首次试玩分开写。公开发布、签名和外部发送由用户另行授权。
