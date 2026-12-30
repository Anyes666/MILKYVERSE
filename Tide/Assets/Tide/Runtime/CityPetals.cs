using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Two optional, repeatable diversions. The installation and its state
    // live on the visited field. There is no quest, currency or save flag.
    internal sealed class CityPetals
    {
        static readonly Vector3 U=Vector3.up;
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 D(float a)=>P(Cos(a),0,Sin(a));
        static readonly Color Jade=C("4fc3ac"),Shell=C("fff0cf"),Honey=C("f5bc55"),
            Gold=C("e5a34e"),Mint=C("98fff0"),Pink=C("f9749d"),Lake=C("4879a6");
        static readonly Color[] Dye={Pink,Mint,Honey};
        static readonly Vector3 Crown=P(50,8.65f,30.95f),Vase=P(10.5f,.716f,60.1f);
        internal static readonly string[] Names={"花树直道","双拱踏石","黄墙花巷","晚灯喷泉","内湾石桥","天井回廊"};
        internal static readonly Vector3[] At={
            P(46.8f,7,18.4f),P(53.20f,7,15.35f),P(53.2f,7,21.8f),
            P(50,7,29),P(11.3f,.55f,53.55f),P(8.9f,0,60.1f)
        };
        internal static readonly Vector3[] NorthWalk={
            P(35.7f,7,5),P(47,7,5),P(46.8f,7,11.5f),At[0],P(46.8f,7,29),At[3],
            P(53.2f,7,29),At[2],At[1],P(53.2f,7,11.5f),P(46.8f,7,11.5f)
        };
        internal static readonly Vector3[] QuayWalk={
            P(19,0,50),P(15,0,50),P(15,0,53.55f),At[4],P(7,0,53.55f),
            P(7,0,57),P(8,0,58.5f),P(8,0,62),P(18,0,62),P(19,0,50)
        };
        internal static readonly Vector3[] Bypass={
            P(15,0,50),P(7,0,50),P(7,0,53.55f)
        };
        internal static readonly Vector3[] Court={
            P(46.8f,7,29),P(46.8f,7,33.2f),P(53.2f,7,33.2f),P(53.2f,7,29)
        };

        readonly Transform[] petals=new Transform[3],jets=new Transform[3];
        readonly Transform flower,floatLight;
        readonly float[] rise=new float[3];
        internal int lights;
        internal int Total=>(lights&1)+((lights>>1)&1)+(lights>>2);
        internal bool Hit(int k)=>(lights&(1<<k))!=0;
        internal float stream,passing;
        internal bool delivered;
        internal int lamp;
        internal bool Active=>passing>0||stream>0;
        static readonly string[] Count={"踏亮花印 · 0/3","踏亮花印 · 1/3","踏亮花印 · 2/3","放开花泉"};
        internal string Verb(int i)
        {
            if(i<3)return Hit(i)?"看亮起的花印":"查看花印";
            if(i==3)return stream>0?"收起水花":Count[Total];
            if(i==4)return passing>0?"看花灯过桥":"放一盏花灯";
            return delivered?"转动水盏":"看天井下的水盏";
        }

        internal CityPetals(TideLayout owner,TideArt ink)
        {
            Transform Part(string name,Vector3 p,System.Action<TideArt> draw)
            {
                var go=new GameObject(name);
                var t=go.transform;t.SetParent(owner.root,false);t.localPosition=p;
                var a=new TideArt(new TideLayout(Shore.City,t),ink);
                draw(a);a.Finish();return t;
            }
            for(int i=0;i<3;i++){
                var origin=At[i]+U*.062f;
                for(int k=0;k<30;k++){
                    if(k%10==9)continue;
                    var start=D(k*PI/15);var end=D((k+.984f)*PI/15);
                    ink.Quad(origin+start*.71f,origin+end*.71f,origin+end*.774f,
                        origin+start*.774f,k%3==0?Gold:Shell);
                }
                ink.Rod(origin-U*.039f,origin-U*.004f,.59f,.592f,Lake,24);
                for(int k=0;k<6;k++){
                    float a=k*PI/3;
                    var dir=D(a);
                    var rim=Vector3.Cross(U,dir);
                    ink.CityLeaf(origin+.11f*dir,origin+.526f*dir,.095f*rim,.014f*U,Dye[i],false);
                }
                int ix=i;
                petals[i]=Part("Jump flower "+i,origin+U*.019f,a=>{
                    a.Rod(Vector3.zero,U*.034f,.188f,.177f,Honey,10);
                    a.CityBloom(U*.053f,U,.304f,Dye[ix],ix,true);
                    for(int j=0;j<5;j++){
                        var v=D(j*PI*.4f)*.627f;
                        a.Ball(v+U*.036f,P(.058f,.034f,.058f),Shell,5);
                        a.Glow(v+U*.061f,.18f,Dye[ix]);
                    }
                });
                jets[i]=Part("Flower jet "+i,Crown,a=>{
                    for(int k=0;k<3;k++){
                        var outwards=D((ix*3+k)*(2*PI/9));
                        var tangent=Vector3.Cross(U,outwards);
                        float peak=.91f+.42f*k;
                        Vector3 Point(float t)=>outwards*(.76f*t+.03f)+U*(4*peak*t*(1-t)-1.24f*t);
                        for(int j=0;j<10;j++){
                            float u=j*.1f;
                            var lo=Point(u);var hi=Point(u+.1f);
                            var arm=tangent*(.024f-.011f*u);
                            a.Sail(lo-arm,lo+arm,hi+arm,hi-arm,k==1?Shell:Mint,.003f,.006f,.008f,.008f);
                            if(j>3&&j%2==0)
                                a.Ball(lo+tangent*.05f,P(.025f,.045f,.026f),Shell,5);
                        }
                        var tip=Point(.44f);
                        a.CityBloom(tip,outwards,.136f,Dye[ix],.74f*k,true);
                        a.Glow(tip,.259f,Dye[ix]);
                    }
                });
                jets[i].gameObject.SetActive(false);
            }
            floatLight=Part("Paper lotus",At[4],a=>{
                a.Rod(Vector3.zero,U*.06f,.17f,.18f,Gold,9);
                a.CityBloom(.042f*U,U,.224f,Pink,.8f,true);
                a.Rod(.047f*U,.21f*U,.087f,.111f,Shell,8);
                a.Glow(.168f*U,.38f,Honey);
            });
            flower=Part("Skylight lotus",Vase,a=>{
                for(int j=0;j<3;j++){
                    // The player approaches the basin from its west. At zero degrees
                    // the gold flower faces them, followed by rose, then mint.
                    var q=D(PI+(j+1)*2*PI/3)*.495f;
                    a.CityBloom(q+U*.027f,U,.186f,Dye[j],.7f*j,true);
                    a.Glow(q+U*.104f,.23f,Dye[j]);
                }
            });
            Reset();
        }
        internal void Reset()
        {
            ClearLights();stream=passing=lamp=0;delivered=false;
            flower.gameObject.SetActive(false);floatLight.gameObject.SetActive(false);
            angle=goal=0;flower.localRotation=Quaternion.identity;
            floatLight.localRotation=Quaternion.identity;
        }
        internal void ClearLights()
        {
            lights=0;stream=0;
            for(int i=0;i<3;i++){
                rise[i]=0;
                petals[i].localPosition=At[i]+U*.084f;
                petals[i].localRotation=Quaternion.identity;
                jets[i].localRotation=Quaternion.identity;
                jets[i].localScale=Vector3.one;
                jets[i].gameObject.SetActive(false);
            }
        }
        internal bool StartSpray()
        {
            if(lights!=7||stream>0)return false;
            stream=6;
            for(int i=0;i<3;i++)jets[i].gameObject.SetActive(true);
            return true;
        }
        internal void FloatLamp()
        {
            passing=4.8f;
            floatLight.gameObject.SetActive(true);
            floatLight.localPosition=P(11.3f,-.436f,51.51f);
        }
        float angle,goal;
        internal void Turn()
        {
            lamp=(lamp+1)%3;goal+=120;
        }
        internal void Tick(float dt,bool reduce)
        {
            if(stream>0){
                stream=Max(0,stream-dt);
                if(stream==0)ClearLights();
                else if(!reduce)for(int i=0;i<3;i++){
                    jets[i].localRotation=Quaternion.Euler(0,18*stream,0);
                    jets[i].localScale=P(1,1+.046f*Sin(stream*4.78f+i),1);
                }
            }
            for(int i=0;i<3;i++)if(Hit(i)&&rise[i]<1){
                float v=rise[i]=reduce?1:Min(1,rise[i]+dt*1.35f);
                float w=Sin(v*PI);
                petals[i].localPosition=At[i]+U*(.084f+.17f*v+.49f*w);
                petals[i].localRotation=Quaternion.Euler(0,180*SmoothStep(0,1,v),0);
            }
            if(passing>0){
                passing=Max(0,passing-dt);
                float t=1-passing/4.8f;
                floatLight.localPosition=P(11.3f+.17f*Sin(6.28f*t),-.441f+(reduce?0:.019f*Sin(17*t)),51.51f+4.05f*t);
                if(!reduce)floatLight.localRotation=Quaternion.Euler(0,97*t,0);
                if(passing==0){
                    delivered=true;floatLight.gameObject.SetActive(false);flower.gameObject.SetActive(true);
                }
            }
            if(angle!=goal){
                angle=reduce?goal:MoveTowards(angle,goal,dt*156);
                flower.localRotation=Quaternion.Euler(0,angle,0);
                if(angle==goal&&angle>=360){goal-=360;angle-=360;}
            }
        }
    }

    public sealed partial class TideGame
    {
        CityPetals GardenPlay=>field!=null&&Zone==2&&!TrialActive&&Inside?Area.petals:null;
        int PetalStop()
        {
            if(GardenPlay==null||!grounded||raceOn||InBattle||field.cast.Riding||nearFoe!=null)return -1;
            for(int i=0;i<CityPetals.At.Length;i++){
                var d=CityPetals.At[i]-pos;
                float r=i<3?1.52f:i==4?1.48f:1.23f;
                if(d.sqrMagnitude<r*r&&Abs(d.y)<.81f)return i;
            }
            return -1;
        }
        string PetalVerb()
        {
            int i=PetalStop();return i<0?null:GardenPlay.Verb(i);
        }
        void PetalTags()
        {
            var c=GardenPlay;
            if(c==null||raceOn||InBattle||field.cast.Riding||pos.x<1)return;
            for(int k=0;k<CityPetals.At.Length;k++){
                var p=CityPetals.At[k];
                var d=pos-p;
                if(Abs(d.y)>3.75f||d.sqrMagnitude>(k==3?169:55))continue;
                string name=CityPetals.Names[k];
                if(k<3)name=c.Hit(k)?"已点亮":d.sqrMagnitude<9?"在花印上跳起":name;
                if(k==3){p+=Vector3.forward*1.92f+Up*1.2f;if(c.lights==7)name="花泉 · "+(c.stream>0?"盛放":"就绪");}
                if(k==5){p+=Vector3.right*1.6f;if(c.delivered)name="花灯已到";}
                Tag(p+Up*1.37f,name,k<3&&c.Hit(k)?Aqua:Honey,15,"flag");
            }
        }
        void PetalStep(float dt)
        {
            var c=GardenPlay;
            if(c==null)return;
            if(c.lights!=0||c.passing>0||c.delivered){
                bool delivery=c.passing>0;
                c.Tick(dt,Low);
                if(delivery&&c.passing==0&&!InBattle&&!raceOn&&Range(pos,CityPetals.At[4])<13)
                    Note("花灯穿过桥洞了。顺着水岸去天井，看看石盆里多了什么。",4.2f);
            }
            if(raceOn||InBattle||act>=0||grounded||pos.x<45||pos.x>55||pos.y<7.63f||pos.y>=9.25f||
               field.cast.Riding||c.lights==7)return;
            for(int i=0;i<3;i++)if(!c.Hit(i)&&Range(pos,CityPetals.At[i])<1.07f){
                c.lights|=1<<i;
                field.beacon.Pulse(CityPetals.At[i]+Up*.55f,Hero.Tint,.84f);
                sound.Cue("discover");
                Note(c.lights==7?"三枚花印都亮了。去尖顶前的喷泉，放开水花。":
                     c.Total==1?"第一枚花印亮了。沿两条街找找另外两枚。":
                     !c.Hit(0)?"还差一枚，去西侧的花树下看看。":
                     !c.Hit(1)?"还差一枚，就在两道石拱之间。":
                     "还差一枚，在黄墙边的花摊前。",3.5f);
                break;
            }
        }
        bool PetalUse()
        {
            int i=PetalStop();
            if(i<0)return false;
            var c=GardenPlay;
            if(i<3){
                Emote("Offer",.64f);
                sound.Cue("gadget");
                Note(!c.Hit(i)?"走到地上的花印中心，跳起来就能点亮它。":
                    c.lights==7?"沿街往北，去尖顶前的喷泉。":"亮起的花印会升高。两条街上还藏着别的花印。",3.25f);
                return true;
            }
            Emote("Offer",.96f);
            if(i==3){
                yaw=0;
                if(c.stream>0){c.ClearLights();Note("水花收起了。街上的三枚花印可以重新点亮。");}
                else if(c.StartSpray()){
                    sound.Cue("heal");field.beacon.Pulse(PetalSpring,Honey,1.3f);
                    Note("喷泉开花了！水花落下后，换个方向再来一次。",3.2f);return true;
                }else Note("喷泉还缺花印。在花树下、双拱间和黄墙前的花印上跳起来。",4.8f);
            }else if(i==4){
                yaw=0;
                if(c.passing<=0)c.FloatLamp();
                Note("花灯正从脚下过去，朝天井那边的水面看。",3.8f);
            }else{
                yaw=90;
                if(c.delivered){
                    c.Turn();field.beacon.Pulse(CityPetals.At[5]+Vector3.right*1.6f+Up*.97f,Aqua,.42f);
                    Note(c.lamp==1?"水盏转了一格，粉花移到窗下。":c.lamp==2?"青绿的花转到了近处。":"金色的花回到了原位。");
                }else Note("水面上映着天井的光。可以去南边的小石桥放一盏花灯。",3.65f);
            }
            sound.Cue("gadget");
            return true;
        }
        static readonly Vector3 PetalSpring=new Vector3(50,8.7f,30.95f);
    }
}
