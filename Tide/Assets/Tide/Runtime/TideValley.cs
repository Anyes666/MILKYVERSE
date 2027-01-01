using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        const string Camp="营地长桌";
        // Original coordinates of the camp and the SupperTable in valley.json.
        static readonly Vector3 CampRule=new Vector3(3,1.03f,-44);
        static readonly Vector3 TableRule=new Vector3(6.1f,1.067f,-38.95f);
        static Vector3 TableCenter=>HomeValley.Offset+TableRule;
        const float AddressReach=3.15f;
        string district;
        string LocalName=>Zone==0?(district??"溪边营地"):Subregion[Zone];
        HomeValley.Address closest,alternative,markedSite;
        string otherChoice;
        float nextSearch;
        bool atTable,markedTable;

        static bool BesideTable(Vector3 p)=>Range(p,TableRule)<=3.001f&&Abs(p.y-TableRule.y)<1.7f;

        // Approach from the camp side. Probe the same floor and clearance
        // as the return check, so the map does not lead into the tabletop.
        static Vector3 TableApproach(){
            for(int ring=0;ring<4;ring++)for(int i=0;i<16;i++){
                var p=TableCenter-Ahead(22.5f*i)*(1.6f+ring*.37f);
                if(Landing(p,out var safe)&&BesideTable(safe-HomeValley.Offset))return safe;
            }
            return HomeValley.Point(6.1f,-40.8f);
        }

        void ScanValley(){
            if(Zone!=0){closest=alternative=markedSite=null;atTable=markedTable=false;return;}
            if(tracked&&pin==Camp&&(mark-Area.spawn).sqrMagnitude<.01f)mark=TableApproach();
            // Recheck on interaction and near a selected marker, before the
            // general navigation code clears tracking on arrival.
            if(worldTime>=nextSearch||tapUse||tracked&&(mark-pos).sqrMagnitude<12){
                nextSearch=worldTime+.08f;
                float best=float.PositiveInfinity;
                HomeValley.Address west=null,east=null,selected=null;
                foreach(var address in Area.valley.data.sites){
                    float d=(address.Point-pos).sqrMagnitude;
                    if(d<best){best=d;west=address;east=null;}
                    else if(west!=null&&address.x==west.x&&address.z==west.z)east=address;
                    if(d<AddressReach*AddressReach&&(address.Point-mark).sqrMagnitude<.01f&&
                       (tracked||address==markedSite)&&SiteName(address)==pin)selected=address;
                }
                markedSite=selected;
                var active=selected??(east!=null&&pos.x>west.Point.x?east:west);
                var other=active==west?east:active==east?west:null;
                if(other!=alternative||closest!=active){
                    alternative=other;
                    otherChoice=other==null?null:"地图可选 · "+SiteName(other);
                }
                closest=active;
                district=FrostLanding.Here(pos)?FrostLanding.Place:HillMarket.Here(pos)?HillMarket.Place:pos.x>-58&&pos.z>-42?"晾潮埠":pos.x>-113&&pos.z<8?"东岭栈道":closest?.region;
            }
            // Keep the original camp shortcut without swallowing the nearby
            // Ember address. A chosen site takes precedence in overlapping radii.
            float spawnGap=(pos-Area.spawn).sqrMagnitude;
            bool nearerSite=closest!=null&&(closest.Point-pos).sqrMagnitude<Min(spawnGap,AddressReach*AddressReach);
            atTable=(markedSite==null||(markedSite.Point-pos).sqrMagnitude>=AddressReach*AddressReach)&&
                    (BesideTable(pos-HomeValley.Offset)||spawnGap<3.75f*3.75f&&!nearerSite);
            // A chosen table remains the action through deceleration, until
            // leaving the table or selecting another marker.
            markedTable=atTable&&pin==Camp&&(tracked||markedTable)&&(mark-pos).sqrMagnitude<12;
        }
        static string JourneyNames(string text)
        {
            if(string.IsNullOrEmpty(text))return text;
            return text.Replace("奶鼠·阿鼠","巷尾阿鼠").Replace("奶蛙","池咚咚").Replace("奶蛋","壳团团")
                .Replace("阿斑","斑小棱").Replace("阿班","斑小棱").Replace("栗芽枝","栗芽").Replace("栗芽","栗芽枝")
                .Replace("鸣弦","汀半弦").Replace("雪绒","霜绒扣").Replace("伊芙琳","岑时苒")
                .Replace("月见里澪","汐原澪").Replace("瑟琳娜","凛栖枝");
        }
        static string SiteName(HomeValley.Address s)=>(s.kind=="story"?s.number+" · ":"")+JourneyNames(s.name);
        void AddValleyPins(){
            pins.Add((Camp,TableApproach(),10000));
            int firstNewPin=pins.Count;
            AddWorkshopPins();
            pins.Add(("东岭风旗",new Vector3(-94.5f,-.35f,0),34_101));
            pins.Add(("观潮台",new Vector3(-40,1,-64),34_102));
            int added=pins.Count-firstNewPin;
            foreach(var s in Area.valley.data.sites)if(s.kind=="story")pins.Add((SiteName(s),s.Point,10001+s.number));
            foreach(var s in Area.valley.data.sites)if(s.kind!="story")pins.Add((SiteName(s),s.Point,10100+pins.Count-added));
            pins.Add((PracticeNames[3],Brake,34003));
        }
        void ValleyTags(){
            if(Area.valley==null||InBattle)return;
            WorkshopTags();HearthTags();RidgeTags();
            if((!tracked||pin!=Camp)&&Range(pos,TableCenter)<14)Tag(TableCenter+Up*1.6f,Camp,Honey,17,"home");
            if(!atTable&&closest!=null&&alternative!=null&&Range(closest.Point,pos)<=AddressReach)
                Tag(closest.Point+Up*2.12f,otherChoice,Honey,16,"flag");
            if(closest!=null&&Range(closest.Point,pos)<15&&!atTable&&Range(closest.Point,pos)>3&&
               (!tracked||(mark-closest.Point).sqrMagnitude>.01f))
                Tag(closest.Point+Up*1.72f,SiteName(closest),Milk,17,"flag");
        }
        bool AtOriginal=>Zone==0&&(atTable||closest!=null&&(closest.Point-pos).sqrMagnitude<AddressReach*AddressReach);
    }
}
