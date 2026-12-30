# 云上家书 · 逐羽的燕子纸鸢

[追飞机位](chase.png) · [缩小预览](small.png) · [侧上方](bank.png) · [竹架与提线](underside.png) · [夜色试光](night.png)

[编辑工程](MailKite.blend) · [游戏模型](../../../game/assets/valley-kite.glb) · [生成脚本](kite.py) · [导出核对](audit.json)

逐羽把自己的铜边风镜戴在燕首，背上放一封用奶滴火漆封好的家书。绯红翼面上有成对的卷云，青绿下缘由竹条撑成弧形。燕尾的两个红绳结给游戏中的飘带留了接点。编辑工程里的主体按左右翼、两侧燕尾、燕首与躯干、家书分为六个顶点组。预览采用 Blender 5.2 Cycles 的 CPU 渲染，后视机位在 (0, −9, 2.8) 米并朝向原点，夜色图只用于检查暗光下的轮廓与色块，实机效果还取决于游戏灯光与镜头。

## 运行时接入

| 项目 | 约定 |
| --- | --- |
| 主体 | MailKite，一个网格、一个双面图元，无骨骼，无动画，无贴图，节点为单位变换 |
| 尺寸 | 翼展 3.700 米，前后长 2.357 米，高 1.359 米。纸鸢主体已向前仰 26° |
| 朝向 | Blender 正 Y 向前、正 Z 向上。glTF 和 Babylon 右手系负 Z 向前、正 Y 向上 |
| 飘带起点 | Blender 局部 (±0.62, −1.24, −0.60)，Babylon 局部 (±0.62, −0.60, +1.24) 米。负号为左侧 |
| 着色 | 原件 Paint 透明度均为 1。导出 COLOR_0 为线性 FLOAT VEC3，默认完全不透明，沿用 preparePaintColors 一次后接游戏绘制材质 |
| 文件 | 527,548 字节，11,912 个导出顶点，16,248 个三角形 |

## 从仓库根目录重建

下列命令会重新生成同名工程、模型、核对记录和五张预览。手工改模请另存。删除命令末尾的双横线及其后开关可跳过渲染。

~~~powershell
$blender = 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -t 3 -b --factory-startup --python-exit-code 1 -P valley/art/skypost/kite.py -- --preview --views
~~~

生成时复用 [饭铃节几何工具](../supper_shapes.py)，检查封闭网格边、颜色、法线、三角形面积、节点数、变换和两处绳结附近的几何。角点颜色在同一张绢面上区分各色滚边，金线、花纹、竹架、信纸和绳结使用立体几何。运行时两条长飘带由游戏生成。
