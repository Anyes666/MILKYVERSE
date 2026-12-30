using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
#pragma warning disable 0649
        [Serializable] sealed class PartyReference { public string[] order;public string active; }
#pragma warning restore 0649
        [Serializable] sealed class OldSite
        {
            public int slot;
            public string site;
            public float x,y,z;
            public bool fromTable;
            public Vector3 returnPoint;
            public PartyReference party;
        }

        // Only points adjacent to a real address in this version of the
        // original map are admissible. Never parse coordinates from a URL.
        static bool NearOldSite(OldSite entry,int slot)
        {
            if(entry==null||slot<1||slot>3||entry.slot!=slot||string.IsNullOrEmpty(entry.site))return false;
            var p=new Vector3(entry.x,entry.y,entry.z);
            if(entry.site=="camp")return (p-CampRule).sqrMagnitude<=16&&
                (!entry.fromTable||BesideTable(entry.returnPoint));
            if(entry.fromTable)return false;
            var data=JsonUtility.FromJson<HomeValley.Catalogue>(Resources.Load<TextAsset>("OldValley/Journey").text);
            foreach(var site in data.sites)if(site.id==entry.site)
                return (p-new Vector3(site.x,site.y,site.z)).sqrMagnitude<=3.16f*3.16f;
            return false;
        }

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern int TideOpenLegacy(int slot,string payload);
        [DllImport("__Internal")] static extern string TideReturnedSite(int slot);
#endif

        bool OpenLegacy(int slot,Vector3 rulePosition,string siteId)
        {
            try{
                var site=new OldSite{slot=slot,site=siteId,x=rulePosition.x,y=rulePosition.y,z=rulePosition.z};
                // Older bundled valleys require the camp anchor to open the
                // original table script. Keep the real Unity return position
                // in the same one-shot envelope, without changing their API.
                if(siteId=="camp"&&BesideTable(rulePosition)){
                    site.fromTable=true;site.returnPoint=rulePosition;
                    site.x=CampRule.x;site.y=CampRule.y;site.z=CampRule.z;
                }
                if(!NearOldSite(site,slot))return false;
#if UNITY_ANDROID && !UNITY_EDITOR
                using(var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using(var activity=player.GetStatic<AndroidJavaObject>("currentActivity"))
                using(var bridge=new AndroidJavaClass("game.milkwa.echovalley.OldValley"))
                    return bridge.CallStatic<bool>("openAt",activity,slot,JsonUtility.ToJson(site));
#elif UNITY_WEBGL && !UNITY_EDITOR
                return TideOpenLegacy(slot,JsonUtility.ToJson(site))==1;
#else
                return false;
#endif
            }catch(Exception e){Debug.LogWarning("Legacy entry: "+e.GetType().Name);return false;}
        }

        // The old adventure remains the only writer of its formal party.
        // The return shortcut previews the projection before any seat changes.
        double oldPartyPreviewUntil;
        bool CanPreviewReturn=>Zone==0&&page==Page.Play&&book.HasOriginal&&!InBattle&&!raceOn&&!HearthOpen&&
            !drill&&!field.cast.Riding&&!vaulting&&Time.unscaledTimeAsDouble<oldPartyPreviewUntil;
        bool ReturningPosition(int slot,out Vector3 rulePosition)
        {
            oldPartyPreviewUntil=0;rulePosition=default;
            try{
                string payload=null;
#if UNITY_ANDROID && !UNITY_EDITOR
                using(var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using(var activity=player.GetStatic<AndroidJavaObject>("currentActivity"))
                using(var bridge=new AndroidJavaClass("game.milkwa.echovalley.OldValley"))
                    payload=bridge.CallStatic<string>("takePosition",activity,slot);
#elif UNITY_WEBGL && !UNITY_EDITOR
                payload=TideReturnedSite(slot);
#endif
                if(string.IsNullOrEmpty(payload)||payload.Length>768)return false;
                var site=JsonUtility.FromJson<OldSite>(payload);
                if(!NearOldSite(site,slot))return false;
                MeasureAddress("back",site.site);
                rulePosition=site.fromTable?site.returnPoint:new Vector3(site.x,site.y,site.z);
                if(site.party!=null&&slot==journey&&book.Reference(roster,site.party.order,site.party.active,hp)){
                    if(current!=book.party[book.active])Equip(book.active,true);
                    Remember();oldPartyPreviewUntil=Time.unscaledTimeAsDouble+14;
                }
                return true;
            }catch(Exception e){Debug.LogWarning("Legacy return: "+e.GetType().Name);return false;}
        }
    }
}
