# 回响谷静态光照

工具只在开发机离线运行。运行时读取 ArtKit 内 10 份 TideSun*.bytes，无需安装工具。游戏中的树、人物和天气仍有各自的动态着色。

1. 关闭正在运行的编辑器，为 Unity 批处理进程设置环境变量 TIDE_SUN_EXPORT 为一个新目录名，如 survey01，按工程说明执行 Milk.Tide.TideCheck.Run。退出后清除该变量。检查 Builds/PlayCheck/SunStudy/survey01 下有 10 个 mesh 和 9 个 bank。图书室使用独立室内材质。
2. 在本目录使用 Visual Studio x64 Native Tools 的 PowerShell 和有 NumPy 的 Python 3。执行下面的命令，按完整网格生成。只处理自己从工程导出的受信数据。C++ 仅为离线采样器。
   
       ./compile.ps1
       python -B bake.py survey01 light01 48
       python -B pack.py survey01 light01 pack01 0.79

3. 先比对 pack01/record.json 的源网格和输出 SHA-256，与 ArtKit 的现有文件做备份和差异核对。将有变化的 bytes 置入 Assets/Resources/ArtKit，保留原来的 meta。重新导入并分别运行 Play Mode、安卓和浏览器对照。检查 TIDE SUN 日志是否有批次不匹配。严禁将不对应的顶点颜色强制套用到新网格。
4. 不把编译物、采样中间文件、编辑器导出目录或整份临时包收入游戏。采样采用 48 方向和 0.79 混合强度，工具链浮点结果变化时需重新看图。

