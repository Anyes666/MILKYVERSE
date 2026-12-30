# 绯灯的两种做法

这次对照解决一个具体问题。现有奶家人经过本机的多视图重建后，是否更适合直接放进战斗？

## 结果

| 版本 | 三角形 | 文件字节 | 游戏用途 |
| --- | ---: | ---: | --- |
| [自行建模的绯灯，对照样本](../../../verification/valley/lantern/shape/refined/source-ember.glb) | 30,280 | 1,423,724 | 44 根骨骼、19 段动作、眨眼、耳朵与尾巴摆动，为这次多视图试验提供原始输入 |
| [自行建模的绯灯，最终游戏版](../../../game/assets/party-ember.glb) | 40,130 | 1,788,188 | 45 根骨骼、19 段动作，另添随掌心运动的枫叶提灯、双层衣摆与鞋面绣花。战斗及编队用同一文件 |
| [本地混元直接输出](../../../verification/valley/lantern/shape/refined/reconstructed.glb) | 451,738 | 8,132,024 | 单个静态白模，未封闭，无绑定、动画或纹理坐标 |
| [归家青瓷](../../../game/assets/lantern-keepsake.glb) | 18,250 | 445,720 | 由上行结果清理减面，另制笑眼、金边底座和釉色。巡灯夜航第一次收到家信后可旋转查看 |

从[正面](../../../verification/valley/lantern/shape/refined/shapes-front.png)、[侧前](../../../verification/valley/lantern/shape/refined/shapes-quarter.png)、[背面](../../../verification/valley/lantern/shape/refined/shapes-back.png)观察。每张左为自行塑形，右为混元输出。两边使用相同的正交相机、等高缩放、陶土白材质和灯光。尾巴、衣摆和灯笼轮廓还原较好，重建后眼线、指缝和金属边缘变软，项链与衣领局部融合。游玩中需要保留独立部件、表情和可控制的关节，所以十二名上场角色沿用自制网格和绑定。静物更能利用连续造型的长处。

输入是[自行建模角色的四向渲染](../../../verification/valley/lantern/shape/refined/views/)，固定在待机首帧。这是一次已有模型的重建保真试验，只覆盖一位角色和指定配置。没有比较两个作者从相同文字设定开始创作的效果，也未测试本机其他模型或生成纹理。

## 显存与运行条件

RTX 5060 Laptop GPU，PyTorch 2.7.1+cu128。本机已有 Hunyuan3D-2mv 半精度权重。图像编码、采样、解码依次进入显存，阶段间将用完的模型移回主存。三维模型生成只发生在制作时，试玩包不含模型权重、推理环境或生成服务。

| 记录 | 首轮旧造型 | 第二轮精修造型 |
| --- | ---: | ---: |
| 引导计算 | 合并 | 顺序分支 |
| 框架分配器上限，MiB | 3,328 | 3,008 |
| PyTorch 已分配峰值，MiB | 2,892 | 2,529 |
| PyTorch 预留峰值，MiB | 3,264 | 2,812 |
| 整卡最低空闲采样，MiB | 1,450 | 2,087 |
| [首轮记录](../../../verification/valley/lantern/shape/inference.json) / [第二轮记录](../../../verification/valley/lantern/shape/refined/inference.json) | 旧版四视图 | 精修样本四视图 |

两次输入与整卡初始占用均有不同，不能把差值全部归因于拆分计算。第二轮从脚本开始到解码完成约 128.55 秒。整卡由 nvidia-smi 间歇采样，会漏掉瞬时峰值。框架上限不约束驱动和其他进程。脚本预留主存 8,500 MiB 的启动门槛，显存不足时主动中止。初轮过时的中间白模已移除。

## 复查与复做

在仓库根目录用 PowerShell。常规开发无需再次生成。已有的 [Blender 工程](porcelain.blend) 可直接打开。只需比较成品时，用下面命令在新目录渲染，不占用推理显存。

```powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$sample = 'verification/valley/lantern/shape/refined'
$trial = 'valley/node_modules/shape-recheck'
& $blender -b -t 4 --factory-startup --python-exit-code 1 -P valley/art/compare/shape_studio.py -- compare $trial "$sample/source-ember.glb" "$sample/reconstructed.glb"
```

重新推理时使用本机已有的引擎、权重与独立依赖目录。测试所用临时依赖副本已清理。对应版本为 regex 2025.11.3、tifffile 2024.9.20、filelock 3.20.0、sympy 1.14.0、mpmath 1.3.0、platformdirs 4.3.8。已有环境缺库时可用环境变量 `LANTERN_PYLIB` 指向独立 Python 包目录。无需改动原环境。

```powershell
$engine = 'E:\AI\Engines\3D-Static-20261220'
$weights = 'E:\AI\Models\Local3D\Hunyuan3D-2mv'
& "$engine/hy-env/Scripts/python.exe" -I -B -X utf8 valley/art/compare/offline_shape.py $engine $weights "$sample/views" $trial
```

种子 231208，30 步，引导强度 5，分辨率 256，每批查询 3,072 点。默认使用顺序引导和密集网格提面。本机分层提面实现曾在分数步长处失败，最终成品使用密集提面。对照图如需换视图，可将摄影脚本参数改成 `-- inputs 输出目录 "$sample/source-ember.glb"`。[kiln.py](kiln.py) 从第二轮白模读取，写入正式瓷灯和工程，仅在确需重建时运行。
