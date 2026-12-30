using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class RoseDistrict
    {
        internal static readonly string[] Names={"长拱灯笼","石厅书箱","蓝厅花茶","叶窗标本","铜台果饮","双灯茶座",
            "暖巷行灯","阶上风灯","紫藤花铃","柳堤放舟","月桥接灯"};
        internal static readonly Vector3[] At={
            Archive+V(-2.28f,.021f,-3.86f),Salon+V(-2.60f,.014f,-3.8f),
            Salon+V(3,.016f,-3.8f),Salon+V(3.30f,.015f,3.8f),
            Juice+V(-.55f,.018f,1.49f),Juice+V(3.02f,.018f,-.97f),
            Lane+V(1.41f,.015f,8.02f),Lane+V(6.85f,2.04f,-5.70f),
            Arch+V(1.62f,.022f,-3.10f),G(19.02f,-56.63f),Crown(0)
        };
        internal static readonly Vector3[] Aim={
            Archive+V(-3.18f,1.9f,-4.05f),Salon+V(-3.70f,.77f,-3.8f),Salon+V(4.35f,.84f,-3.8f),
            Salon+V(4.90f,1.05f,3.80f),Juice+V(-.55f,1.37f,2.59f),Juice+V(3.25f,1.27f,-2.23f),
            Lane+V(2.555f,1.95f,8.02f),Lane+V(7.775f,3.8f,-6.09f),
            Arch+V(2.82f,1.46f,-3.10f),V(22.01f,7.36f,-56.49f),Crown(0)+U(1.53f)+Z*1.88f
        };
        internal static readonly Vector3[][] Lines={
            new[]{G(-15,-16),G(-15,-34),G(-15,-48.55f),G(-15,-65),G(-15,-80.53f),G(34,-80.53f),G(34,-48.55f),G(-24.4f,-48.55f)},
            new[]{G(-24.4f,-80.53f),G(-24.4f,-25.59f),G(34,-25.59f),G(34,-48.55f)},
            new[]{G(-15,-64),G(-8.05f,-63.47f),At[7]},
            new[]{G(4,-80.53f),G(4,-65.5f),Salon,G(4,-25.59f)},
            new[]{G(25,-48.55f),G(25,-35.5f),At[4]},
            new[]{G(14.5f,-25.59f),G(14.5f,-48.55f),At[9],G(16.3f,-62),Crown(-10.67f),Crown(0),Crown(10.67f)},
            new[]{G(16.3f,-62),G(15.33f,-67.5f),G(16.3f,-80.53f)},
            new[]{G(-15,-80.53f),G(-24.4f,-80.53f)}
        };
        static readonly string[] Verbs={"点亮花笼","翻开旧书","续一杯花茶","转动标本","调一杯果饮","点两盏灯","转向行灯","摇动风灯","轻拨花铃","放开缆绳","看桥下"};
        int flavor=-1,pattern;
        float timer,clock;
        internal int Flags {get;private set;}
        internal int Voyages {get;private set;}
        internal bool Running=>timer>0;
        internal bool InReach=>Running&&!Lit&&Abs(timer-Turn)<1.4f;
        internal bool Waiting {get;private set;}
        internal bool Lit {get;private set;}
        internal float Until=>timer-Turn;
        internal float Position01=>1-Clamp01(timer/Trip);
        const float Trip=14.4f,Turn=4.4f;
        readonly float[] pulse=new float[9];
        readonly Transform[] effects=new Transform[9];
        readonly GameObject[] tint=new GameObject[3];
        Transform boat,pagoda;
        GameObject wreath,bridgeLamp,cloth;
        static void On(GameObject element,bool b){if(element.activeSelf!=b)element.SetActive(b);}
        Transform Part(string title,Vector3 point,System.Action<TideArt> build){
            var pivot=new GameObject(title).transform;
            pivot.SetParent(w.root,false);pivot.localPosition=point;
            var kit=new TideArt(new TideLayout(Shore.City,pivot),a);
            build(kit);kit.Finish();
            return pivot;
        }
        void Assemble()
        {
            boat=Part("Reed ferry",FerryPoint(0),b=>Skiff(b,Vector3.zero));
            pagoda=Part("Bridge beacon",Aim[10],b=>{
                b.Rod(-U(.29f),U(.67f),.036f,.033f,Tile,7);
                b.Rod(-U(.34f),-U(.24f),.182f,.152f,Ink,8);
                b.Rod(U(.54f),U(.68f),.43f,.09f,Ink,8);
                b.Rod(U(.481f),U(.548f),.419f,.428f,Gilt,8);
                for(int j=0;j<8;j++){
                    var d=Rad(PI*j/4)*.244f;
                    var right=Rad(PI*(j+1)/4)*.244f;
                    b.WashQuad(d-U(.08f),right-U(.08f),right+U(.49f),d+U(.49f),Brick,Oak,Fog,Paper);
                    b.Rod(d-U(.116f),d+U(.53f),.023f,.023f,DarkOak,6);
                }
                b.Rod(-U(.142f),-U(.078f),.283f,.263f,Gilt,8);
            });
            bridgeLamp=Part("Borrowed flame",Aim[10]+U(.194f),b=>b.Glow(Vector3.zero,.949f,Flame)).gameObject;
            wreath=Part("Ferry catch",At[10]+U(.074f),b=>{
                for(int j=0;j<32;j++){
                    float f=PI*j/16;
                    var u=Rad(f);var v=Rad(f+.163f);
                    b.Beam(u*1.403f,v*1.403f,.068f,.035f,Gilt);
                    if(j%2==0){
                        b.Ball(u*1.403f+U(.074f),V(.055f,.137f,.05f),Flame,6);
                        b.Glow(u*1.403f+U(.106f),.168f,Flame);
                    }
                }
            }).gameObject;
            cloth=Part("Paired reading lights",Juice+V(6.47f,2.46f,-4.18f),b=>b.Glow(Vector3.zero,.785f,Flame)).gameObject;
            for(int i=0;i<3;i++){
                var offset=X*((i-1)*.355f);
                Color c=i==0?Red:i==1?Gilt:Mist;
                tint[i]=Part("Glass "+i,Aim[4]+U(.064f)+offset,b=>{
                    b.Ball(Vector3.zero,V(.106f,.059f,.106f),c,9);
                    b.Glow(U(.046f),.244f,c);
                    b.Rod(-X*.071f,U(.233f)+X*.061f,.014f,.014f,Paper,5);
                    b.Ball(U(.193f)+X*.03f,V(.081f,.072f,.08f),c,7);
                }).gameObject;
            }
            for(int i=0;i<9;i++){
                if(i==4)continue;
                int j=i;
                var p=Aim[i]+U(i==1?.054f:i==3?.131f:i==8?-.113f:0);
                if(i==6||i==7)p-=X*.28f;
                effects[i]=Part("South lane "+i,p,b=>{
                    if(j==1){
                        for(int s=-1;s<=1;s+=2){
                            var a0=Z*(.241f*s);
                            b.Beam(a0,a0+X*.341f+U(.183f),.015f,.014f,Dust);
                        }
                        b.Sail(-Z*.24f,Z*.24f,Z*.24f+X*.335f,-Z*.24f+X*.335f,Paper,0,0,0,0);
                        for(int k=0;k<6;k++)b.Beam(X*(.037f+k*.054f)+Z*.191f+U(.009f),X*(.037f+k*.054f)-Z*.185f+U(.009f),.01f,.005f,Dust);
                    }else if(j==3){
                        for(int k=0;k<13;k++){
                            var d=Rad(k*2.399f);
                            b.Rod(U(.007f*k),d*.121f+U(.12f+.022f*k),.012f,.006f,Hunter,5);
                            b.Ball(d*.126f+U(.124f+.022f*k),V(.045f,.047f,.046f),k%2==0?Gilt:Willow,6);
                        }
                    }else if(j==8){
                        b.Rod(Vector3.zero,-U(.235f),.041f,.142f,Gilt,8);
                        b.Rod(-U(.196f),-U(.268f),.147f,.158f,Flame,8);
                        b.Rod(-U(.239f),-U(.663f),.013f,.013f,Gilt,6);
                        b.Box(-U(.63f),V(.071f,.212f,.069f),Red);
                    }else b.Glow(Vector3.zero,j==2?.36f:.77f,j==0?Grass:Flame);
                });
            }
        }
        internal void Reset(){
            flavor=-1;clock=timer=0;Flags=Voyages=pattern=0;Waiting=Lit=false;
            for(int i=0;i<9;i++)pulse[i]=0;
            Draw(true);
        }
        Vector3 FerryPoint(float t)
        {
            float distance=Min(t*1.44f,1);
            return V(Lerp(22.324f,26,SmoothStep(0,1,distance)),Canal,-55.936f-16.652f*t);
        }
        void Draw(bool calm)
        {
            if(!Running)boat.localPosition=FerryPoint(Waiting||Lit?1:0);
            else boat.localPosition=FerryPoint(Position01);
            boat.localRotation=Quaternion.Euler(0,calm?0:-19*Sin(PI*Min(1,Position01*1.44f)),calm?0:1.72f*Sin(2.5f*clock));
            On(wreath,InReach);On(bridgeLamp,Lit||InReach);
            On(cloth,(pattern&32)!=0);
            for(int i=0;i<3;i++)On(tint[i],flavor==i);
            for(int j=0;j<9;j++){
                if(j==4)continue;
                var tr=effects[j];float k=pulse[j];
                bool active=j==3||j==8||k>0||((pattern>>j)&1)!=0;
                On(tr.gameObject,active);
                if(!active)continue;
                float t=calm?0:Sin(k*13)*Sin(PI*k/1.33f);
                if(j==3)tr.localRotation=Quaternion.Euler(0,(calm?0:128*k)+(pattern>>j&1)*132,0);
                else if(j==8)tr.localRotation=Quaternion.Euler(0,0,38*t);
                else if(j==1)tr.localRotation=Quaternion.Euler(0,0,4+(calm?0:Sin(PI*k/1.33f)*157));
                else tr.localScale=Vector3.one*(1+.14f*t);
            }
        }
        internal bool Tick(float dt,bool calm)
        {
            clock+=dt;bool arrived=false;
            for(int j=0;j<9;j++)pulse[j]=Max(0,pulse[j]-dt);
            if(Running){
                timer=Max(0,timer-dt);
                if(!Running){arrived=Waiting=!Lit;}
            }
            Draw(calm);
            return arrived;
        }
        internal string Verb(int i)
        {
            if(i==10){
                if(Running&&Lit)return "船灯已经亮起";
                if(Running)return InReach?"接住船灯":Until>0?"等船驶入拱下":"已驶过桥心";
                return Lit?"再接一次灯":Waiting?"请小船重来":"听桥下的水声";
            }
            if(i==9&&Running)return "小船正在靠近月桥";
            if(i==9&&(Waiting||Lit))return "再放一次船";
            if(i==5&&(pattern&32)!=0)return "熄灭双灯";
            if(i==0&&(pattern&1)!=0)return "合上花笼";
            return Verbs[i];
        }
        internal string Use(int i)
        {
            Flags|=1<<i;
            if(i<9){pulse[i]=1.33f;pattern^=1<<i;}
            switch(i){
                case 0:return (pattern&1)==0?"笼里暗了下来。":"绿光穿过枝叶。长廊那头，暖灯一直亮到天井。";
                case 1:return "纸页沙沙作响。隔壁的蓝厅里放着一壶热茶。";
                case 2:return "花茶还热着，透过绿窗能看见收好的枝叶。";
                case 3:return "一面是新芽，另一面开着小花。";
                case 4:flavor=(flavor+1)%3;return flavor==0?"微酸的山莓汁。再试一杯？":flavor==1?"橙花和蜂蜜都沉在杯底。":"薄荷水冒着细泡。";
                case 5:return (pattern&32)!=0?"角落里两盏灯一起亮了。":"双灯暗了下来，炉火还亮着。";
                case 6:return "沿暖灯走到天井，左手的石阶能登上二层。";
                case 7:return "楼下是暖巷。穿过去，紫藤后面有道花拱。";
                case 8:return "花铃响了。站在木拱下，能看见蓝金色的穹顶。";
                case 9:
                    if(Running)return "小船已经出发。沿柳堤去桥顶，等船灯进拱。";
                    break;
                case 10:
                    if(Running){
                        if(Lit)return "让小船先驶出桥洞。";
                        if(!InReach)return Until>0?"还早，等桥心的金圈亮起来再接。":"小船已经过了桥心。等它靠岸，再试一次。";
                        Lit=true;Waiting=false;
                        return "接住了！船灯照亮了桥顶。再碰桥灯就能重来。";
                    }
                    if(!Waiting&&!Lit)return "到西北边的柳堤放船，再赶来桥顶接灯。";
                    break;
            }
            timer=Trip;Lit=Waiting=false;Voyages++;
            return "小船出发了。跑到月桥顶，金圈亮起时按互动接灯。";
        }
    }

    public sealed partial class TideGame
    {
        RoseDistrict Rose=>GardenPlay==null?null:Area.rose;
        int RoseStop()
        {
            var m=Rose;
            if(m==null||pos.z> -21||!grounded||raceOn||InBattle||field.cast.Riding||nearFoe!=null)return -1;
            for(int i=0;i<RoseDistrict.At.Length;i++){
                var d=pos-RoseDistrict.At[i];if(d.sqrMagnitude<2.25f&&Abs(d.y)<.61f)return i;
            }
            return -1;
        }
        string RoseVerb(){
            int i=RoseStop();
            return i>=0?Rose.Verb(i):null;
        }
        bool RoseUse(){
            var m=Rose;
            int k=RoseStop();if(k<0)return false;
            yaw=Heading(RoseDistrict.Aim[k]-pos);
            Emote("Offer",k==8?.61f:.83f);
            bool before=m.Lit;
            string note=m.Use(k);
            if(k==8)sound.Latch(1874,1.39f);
            else if(k==10&&!before&&m.Lit){
                sound.Cue("discover");field.beacon.Pulse(RoseDistrict.Aim[10],Honey,.79f);
            }else sound.Cue(k==4?"heal":"gadget");
            Note(note,k<9?2.57f:3.33f);return true;
        }
        void RoseTick(float dt){
            var m=Rose;if(m==null||pos.z> -16&&!m.Running)return;
            bool wait=m.InReach;
            if(m.Tick(dt,Low)&&!raceOn&&!InBattle)
                Note("小船靠岸了。回到桥心，就能请它再来一次。",3.64f);
            if(!wait&&m.InReach&&!InBattle&&pos.z< -21){
                if(notice=="小船出发了。跑到月桥顶，金圈亮起时按互动接灯。"||notice=="还早，等桥心的金圈亮起来再接。")delayNote=0;
                sound.Cue("discover");
            }
        }
        int roseCount=-1;
        string roseCountdown;
        string BridgeHint(RoseDistrict m,int slot)
        {
            if(m.InReach)return slot==10?"金圈亮了  ·  现在接灯":"快到桥心接灯";
            if(m.Until<=0)return "小船正在靠岸";
            int sec=Max(1,CeilToInt(m.Until-1.4f)),key=sec*2+(slot==10?1:0);
            if(roseCount!=key){
                roseCount=key;
                roseCountdown=(slot==10?"等金圈亮起  ·  ":"赶到月桥顶  ·  ")+sec+" 秒后接灯";
            }
            return roseCountdown;
        }
        void RoseTags()
        {
            var m=Rose;if(m==null||pos.z> -16||InBattle||raceOn||field.cast.Riding)return;
            int slot=RoseStop();
            if(m.Running&&!m.Lit){
                var box=Mid(W*.5f,52,319,61);
                ColorRect(box,Dark(.82f),20);
                Center(W*.5f,42,BridgeHint(m,slot),18,m.InReach?Honey:Milk);
                float left=W*.5f-133;
                ColorRect(Box(left,61,266,9),Alpha(Milk,.24f),4.5f);
                ColorRect(Box(left+266*(8.6f/14.4f),61,266*(2.8f/14.4f),9),Honey,4.5f);
                ColorRect(Mid(left+m.Position01*266,65,6,19),Milk,3);
            }
            for(int i=0;i<RoseDistrict.At.Length;i++){
                if((pos-RoseDistrict.At[i]).sqrMagnitude>82)continue;
                Tag(RoseDistrict.Aim[i]+Up*(i==10?1.36f:1.01f),RoseDistrict.Names[i],slot==i?Honey:Milk,15,"flag");
            }
        }
    }
}
