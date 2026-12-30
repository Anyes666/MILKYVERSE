using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        GameObject studio,exhibit;
        TideFx stageFx;
        int stageAttack=-1;
        Vector3 stagePoint;
        float stageMark,stageSpan,stageChain;
        bool stageContact;
        TidePose samplePose;
        Material paper;
        int selected,glass,previewType=-1;
        float galleryYaw,galleryPitch,portraitZoom,glassZoom=1,previewTime,targetZoom,oldField,openTime;
        string recital;
        Vector3 lookAt,oldCam;
        Quaternion oldFacing,oldSun;
        Color oldSunColor;
        bool photoClean,previewCacheDirty;
        static readonly int PreviewSeconds=Shader.PropertyToID("_MilkTidePreviewSeconds");
        readonly List<TideRoster.View> available=new List<TideRoster.View>();
        readonly List<(string title,Vector3 pos,int id)> pins=new List<(string title,Vector3 pos,int id)>();
        int pinPage;
        static int Rotate(int i,int length)=>(i%length+length)%length;
        void Panel(Page mode)
        {
            if(loading||page==Page.Title||page==Page.Down)return;
            if(page==mode)mode=Page.Play;
            if(page==Page.Settings)WriteOptions();
            if(mode==Page.Party&&(TrialActive||TrainingBattle||HearthOpen||vaulting)){
                Note("先结束本轮练习或离开机关，再调整队伍");return;
            }
            if(mode==Page.Party&&(field.cast.Riding||InBattle||act>=0||!grounded)){
                Note("请在落地、脱离交战后调整队伍");return;
            }
            if(mode==Page.Photo&&field.cast.Riding){Note("靠岸后可以拍照");return;}
            discardPrompt=false;
            CloseStudio();
            Guard();page=mode;delayNote=0;photoClean=false;
            if(mode==Page.Photo)foreach(var a in field.foes)a.Detail(false,0);
            Time.timeScale=mode==Page.Play?1:0;
            if(page==Page.Map)FindPins();
            if(page==Page.Party||page==Page.Glass){
                oldCam=cam.transform.position;oldFacing=cam.transform.rotation;oldField=cam.fieldOfView;
                oldSun=sun.transform.rotation;oldSunColor=sun.color;
                pivot.gameObject.SetActive(false);field.root.SetActive(false);
                studio=Child("展台",transform);RenderSettings.fog=false;
                cam.clearFlags=CameraClearFlags.SolidColor;
                sun.transform.rotation=Quaternion.LookRotation(new Vector3(.25f,-.52f,.92f));
                sun.color=new Color(1,.966f,.90f);
                var back=GameObject.CreatePrimitive(PrimitiveType.Quad);
                Destroy(back.GetComponent<Collider>());
                back.transform.SetParent(studio.transform,false);
                var rend=back.GetComponent<MeshRenderer>();
                rend.receiveShadows=false;rend.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
                paper=new Material(Resources.Load<Shader>("HudArt/PortraitStage"));rend.sharedMaterial=paper;
                fx.Tick(0,null,true);
                if(page==Page.Party)stageFx=studio.AddComponent<TideFx>();
                portraitZoom=targetZoom=0;openTime=0;
                if(page==Page.Party){StartCompany();Preview(current);}
                else {galleryPitch=8;galleryYaw=0;glassZoom=1;SetGlass(0);}
            }
            UpdateSceneCover();
            if(mode==Page.Play)Save();
        }
        void CloseStudio(bool unload=true)
        {
            Time.timeScale=1;cameraZoom=Clamp(cameraZoom,2.65f,9.2f);
            if(!studio)return;
            Shader.SetGlobalFloat(PreviewSeconds,0);
            sound.EndRehearsal();
            studio.SetActive(false);Destroy(studio);Destroy(paper);
            stageFx=null;stageAttack=-1;samplePose=null;studio=exhibit=null;
            cam.clearFlags=CameraClearFlags.Skybox;
            sun.transform.rotation=oldSun;sun.color=oldSunColor;RenderSettings.fog=true;
            field.root.SetActive(true);pivot.gameObject.SetActive(true);
            cam.transform.SetPositionAndRotation(oldCam,oldFacing);cam.fieldOfView=oldField;
            Trim(unload);Physics.SyncTransforms();
        }
        void ClearModel()
        {
            sound.EndRehearsal();
            if(stageFx)stageFx.Clear();
            stageAttack=-1;
            if(!exhibit)return;
            exhibit.SetActive(false);Destroy(exhibit);exhibit=null;
        }
        void Preview(int n)
        {
            if(!TideBook.CanPlay(n))return;
            PreviewModel(n);
        }
