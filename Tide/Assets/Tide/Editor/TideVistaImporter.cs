using UnityEditor;
using UnityEngine;

namespace Milk.Tide.Editor
{
    // The SPZ, raw camera view and depth buffer all stay outside Assets.
    internal sealed class TideVistaImporter : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith("Assets/Resources/Vistas/v", System.StringComparison.Ordinal)) return;
            var importer = (TextureImporter)assetImporter;
            importer.textureType = TextureImporterType.Default;
            importer.sRGBTexture = true;
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.isReadable = false;
            importer.mipmapEnabled = true;
            importer.wrapMode = TextureWrapMode.Clamp;
            importer.filterMode = FilterMode.Trilinear;
            importer.anisoLevel = 2;
            importer.alphaIsTransparency = true;
            importer.mipMapsPreserveCoverage = true;
            importer.alphaTestReferenceValue = .46f;
            importer.maxTextureSize = 1024;
            importer.textureCompression = TextureImporterCompression.Compressed;
            var mobile = importer.GetPlatformTextureSettings("Android");
            mobile.overridden = true;
            mobile.maxTextureSize = 1024;
            mobile.format = TextureImporterFormat.ASTC_6x6;
            importer.SetPlatformTextureSettings(mobile);
        }
    }
}
