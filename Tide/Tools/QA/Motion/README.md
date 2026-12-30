# 旅伴动作与面部复核

`TideCheck.Reel` 的编辑器专用分支。只在独立副本运行，单独准备模型比对缓存。测试代码由 `UNITY_EDITOR` 隔离，测试用的编队、潮能和场景状态不写入玩家的旅程。

## 复拍

1. 创建同版 Tide 工程的独立副本，保持原工程、原始模型及存档只读。在副本根目录运行下列准备命令。变量 `$Source` 指向原仓库根目录，需能读取原角色 GLB、角色标记及其配套工具。Python 环境需能导入 NumPy、SciPy 和原工程工具已有依赖。

   ```powershell
   python -B -X utf8 Tools/QA/Motion/prepare_heads.py $Source Builds/HeadCache
   ```

2. 设置三项环境变量后，用与工程匹配的 Unity 编辑器启动这一份副本。先让 `$Editor` 指向 Unity.exe。录制依赖图形设备，播放模式由验收入口自行结束。大批量采集可将区间拆成 12–17、18–24 两轮，待前一次退出后再启动下一轮。

   ```powershell
   $env:MILK_TIDE_REEL = 'motion13'
   $env:MILK_TIDE_MOTION_MODE = 'full'
   $env:MILK_TIDE_MOTION_RANGE = '12-17'
   $project = (Get-Location).Path
   $flags = @('-batchmode','-force-d3d11','-job-worker-count','3','-projectPath',('"' + $project + '"'),
              '-logFile','Builds/motion12.log','-executeMethod','Milk.Tide.TideCheck.Reel')
   Start-Process -FilePath $Editor -ArgumentList $flags -WindowStyle Hidden -Wait
   ```

   第二轮修改区间和日志名。每次检查日志末尾有 `TIDE QA end=0`，并检查是否存在蒙皮绘制错误。录制后抽看双眼、伞尖和实景前景，核实战技与换人接击。全帧资料位于 `Builds/PlayCheck/Motion13`，默认抽帧位于 `Motion13Sample`。全帧模式从 12 开始时也运行地形测试。

3. 只做单项检查时，可将 `MILK_TIDE_MOTION_MODE` 改为 `faces`（四向同镜）、`surfaces`（独立碰撞体）、`rehearsal`（展台连击与资源隔离）或 `sample`（实景抽帧）。区间可为单个编号。单独运行 `surfaces` 会检查完整的 13 人。

4. 生成当次面部图册时，若没有历史压力测试，页面只显示当次实测。总报告会读取实拍的历史资料，先在独立副本准备对应目录。不得把本轮帧复制成旧版。

   ```powershell
   python -B -X utf8 Tools/QA/Motion/album.py . Builds/FaceAudit --folder Motion13
   python -B -X utf8 Tools/QA/Motion/report.py . Builds/MotionAudit --rebuild
   ```

   总报告需要 `Builds/PlayCheck/Baseline13/<角色编号>` 中的修订前转头、冲刺、急停、展翼、滑翔、出手原始帧。历史嘴部数据为 `Builds/PlayCheck/JawBefore/<角色编号>/jaw.csv`。若已有改动前的平地、上坡、上阶 117 组记录，可追加 `--surfaces-before 路径`。编码需本地 FFmpeg 或 imageio_ffmpeg。报告生成后逐段完整解码核对帧数。

## 读图与口径

- `index.html` 每人 38 秒，共 1,140 帧。0–2 秒是转头和眨眼，2–26 秒在独立动作台播放连续走、跑、转向、冲刺、松键、回望及受力动作。26–38 秒在实景里从待机直接折返、起跑、急停、起跳、滑翔、落地、释放六种招式并换人接击。每段内部都按 60 Hz 运行，每两步取一帧。测试全程无声，不支持依据此片段评价设备帧率、音画同步、人类操控难度或真实击杀效果。爆发前只在测试对象上补足潮能。
- `faces.html` 同一目标点、同一镜距，按正面、左右 45°、背面取四视图。原模型使用原始网格、原主要材质纹理，将上半脸共用的纹理坐标刚性配准后展示。绑定、游戏展台、营地待机共用实际角色材质。可展开轻量网格进行对照。原始眼位标记保留角色本来的歪头角度。
- `jaw*.csv` 以蒙皮前后的同一组顶点为依据。单独把头骨上下旋转 7° 并分别左右偏转 26°，测量口鼻区实际蒙皮位置与刚性随头运动的偏差，单位为毫米。它不能代表完整脸部或屏幕像素误差。
- `track.csv` 的位置取动作台骨架世界坐标。`contact.csv` 在稳定移动且处于支撑期时检查脚踝水平漂移和脚底相对高度。`surfaces.csv` 使用独立的平地、11° 坡面与每级高 7.2 厘米、深 68 厘米的台阶，设 30、60、120 Hz 三种驱动频率。轨道 0–4 依次为平地、上坡、上阶、下坡、下阶。
- `settle.csv` 从动作台松键前半秒记录至两秒后。头发或发辫、衣摆或缎带取选定末端骨骼相对绑定姿势的转角，肩和髋取相对角色朝向的偏航角。`grip.csv` 只统计具有刚性握点的五位角色，道具根节点相对手部安装位置的偏差无法证明每个指尖均已接触。
- `field.csv` 的负帧对应待机和往返段。`hands.csv` 以米记录双手相对人物根节点的局部坐标。`release.csv` 统计规则首次释放，`stage.csv` 检查独立展台的释放标记。两份记录中 0–2 为三段普攻，3 为重击，4 为战技，5 为爆发。

`Builds/HeadCache` 含原模型局部网格与纹理，仅供本地离线比对。交付图册和录制资料时排除缓存、工程副本、原始素材、真实存档及含本地路径的日志。