#if UNITY_EDITOR
        void PreviewAsset(int n){if(Checking)PreviewModel(n);}
#endif
        void PreviewModel(int n)
        {
            if(page!=Page.Party||n<0||n>=roster.cards.Length)return;
            ClearModel();selected=n;var card=roster.cards[n];
            galleryYaw=-8;previewTime=0;previewType=-1;openTime=0;
            var prefab=Resources.Load<GameObject>("Actors/"+card.id);
            if(!prefab){Note("角色暂时未就绪");return;}
            if(System.Array.IndexOf(book.party,n)<0)previewCacheDirty=true;
            exhibit=Instantiate(prefab,studio.transform,false);
            exhibit.transform.localScale=Vector3.one*card.scale;
            samplePose=new TidePose(exhibit,card.id,onStage:true);
            paper.SetColor("_Ink",card.Tint);
        }
        void PreviewMove(int n)
        {
            if(page!=Page.Party)return;
            if(n>=8){CompanyAction(n);return;}
            if(n<0||!exhibit)return;
            previewTime=0;previewType=n;stageAttack=-1;stageFx.Clear();
            recital=n switch{0=>"Groove",1=>"Walk",2=>"Run",3=>"Sprint",4=>"JabL",5=>"Charged",6=>"Slam",7=>"Burst",_=>""};
            sound.EndRehearsal();
            if(n!=0)portraitZoom=0;
            if(n>=4&&n<=7)StageStrike(n==4?0:n-2);
        }

        void StageStrike(int code)
        {
            var card=roster.cards[selected];
            stageAttack=code;
            stageContact=false;
            var beat=card.Move(code);
            recital=code==3?"Charged":beat.clip;
            stageSpan=code==3?.65f:beat.frames/24;
            stageMark=code==3?.34f:beat.hit/24;
            if(selected>=12)
            {
                stageMark=RelayMark(selected,code);
                stageSpan=Max(stageSpan,stageMark+.26f);
                // Earliest buffered follow-up, six rule steps after contact.
                stageChain=(CeilToInt((stageMark-.0001f)/Step)+6)*Step;
            }
            samplePose.SetMark(stageMark);
            // Aim beside the silhouette. This rehearsal has its own clock and
            // does not arm the live attack, spend energy or affect the party.
            var tr=exhibit.transform;
            stagePoint=tr.position+Up*card.height*.47f+tr.forward*.59f-tr.right*(card.height*.49f);
            stageFx.Begin(card.id,code,tr,stageSpan,stageMark,stagePoint);
            sound.Swing(card.id,code,stageSpan,stageMark,true);
            if((code==4||code==5)&&(selected==23||selected==19||selected==2||selected==15))
                stageFx.Ward(card.id,tr,stageSpan+.42f);
        }
        void SwitchLineup()
        {
            if(page!=Page.Party)return;
            if(!book.HasOriginal){Note("在营地长桌进入原旅程，保存并返回即可同步",4);return;}
            if(!book.SetOriginal(!book.usingOriginal,hp)){
                Note("队员还在休息，请先恢复体力");return;
            }
            Equip(book.active,true);Remember();Save();
            companySeat=book.active;seatPicked=false;Preview(current);sound.Cue("swap");
        }
        void Choose()
        {
            if(page!=Page.Party)return;
            if(!TideBook.CanPlay(selected)||companyTab!=0)return;
            if(hp[selected]<=0){Note("这位旅伴还在休息，回到场上稍候片刻");return;}
            int already=System.Array.IndexOf(book.party,selected);
            if(already<0&&book.usingOriginal){Note("正式队仅供沿用，请切回试用队再替换");return;}
            if(SwapToSeat(already)){
                book.party[already]=book.party[companySeat];
                already=-1;
            }
            if(already<0)book.party[companySeat]=selected;
            Equip(already>=0?already:companySeat,true);
            Remember();Panel(Page.Play);sound.Cue("swap");
            field.beacon.Pulse(pos+Up*.38f,Hero.Tint,.89f);
            Note(Hero.display+(book.Borrowed(book.active)?"  ·  练习试用，不改变原旅程":"  ·  已出场"));
        }
        void OpenGlass()
        {
            available.Clear();
            foreach(var entry in roster.views)if(entry.zone==Zone)available.Add(entry);
            if(available.Count==0)return;
            Panel(Page.Glass);
        }
        void SetGlass(int index)
        {
            if(page!=Page.Glass)return;
            previewCacheDirty=true;
            ClearModel();glass=Rotate(index,available.Count);
            var piece=available[glass];int id=piece.id;
            exhibit=TideVista.Place(studio.transform,id,Vector3.zero,1,0);
            lookAt=new Vector3(0,id==72||id==95?.135f:.28f,.15f);
            paper.SetColor("_Ink",Area.sky);galleryYaw=0;openTime=0;
            if(!book.vistas.Contains(id)){book.vistas.Add(id);Remember();}
        }
        void Cycle(int dir)
        {
            if(page==Page.Party)Preview(TideBook.PlayOrder[Rotate(System.Array.IndexOf(TideBook.PlayOrder,selected)+dir,13)]);
            if(page==Page.Glass)SetGlass(glass+dir);
            if(page==Page.Map)pinPage=Rotate(pinPage+dir,(pins.Count+5)/6);
        }
        void StudioTick(float dt)
        {
            if(!studio||!exhibit)return;
            openTime+=dt;previewTime+=dt;
            bool glassMode=page==Page.Glass;
            if(!glassMode){
                Shader.SetGlobalFloat(PreviewSeconds,Max(.001f,openTime));
                var card=roster.cards[selected];
                targetZoom=Lerp(targetZoom,portraitZoom,Ease(10,dt));
                float size=card.height;
                float yaw=galleryYaw;
                exhibit.transform.localRotation=Quaternion.Euler(0,yaw+180,0);
                float angle=previewType==1?1.6f:previewType==2?3.23f:previewType==3?6.38f:0;
                bool move=angle>0;
                if(previewType==4&&selected>=12&&stageAttack>=0&&stageAttack<2&&stageContact&&previewTime+.0001f>=stageChain)
                {
                    previewTime=Max(0,previewTime-stageChain);
                    StageStrike(stageAttack+1);
                }
                float end=previewType>=4&&previewType<=7?stageSpan:0;
                if(end>0&&previewTime>=end){previewType=-1;recital="";end=0;}
                samplePose.Tick(dt,exhibit.transform.forward*angle,0,true,false,move||previewType<0?"":recital,previewTime,end);
                float extent=Lerp(size*1.36f,selected<12?size*.82f:.575f,targetZoom);
                float height=Lerp(size*.456f,card.faceY-.049f,targetZoom);
                float distance=Max(1.95f,size*2.45f);
                cam.fieldOfView=Rad2Deg*2*Atan(extent/(2*distance));
                float center=Lerp(0,card.faceX,targetZoom)-extent*(offsetX+W*.5f*scale-Screen.width*.5f)/Max(1,Screen.height);
                cam.transform.position=new Vector3(center,height+.064f*size,-distance);
                cam.transform.LookAt(new Vector3(center,height,0));
            }else{
                cam.fieldOfView=43;
                Quaternion r=Quaternion.Euler(galleryPitch,galleryYaw+(!reduced?Sin(openTime*.52f)*1.6f:0),0);
                cam.transform.SetPositionAndRotation(lookAt-r*Vector3.forward*(1.10f*glassZoom),r);
            }
            float plane=12;
            float span=2*plane*Tan(cam.fieldOfView*Deg2Rad*.5f);
            var board=studio.transform.GetChild(0);
            board.SetPositionAndRotation(cam.transform.position+cam.transform.forward*plane,cam.transform.rotation);
            board.localScale=new Vector3(span*cam.aspect,span,1);
            paper.SetFloat("_Kind",glassMode?1:0);
            paper.SetFloat("_Phase",reduced?0:clock);
            paper.SetFloat("_Zoom",targetZoom);
            if(stageFx){
                if(stageAttack>=0&&!stageContact){
                    var tr=exhibit.transform;
                    float stature=roster.cards[selected].height;
                    stagePoint=tr.position+Up*stature*.47f+tr.forward*.59f-tr.right*(stature*.49f);
                }
                if(stageAttack>=0&&!stageContact&&previewTime+.0001f>=stageMark){
                    stageContact=true;
                    sound.Release(roster.cards[selected].id,stageAttack,preview:true);
                    stageFx.Impact(roster.cards[selected].id,stageAttack,exhibit.transform.position+Up*.85f,
                                   stagePoint,-exhibit.transform.forward);
                }
                stageFx.ActionClock(previewTime,stagePoint);
                stageFx.Tick(dt,cam,true);
            }
        }
        void Revive()
        {
            FreshParty();page=Page.Play;Recover(true);
            Note("全队已恢复，可以重新挑战");
        }
        static readonly Vector3 LibraryDoor=new Vector3(-34,0,3.45f);
        static readonly Vector3 HearthDoor=new Vector3(-17,0,22.1f);
        const string Skywatch="碧翅巡龙  ·  观测处";
        void FindPins()
        {
            if(field.chart==null)throw new System.InvalidOperationException("Map was not prepared");
            pins.Clear();pinPage=0;
            if(!Inside){
                for(int i=0;i<3;i++)pins.Add((Portal[i]+"  ·  "+Region[i+1],TideLayout.Gates[i]-Vector3.forward*1.45f,10+i));
                pins.Add(("东岭山口",HomeValley.Pass,14));
                AddValleyPins();
                // Keep the original address keys stable when adding front-page destinations.
                pins.Insert(4,("高窗书屋",LibraryDoor,16));
                pins.Insert(5,("炉边起居室",HearthDoor,17));
            }
            foreach(var s in Area.spots)if(Target(s)||s.type==Site.Whale)pins.Add((s.name,field.cast.Contact(s),s.id));
            pins.Add((field.lensName+"  ·  观景",field.lens,LensId[Zone]));
            pins.Add((Races[Zone]+"  ·  起点",startLine,15));
            foreach(var label in Area.labels)if(Inside||label.name!="高窗书屋")pins.Add((label.name,label.pos,0));
            foreach(var s in Area.spots)if(!Target(s)&&s.type!=Site.Whale&&s.id!=LensId[Zone]&&
                    (s.type!=Site.Scenic||s.action.Length>0))
                pins.Add(s.id==1855?(Skywatch,s.target,s.id):(s.name,field.cast.Contact(s),s.id));
            for(int i=0;i<field.stars.Count;i++)if(!Found(i))pins.Add(("星贝 "+(i+1),field.stars[i],30+i));
            if(Area.market!=null)for(int i=0;i<HillMarket.At.Length;i++)
                pins.Add((HillMarket.Names[i],HillMarket.At[i],34_201+i));
            if(Area.petals!=null)for(int i=0;i<CityPetals.At.Length;i++)
                pins.Add((CityPetals.Names[i],CityPetals.At[i],34_301+i));
            if(Area.press!=null)for(int i=0;i<WindPress.Spots.Length;i++)
                pins.Add((WindPress.Labels[i],WindPress.Spots[i],34_401+i));
            if(Area.keel!=null)pins.Add((KeelGauge.Name,KeelGauge.At,34_405));
            if(Area.frost!=null)for(int i=0;i<FrostLanding.At.Length;i++)
                pins.Add((FrostLanding.Names[i],FrostLanding.At[i],34_601+i));
            if(Area.rose!=null)for(int i=0;i<RoseDistrict.At.Length;i++)
                pins.Add((RoseDistrict.Names[i],RoseDistrict.At[i],34_501+i));
            MapIndex();
        }
        void Track(int n)
        {
            if(n<0){MapCommand(n);return;}
            if(TrialActive){Note("先完成练习或从左上角退出");return;}
            if(n>=pins.Count)return;
            if(raceOn){Note("巡游中，已标记下一个赛点");return;}
            var item=pins[n];
            if(frameTimes!=null&&item.id>0)MeasureAddress("map",item.id.ToString(System.Globalization.CultureInfo.InvariantCulture));
            EndMapSearch();
            Panel(Page.Play);SetPoint(item.pos,item.title);
            guideReady=false;
            GuideStep(mark);
            if(!guideValid)Note("暂未找到完整步道，显示目的地方向",3);
        }
    }
}
