using UnityEditor;
using UnityEngine;

namespace Milk.Tide
{
    public sealed class TideImports : AssetPostprocessor
    {
        public override uint GetVersion() => 2;
        void OnPreprocessTexture(){
            if (!assetPath.StartsWith("Assets/Resources/")) return;
            var ui=assetPath.Contains("/Heads/")||assetPath.Contains("/HudArt/")||assetPath.Contains("/Banners/");
            if(!ui)return;
            var i=(TextureImporter)assetImporter;
            i.sRGBTexture=true;i.alphaIsTransparency=true;i.wrapMode=TextureWrapMode.Clamp;
            i.mipmapEnabled=true;i.filterMode=FilterMode.Trilinear;
            i.maxTextureSize=assetPath.EndsWith("/HudArt/Board.png",System.StringComparison.Ordinal)?2048:
                assetPath.Contains("/Banners/")?1024:assetPath.Contains("/HudArt/")?1024:256;
            i.textureCompression=assetPath.Contains("/HudArt/")?TextureImporterCompression.Uncompressed:TextureImporterCompression.CompressedHQ;
        }
        void OnPreprocessAudio(){
            const string music = "Assets/Resources/Music/";
            if(!assetPath.StartsWith(music))return;
            var i=(AudioImporter)assetImporter;
            bool bg=assetPath==music+"tide.wav"||assetPath.StartsWith(music+"Rework/loop_");
            i.forceToMono=false;
            var s=i.defaultSampleSettings;
            s.compressionFormat=AudioCompressionFormat.Vorbis;
            s.quality=bg?.72f:.85f;
            s.loadType=bg?AudioClipLoadType.CompressedInMemory:AudioClipLoadType.DecompressOnLoad;
            i.defaultSampleSettings=s;
        }
    }
}
