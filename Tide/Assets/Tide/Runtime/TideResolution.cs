using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // In light mode the 3D pass has its own resolution. HUD, photo,
        // portraits, map and the title continue to use the device backbuffer.
        RenderTexture lightPicture;
        void ReleasePicture()
        {
            if(!lightPicture)return;
            if(cam&&cam.targetTexture==lightPicture)cam.targetTexture=null;
            lightPicture.Release();Destroy(lightPicture);lightPicture=null;
        }
        bool sceneCovered;
        int sceneMask;
        void UpdateSceneCover()
        {
            // The chart and loading art completely cover the scene. Keep the
            // camera alive for the HUD, without rendering a half-built shore.
            bool cover=loading||page==Page.Map;
            if(!cam||sceneCovered==cover)return;
            if(cover){sceneMask=cam.cullingMask;cam.cullingMask=0;}
            else cam.cullingMask=sceneMask;
            sceneCovered=cover;
        }
        void LateUpdate()
        {
            UpdateSceneCover();
            if(runningMinute!=null)TrackMinute();
            MeasurePlayFrame();
#if UNITY_EDITOR
            if(Checking&&(meterSegment.Length>0||preparedLensFrame==Time.frameCount))return;
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
            ConfigureTarget();
#endif
            if(cam&&field!=null&&!sceneCovered&&!west&&page!=Page.Party&&page!=Page.Glass)
                field.cast.PrepareView(cam,page==Page.Photo);
        }
#if UNITY_ANDROID && !UNITY_EDITOR
        bool unsupportedTarget;
        void ConfigureTarget()
        {
            if(!cam||unsupportedTarget)return;
            if(!smallEffects||Screen.height<=800||Screen.width<Screen.height){
                ReleasePicture();return;
            }
            bool active=page==Page.Play&&!west&&!loading&&field!=null;
            if(!active){
                if(cam.targetTexture==lightPicture)cam.targetTexture=null;
                return;
            }
            int width=Mathf.RoundToInt(720f*Screen.width/Screen.height);
            if(lightPicture&&(lightPicture.width!=width||!lightPicture.IsCreated()))ReleasePicture();
            if(!lightPicture){
                lightPicture=new RenderTexture(width,720,24,RenderTextureFormat.ARGB32){
                    name="Light field",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp,
                    useMipMap=false,autoGenerateMips=false
                };
                if(!lightPicture.Create()){
                    ReleasePicture();unsupportedTarget=true;return;
                }
            }
            if(cam.targetTexture!=lightPicture)cam.targetTexture=lightPicture;
        }
#endif
    }
}
