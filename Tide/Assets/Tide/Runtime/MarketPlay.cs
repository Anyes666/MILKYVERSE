using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class HillMarket
    {
        internal static readonly Vector3 Mouth=Bake+P(2.93f,1.34f,3.80f),
            Album=Study+P(1.655f,.717f,.209f);
        internal static readonly string[] Names={"南坡烤房","榻席书舍","杜鹃浅池","花穗小径","盘根古道","风铃窗榻","花茶小灶","天窗纸燕"};
        internal static readonly Vector3[] At={
            Bake+P(1.34f,0,3.8f),Study+P(1.65f,0,1.51f),G(12.42f,-81.82f),
            G(-6.5f,-78.46f),G(-7,-96.05f),G(-34.42f,-81.7f),G(-34.78f,-101.4f),G(-18.50f,-102.65f)};
        internal static readonly string[] Print={"杜鹃","花穗","树根"};
        internal static readonly string[] Directions={
            "杜鹃压在第一页。出书舍正门往右，浅水边开着同样的红花。",
            "第二页夹着长花穗。过浅池，沿门楼前的石路向西下坡。",
            "最后一页描的是盘根。从书舍西侧门出去，沿石路往下走。"};
        internal const float JustRight=2.26f,TooHot=3.78f,Stop=5.16f;
        internal int result,leaf=-1;
        internal float heat,rest,turn;
        internal bool baking;
        internal bool Hot=>baking&&heat>=JustRight&&heat<TooHot;
        internal bool Charred=>baking&&heat>=TooHot;
        internal string Prompt=>!baking?(rest>0?"正在出炉":result==0?"送面包入炉":"再烤一炉"):
            Charred?"焦了 · 出炉":Hot?"金黄了 · 出炉":"烘烤中 · 出炉";
        Transform tray,pointer,page;
        GameObject[] buns;
        int showing;
        GameObject Part(string id,Vector3 p,System.Action<TideArt> draw,Transform parent=null)
        {
            var go=new GameObject(id);
            go.transform.SetParent(parent?parent:area.root,false);
            go.transform.localPosition=p;
            var kit=new TideArt(new TideLayout(Shore.Pier,go.transform),art);
            draw(kit);kit.Finish();
            return go;
        }
        void Oven()
        {
            var hearth=Bake+P(0,0,3.80f);
            tray=Part("Peel",hearth+P(2.76f,1.08f,0),a=>{
                a.Joinery(Vector3.zero,P(.571f,.056f,1.13f),.022f,Carbon,Quaternion.identity);
                a.Rod(P(-.306f,0,-.44f),P(-.306f,0,.44f),.037f,.038f,Log,8);
                for(int s=-1;s<=1;s+=2){
                    a.Beam(P(-.30f,0,.28f*s),P(-.22f,0,.37f*s),.041f,.043f,Brass);
                    a.Beam(P(-.28f,.031f,.541f*s),P(.28f,.031f,.541f*s),.036f,.032f,Brass);
                    a.Beam(P(-.26f,.031f,.54f*s),P(-.26f,.031f,0),.028f,.022f,Brass);
                }
            }).transform;
            var crust=new[]{C("f8dfa5"),C("df8d31"),C("673930")};
            var cut=new[]{C("ddbe91"),C("fff1a5"),C("c67c41")};
            buns=new GameObject[3];
            for(int k=0;k<3;k++){
                buns[k]=Part("Milk loaf "+k,Vector3.zero,a=>{
                    for(int j=-1;j<=1;j++){
                        var p=P(0,.063f,.337f*j);
                        float s=k==0?.81f:1;
                        a.Ball(p,P(.203f,.096f*s,.145f),crust[k],10);
                        a.Rod(p-Y(.028f),p-Y(.011f),.122f,.142f,Dust(Log,crust[k],.74f),9);
                        for(int i=-1;i<=1;i++){
                            var c=p+P(-.014f,.081f*s-.012f*Abs(i),i*.062f);
                            a.Rod(c+P(-.106f,-.022f,.023f),c,.013f,.021f,cut[k],6);
                            a.Rod(c,c+P(.105f,-.011f,-.023f),.021f,.008f,cut[k],6);
                        }
                    }
                },tray);
                buns[k].SetActive(k==0);
            }
            // Segmented thermometer mounted on the left brick jamb. The
            // centre band has brass marks as well as its darker colour.
            var hub=hearth+P(2.94f,1.80f,.993f);
            art.Rod(hub,hub-X*.066f,.266f,.266f,Brass,16);
            art.Rod(hub-X*.066f,hub-X*.082f,.23f,.23f,Ivory,16);
            Vector3 Point(float t,float r){
                float v=(t/Stop-.5f)*PI*1.23f;
                return hub+P(-.089f,r*Cos(v),r*Sin(v));
            }
            for(int j=0;j<20;j++){
                float t=(j+.5f)*Stop/20;
                bool target=t>=JustRight&&t<TooHot;
                art.Beam(Point(t,target?.12f:.16f),Point(t,.212f),.014f,.026f,
                    target?Tea:t>=TooHot?Rust:Log);
            }
            pointer=Part("Oven hand",hub-X*.101f,a=>{
                a.Rod(-Y(.041f),Y(.18f),.021f,.008f,Rust,6);
                a.Rod(Vector3.zero,-X*.025f,.042f,.036f,Log,7);
            }).transform;
        }

        void Book()
        {
            page=Part("Pressed leaves",Album,a=>{
                var paper=C("f5deaf");
                Vector3 Pulp(float f,float z)=>P(.452f*f,.007f+.042f*Sin(PI*f),z);
                for(int j=0;j<9;j++){
                    float l=j/9f,r=(j+1f)/9;
                    a.Quad(Pulp(l,-.326f),Pulp(l,.326f),Pulp(r,.326f),Pulp(r,-.326f),paper);
                    a.Quad(Pulp(l,.326f),Pulp(l,-.326f),Pulp(r,-.326f),Pulp(r,.326f),C("f6e6c6"));
                    if(j<2||j>6)continue;
                    var mid=Pulp(l,l*.71f-.35f);
                    var end=Pulp(r,r*.71f-.35f);
                    a.Rod(mid,end,.006f,.005f,Tea,5);
                    var tip=mid+P(.078f,0,-.068f);
                    a.Tri(mid,tip,end,j%2==0?Moss:Lime);
                    a.Tri(mid,end,tip,Moss);
                }
            }).transform;
            page.gameObject.SetActive(false);
        }

        internal void Reset()
        {
            heat=turn=rest=result=0;leaf=-1;baking=false;
            if(page)page.gameObject.SetActive(false);
            ResetProps();
            Display();
        }
        internal void StartBread()
        {
            baking=true;heat=rest=0;result=0;Display();
        }
        internal int TakeBread()
        {
            result=Charred?3:Hot?2:1;
            rest=.78f;baking=false;Display();
            return result;
        }
        void Display()
        {
            int k=heat<JustRight?0:heat<TooHot?1:2;
            if(showing!=k){buns[showing].SetActive(false);buns[k].SetActive(true);showing=k;}
            float reach=baking?Clamp01(heat/.57f):Clamp01((rest-.23f)/.55f)*Clamp01(heat/.57f);
            tray.localPosition=Bake+P(2.77f+.315f*SmoothStep(0,1,reach),1.081f,3.80f);
            pointer.localRotation=Quaternion.Euler(1.23f*180*(Clamp01(heat/Stop)-.5f),0,0);
        }
        internal void Read()
        {
            leaf=(leaf+1)%3;
            turn=.87f;page.gameObject.SetActive(true);page.localRotation=Quaternion.identity;
        }
        internal bool Tick(float dt,bool reduced)
        {
            bool cue=false;
            if(turn>0){
                turn=Max(0,turn-dt);
                page.localRotation=Quaternion.Euler(0,0,180*SmoothStep(0,1,1-turn/.87f));
                if(turn<=0||reduced)page.gameObject.SetActive(false);
            }
            if(baking){
                float prev=heat;
                heat+=dt;cue=prev<JustRight&&heat>=JustRight;
                if(heat>=Stop)TakeBread();
                Display();
            }else if(rest>0){rest=Max(0,rest-dt);Display();}
            return cue;
        }
    }

    public sealed partial class TideGame
    {
        HillMarket Market=>field!=null&&Zone==0?Area.market:null;
        int MarketStop()
        {
            if(Market==null||pos.z> -74||!grounded||InBattle||field.cast.Riding||AtOriginal)return -1;
            for(int i=0;i<HillMarket.At.Length;i++){
                var target=HillMarket.At[i];
                if(i==0)target.x+=.73f;
                if(i==1)target.z-=1.30f;
                // Select from the player side of the counter. A narrow
                // radius stops a press in the yard from reaching through a wall.
                if(i==5)target.z+=.46f;
                if(i==6)target.x-=.15f;
                if(i==7)target.z-=.37f;
                var d=target-pos;
                float reach=i==1?2.14f:i==0?1.78f:i==5?1.91f:i==6?1.48f:i==7?1.51f:2.06f;
                if(d.sqrMagnitude<=reach*reach&&Abs(d.y)<.78f)return i;
            }
            return -1;
        }
        string MarketVerb()
        {
            int i=MarketStop();
            if(i<0)return null;
            if(i==0)return Market.Prompt;
            if(i==1)return Market.leaf<0?"翻开植物册":"翻到下一页";
            if(i>=5)return CottageVerb(i);
            return "细看"+HillMarket.Print[i-2];
        }
        bool MarketUse()
        {
            int i=MarketStop();
            if(i<0)return false;
            if(i>=5)return CottageUse(i);
            var m=Market;
            if(i==0){
                if(m.rest>0)return true;
                yaw=Heading(HillMarket.Mouth-pos);linger=.48f;
                Emote("Offer",.74f);
                if(!m.baking){
                    m.StartBread();sound.Cue("gadget");
                    Note("等面包变金黄，再按一次出炉。",2.1f);
                }else{
                    int result=m.TakeBread();
                    sound.Cue(result==2?"heal":"gadget");
                    if(result==2){
                        runFuel=100;waitRelease=false;
                        field.beacon.Pulse(HillMarket.Mouth,Honey,.51f);
                    }
                    Note(result==1?"切开还有点黏。下一炉再多等一会儿。":
                        result==2?"表皮刚好酥脆。吃块热面包，气力回满了。":
                        "烤过头了。下一炉听到响声就取出来。",3.1f);
                }
            }else if(i==1){
                if(m.turn>0)return true;
                yaw=Heading(HillMarket.Album-pos);linger=.46f;
                Emote("Offer",.77f);m.Read();sound.Cue("gadget");
                Note(HillMarket.Directions[m.leaf],5.6f);
            }else{
                bool match=m.leaf==i-2;
                Emote("Offer",.96f);
                field.beacon.Pulse(HillMarket.At[i]+Up*.38f,match?Honey:Aqua,.52f);
                sound.Cue(match?"discover":"gadget");
                Note(match?"和书里这页的"+HillMarket.Print[i-2]+"一模一样。":
                    i==2?"杜鹃长在浅池的岸边。书舍里的植物册上也画着它。":
                    i==3?"长花穗沿着坡道，一路开到山上的木门。":
                    "树根在石路两侧露出土面，绕过它就能看到书舍的侧门。",4.3f);
            }
            return true;
        }
        void MarketTick(float dt)
        {
            var m=Market;
            if(m==null)return;
            if(m.Animating&&m.PropTick(dt,Low)&&MarketStop()==6)sound.Cue("gadget");
            if(!m.baking&&m.turn<=0&&m.rest<=0)return;
            bool cooking=m.baking;
            if(m.Tick(dt,Low)&&MarketStop()==0)sound.Cue("discover");
            if(cooking&&!m.baking&&MarketStop()==0)Note("面包焦了，已经移出炉膛。听到提示再试一次。",3.1f);
        }
        void MarketTags()
        {
            if(Market==null||pos.z> -61)return;
            int selected=MarketStop();
            for(int i=0;i<HillMarket.At.Length;i++){
                Vector3 p=HillMarket.At[i];
                if((pos-p).sqrMagnitude>9.7f*9.7f||Abs(pos.y-p.y)>3.65f)continue;
                if(i==0)p=HillMarket.Mouth+Up*1.12f;
                else if(i==1)p=HillMarket.Album+Up*.97f;
                else if(i>=5){
                    if(selected!=i&&(pos-p).sqrMagnitude>3.27f*3.27f)continue;
                    p=CottageFocus(i)+Up*(i==5?.91f:.67f);
                }else p+=Up*1.14f;
                string name=i==0&&Market.baking&&selected==0?
                    Market.Charred?"快出炉":Market.Hot?"现在出炉":"等面包变金黄":HillMarket.Names[i];
                Tag(p,name,selected==i?Honey:Milk,16,"flag");
            }
        }
    }
}
