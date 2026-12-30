using System;
using System.IO;
using System.Text;
using System.Linq;
using UnityEngine;
using UnityEditor;

namespace Milk.Tide
{
    // Source icons stay untouched for IMGUI and old configurations. Regenerate
    // the board after editing the originals. Coordinates are bottom-left pixels.
    public static class TideAtlas
    {
        const string Folder="Assets/Resources/HudArt/";
        const string Board=Folder+"Board.png", Layout=Folder+"BoardLayout.txt";
        const int Border=16, Edge=2048, Cell=192+2*Border;
        static string[] Sources()=>Directory.GetFiles(Folder,"*.png").Where(p=>Path.GetFileName(p)!="Board.png")
            .OrderBy(p=>Path.GetFileName(p),StringComparer.Ordinal).ToArray();

        [MenuItem("Tide/Rebuild HUD board")]
        public static void Bake()
        {
            var pixels=new Color32[Edge*Edge];
            var names=new StringBuilder();
            var tex=new Texture2D(2,2,TextureFormat.RGBA32,false);
            int n=0; var paths=Sources();
            try{
                foreach(string path in paths){
                    var name=Path.GetFileNameWithoutExtension(path);
                    if(!tex.LoadImage(File.ReadAllBytes(path)))throw new InvalidDataException(path);
                    int x,y,w=tex.width,h=tex.height;
                    if(name=="crest"&&w==512&&h==384){x=0;y=Cell*7;}
                    else if(name=="divider"&&w==1024&&h==128){x=512+2*Border;y=Cell*7;}
                    else if(w==192&&h==192&&n<63){x=n%9*Cell;y=n/9*Cell;n++;}
                    else throw new InvalidDataException("HUD board layout must be updated for "+path);
                    x+=Border;y+=Border;
                    var src=tex.GetPixels32();
                    for(int v=-Border;v<h+Border;v++){
                        int offset=(y+v)*Edge+x, row=Mathf.Clamp(v,0,h-1)*w;
                        for(int u=-Border;u<w+Border;u++)
                            pixels[offset+u]=src[row+Mathf.Clamp(u,0,w-1)];
                    }
                    names.Append(name).Append(' ').Append(x).Append(' ').Append(y).Append(' ').Append(w).Append(' ').Append(h).Append('\n');
                }
                if(!tex.Reinitialize(Edge,Edge,TextureFormat.RGBA32,false))throw new InvalidDataException("Resize HUD");
                tex.SetPixels32(pixels);tex.Apply(false,false);
                File.WriteAllBytes(Board,tex.EncodeToPNG());
                File.WriteAllText(Layout,names.ToString(),new UTF8Encoding(false));
            }finally{UnityEngine.Object.DestroyImmediate(tex);}
            AssetDatabase.ImportAsset(Board,ImportAssetOptions.ForceSynchronousImport);
            var imp=(TextureImporter)AssetImporter.GetAtPath(Board);
            imp.npotScale=TextureImporterNPOTScale.None;
            imp.textureCompression=TextureImporterCompression.Uncompressed;
            imp.maxTextureSize=Edge;imp.sRGBTexture=true;imp.alphaIsTransparency=true;
            imp.mipmapEnabled=true;imp.wrapMode=TextureWrapMode.Clamp;imp.filterMode=FilterMode.Trilinear;
            imp.SaveAndReimport();
            AssetDatabase.ImportAsset(Layout,ImportAssetOptions.ForceSynchronousImport);
            Debug.Log("TIDE HUD board="+paths.Length+" original icons 2048x2048, 16px replicated gutters");
        }
    }
}
