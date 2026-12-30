param(
    [Parameter(Mandatory=$true)] [string]$Project,
    [Parameter(Mandatory=$true)] [string]$Output,
    [string]$Folder="Motion13Sample"
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$source=Join-Path $Project "Builds/PlayCheck/$Folder"
$cards=(Get-Content -Raw -LiteralPath (Join-Path $Project 'Assets/Resources/TideRoster.json') -Encoding utf8 | ConvertFrom-Json).cards
$null=New-Item -Path $Output -ItemType Directory -Force
function New-ContactSheet([string]$file,[string]$heading,[array]$rows){
    $tile=352
    $spacing=12
    $left=140
    $right=40
    $top=153
    $width=$left+4*$tile+3*$spacing+$right
    $height=$top+$rows.Count*($tile+$spacing)+63
    $bitmap=[System.Drawing.Bitmap]::new($width,$height)
    $graphics=[System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#F7F4ED'))
    $graphics.TextRenderingHint=[System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $color=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#193F47'))
    $muted=[System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#496761'))
    $title=[System.Drawing.Font]::new('Microsoft YaHei',37,[System.Drawing.FontStyle]::Bold,[System.Drawing.GraphicsUnit]::Pixel)
    $sub=[System.Drawing.Font]::new('Microsoft YaHei',25,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
    $label=[System.Drawing.Font]::new('Microsoft YaHei',21,[System.Drawing.FontStyle]::Regular,[System.Drawing.GraphicsUnit]::Pixel)
    try {
        $graphics.DrawString($heading,$title,$color,36,27)
        $graphics.DrawString('回响谷  /  寄往明天',$label,$muted,($width-256),45)
        $labels=@('原始模型','静止绑定','游戏展台','营地实景')
        for($i=0;$i -lt 4;$i++){
            $x=$left+$i*($tile+$spacing)
            $graphics.DrawString($labels[$i],$sub,$color,$x,102)
        }
        for($j=0;$j -lt $rows.Count;$j++){
            $card=$cards[$rows[$j].hero]
            $angle=$rows[$j].angle
            $y=$top+$j*($tile+$spacing)
            $graphics.DrawString($card.display,$label,$color,32,($y+143))
            $graphics.DrawString("$angle°",$label,$muted,32,($y+179))
            for($i=0;$i -lt 4;$i++){
                $x=$left+$i*($tile+$spacing)
                $fileName=Join-Path $source ($card.id+"/head_"+$angle+"_"+$i+".png")
                $image=[System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $fileName).Path)
                try{$graphics.DrawImage($image,$x,$y,$tile,$tile)}finally{$image.Dispose()}
            }
        }
        $graphics.DrawString('Unity 编辑器播放模式  /  每行使用同一焦距与角度。原模按上半脸刚体配准，待机姿势、材质和光照会影响外观。',$label,$muted,36,($height-52))
        $target=Join-Path (Resolve-Path -LiteralPath $Output).Path $file
        $bitmap.Save($target,[System.Drawing.Imaging.ImageFormat]::Png)
    }finally{
        foreach($resource in @($bitmap,$graphics,$color,$muted,$title,$sub,$label)){$resource.Dispose()}
    }
}
$starter=@(22,21,23,24) | ForEach-Object { @{hero=$_;angle=0} }
New-ContactSheet '初始四人.png' '初始四人  ·  正面同镜对照' $starter
foreach($hero in (12..24)){
    $rows=@(0,-45,45,180) | ForEach-Object { @{hero=$hero;angle=$_} }
    New-ContactSheet ($cards[$hero].display+'.png') ($cards[$hero].display+'  ·  四个角度') $rows
}
