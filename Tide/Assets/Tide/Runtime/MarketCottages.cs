using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class HillMarket
    {
        // Exterior approach and courtyard are in port space.
        internal static Vector3 Alcove=>G(-34.6f,-86);
        internal static Vector3 Pantry=>G(-32.7f,-101.4f);
        internal static Vector3 Studio=>G(-18.85f,-101.7f);
        internal static Vector3 Sill=>Alcove+P(-.76f,2.31f,6.33f);
        internal static Vector3 Spout=>Pantry+P(-3.156f,1.612f,.328f);
        internal static Vector3 Desk=>Studio+P(-.53f,1.33f,-1.71f);
        internal static readonly Vector3[] CourtWay={G(-34.6f,-81.7f),G(-34.6f,-96.42f),G(-32.7f,-96.42f),
            G(-32.7f,-99.52f),G(-30.62f,-99.52f),G(-30.62f,-101.4f),G(-26,-101.4f),
            G(-26,-101.7f),G(-18.85f,-101.7f),G(-18.85f,-96.48f),G(-34.6f,-96.42f)};
        internal static readonly Vector3[] StoveWay={G(-32.7f,-99.52f),G(-34.78f,-99.52f),G(-34.78f,-102.62f),G(-30.62f,-102.62f),G(-30.62f,-101.4f)};

        internal const float ChimeSpan=4.15f, Brewing=2.4f, TeaSpan=12f, FlightSpan=6.76f;
        internal float ringing,steeping,flying;
        internal bool Poured=>steeping>0&&steeping<=TeaSpan-Brewing;
        internal bool Animating=>ringing>0||steeping>0||flying>0;
        internal Vector3 Paper=>swallow.localPosition;
        readonly Transform[] chimes=new Transform[3];
        Transform swallow;
        GameObject vapour;
        Material steam;

        void Chime(int i)
        {
            float x=-1.14f+i*.369f;
            float l=.762f+i*.134f;
            var p=Alcove+P(x,3.906f,6.33f);
            var baseColour=i==0?Glaze:i==1?Rust:Tea;
            art.Beam(p+Y(.018f),p+Z*.46f+Y(.018f),.052f,.063f,Log);
            chimes[i]=Part("Porcelain "+i,p,a=>{
                var q=-Y(l);
                a.Rod(Vector3.zero,q,.008f,.009f,Log,5);
                a.Rod(q-Y(.065f),q,.057f,.023f,Brass,7);
                a.Rod(q-Y(.163f),q-Y(.062f),.126f,.064f,baseColour,12);
                a.Rod(q-Y(.18f),q-Y(.16f),.138f,.126f,Ivory,12);
                a.Rod(q-Y(.201f),q-Y(.18f),.14f,.138f,baseColour,12);
                a.Rod(q-Y(.21f),q-Y(.202f),.142f,.14f,Brass,12);
                a.Ball(q-Y(.246f),P(.044f,.064f,.044f),Brass,7);
                a.Rod(q-Y(.26f),q-Y(.402f),.007f,.006f,Rust,5);
                for(int j=0;j<6;j++){
                    Vector3 Strip(float f,float side)=>q+P(.061f*side+.015f*Sin(f*4),-.391f-.42f*f,
                        -.112f*f-.031f*Sin(f*5)+side*.017f*Cos(f*4+i));
                    float u=j/6f,v=(j+1f)/6;
                    var ink=j==0||j==3?baseColour:j==5?Brass:Ivory;
                    a.Sail(Strip(u,1),Strip(v,1),Strip(v,-1),Strip(u,-1),ink,u*.014f,v*.014f,v*.014f,u*.014f);
                }
            }).transform;
        }

        void Steam()=>Vapour(area,art,Spout,"Copper kettle",out vapour,out steam);
        internal static void Vapour(TideLayout area,TideArt art,Vector3 origin,string label,out GameObject vapour,out Material steam)
        {
            // One renderer, generated once alongside the room. The vertex
            // shader advances the plume in game time, including pause and calm.
            var shader=Resources.Load<Shader>("ArtKit/TideVapour");
            if(!shader)throw new System.InvalidOperationException("Missing ArtKit/TideVapour");
            vapour=new GameObject(label);
            vapour.transform.SetParent(area.root,false);
            vapour.transform.localPosition=origin;
            const int count=19;
            var vs=new Vector3[count*4];var uv=new Vector2[count*4];var ids=new int[count*6];
            for(int j=0;j<count;j++){
                int b=j*4;
                for(int n=0;n<4;n++)vs[b+n]=P(j/(float)count,j%2,0);
                uv[b]=new Vector2(-1,-1);uv[b+1]=new Vector2(1,-1);
                uv[b+2]=new Vector2(1,1);uv[b+3]=new Vector2(-1,1);
                int d=j*6;
                ids[d]=ids[d+3]=b;ids[d+1]=b+1;ids[d+2]=ids[d+4]=b+2;ids[d+5]=b+3;
            }
            var mesh=new Mesh{name="Tea vapour",vertices=vs,uv=uv,triangles=ids};
            art.Own(mesh);
            mesh.bounds=new Bounds(Y(.45f),P(1.28f,1.62f,1.28f));mesh.UploadMeshData(true);
            steam=new Material(shader);art.Own(steam);
            vapour.AddComponent<MeshFilter>().sharedMesh=mesh;
            var renderer=vapour.AddComponent<MeshRenderer>();
            renderer.sharedMaterial=steam;
            renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows=false;
            renderer.lightProbeUsage=UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage=UnityEngine.Rendering.ReflectionProbeUsage.Off;
            vapour.SetActive(false);
        }

        void Swallow()
        {
            // Two blue folds and a forked tail, standing on the desk to the
            // left of the hinged atlas. Out through the roof, back by the arch.
            var start=Studio+Launch(0);
            art.Rod(start-Y(.519f),start-Y(.49f),.109f,.092f,Tea,9);
            art.Rod(start-Y(.491f),start-Y(.05f),.018f,.012f,Brass,6);
            swallow=Part("Paper swallow",start,a=>{
                var cream=C("fff2c8");var blue=C("217da2");
                void Fold(Vector3 v1,Vector3 v2,Vector3 v3,Color front,Color back){
                    a.Tri(v1,v2,v3,front);a.Tri(v1,v3,v2,back);
                }
                var nose=P(0,.062f,.312f);var neck=P(0,.078f,.131f);
                var tail=P(0,-.017f,-.132f);var keel=P(0,-.062f,.018f);
                for(int s=-1;s<=1;s+=2){
                    var shoulder=P(.081f*s,.028f,.053f);
                    var corner=P(.106f*s,.006f,-.12f);
                    var elbow=P(.19f*s,.114f,-.01f);
                    var wing=P(.36f*s,.14f,-.184f);
                    var fork=P(.169f*s,.07f,-.272f);
                    Fold(shoulder,neck,nose,Rust,Brass);
                    Fold(shoulder,tail,neck,cream,cream);
                    Fold(shoulder,corner,tail,blue,Glaze);
                    Fold(shoulder,keel,tail,Glaze,blue);
                    Fold(shoulder,nose,keel,Tea,Glaze);
                    Fold(corner,tail,fork,blue,Glaze);
                    Fold(shoulder,elbow,corner,Ivory,cream);
                    Fold(elbow,wing,corner,Glaze,blue);
                    Fold(wing,neck,elbow,cream,cream);
                    Fold(shoulder,neck,elbow,cream,Ivory);
                }
            }).transform;
        }
        // Cardinal spline. Knots on both sides of the roof cut keep the body
        // centred as it clears the battens. The return travels below the arch.
        static readonly Vector3[] Flight={
            P(-.86f,1.43f,-1.91f), P(-.75f,1.87f,-1.57f),P(-.48f,2.72f,-1.60f),
            P(-.52f,4.04f,-1.63f), P(-.53f,5.57f,-1.66f),P(-.43f,7.24f,-1.52f),
            P(.31f,8.47f,-.24f),P(1.64f,8.46f,1.76f),P(2.57f,7.38f,3.94f),
            P(2.61f,6.17f,5.82f),P(1.68f,4.91f,6.95f),P(.46f,3.55f,6.35f),
            P(-.05f,2.84f,4.74f),P(-.14f,2.58f,2.80f),P(-.24f,2.39f,1.04f),
            P(-.68f,2.08f,-.13f),P(-1.21f,1.79f,-1.04f),P(-1.14f,1.54f,-1.73f),
            P(-.86f,1.43f,-1.91f)};
        static Vector3 Launch(float t)
        {
            int n=Flight.Length-1;
            float sample=Clamp01(t)*n;
            int k=Min(n-1,FloorToInt(sample));float f=sample-k;
            var a=Flight[Max(0,k-1)];var b=Flight[k];
            var c=Flight[k+1];var d=Flight[Min(n,k+2)];
            var ab=(c-a)*.5f;var cd=(d-b)*.5f;
            return b+f*(ab+f*(3*(c-b)-2*ab-cd+f*(2*(b-c)+ab+cd)));
        }

        void Props()
        {
            for(int i=0;i<chimes.Length;i++)Chime(i);
            Steam();Swallow();
        }
        void ResetProps()
        {
            ringing=steeping=flying=0;
            foreach(var chime in chimes)chime.localRotation=Quaternion.identity;
            vapour.SetActive(false);
            swallow.localPosition=Studio+Launch(0);
            swallow.localRotation=Quaternion.identity;
        }
        internal void Ring()=>ringing=ChimeSpan;
        internal void Brew(){steeping=TeaSpan;vapour.SetActive(true);}
        internal void Drink(){steeping=0;vapour.SetActive(false);}
        internal void Fly()=>flying=FlightSpan;
        internal bool PropTick(float dt,bool reduced)
        {
            if(ringing>0){
                ringing=Max(0,ringing-dt);
                float t=ChimeSpan-ringing;
                float amp=(reduced?2:13)*Exp(-.56f*t)*Clamp01(ringing/.5f);
                for(int i=0;i<chimes.Length;i++){
                    float phase=Max(0,t-i*.086f)*(6.94f-i*.39f);
                    chimes[i].localRotation=Quaternion.Euler(amp*.29f*Sin(phase*.7f),amp*Sin(phase*.52f),amp*Sin(phase));
                }
            }
            if(flying>0){
                flying=Max(0,flying-dt);
                float t=Clamp01(1-flying/FlightSpan);
                swallow.localPosition=Studio+Launch(t);
                var tangent=Launch(t+.003f)-Launch(t-.003f);
                float tilt=Min(1,Min(t,1-t)*18);
                var track=Quaternion.LookRotation(tangent,U);
                var bank=Quaternion.Euler(0,0,reduced?0:23*Sin(11.16f*t+.32f)*tilt);
                swallow.localRotation=Quaternion.Slerp(Quaternion.identity,track,tilt)*bank;
            }
            if(steeping<=0)return false;
            bool boiled=Poured;
            steeping=Max(0,steeping-dt);
            float elapsed=TeaSpan-steeping;
            steam.SetFloat("_Clock",elapsed);
            steam.SetFloat("_Calm",reduced?1:0);
            steam.SetFloat("_Fade",Min(Clamp01(elapsed/Brewing),Clamp01(steeping/.71f)));
            if(steeping==0)vapour.SetActive(false);
            return !boiled&&Poured;
        }
    }

    public sealed partial class TideGame
    {
        static Vector3 CottageFocus(int i)=>i==5?HillMarket.Sill:i==6?HillMarket.Spout:HillMarket.Desk;
        string CottageVerb(int i)
        {
            var m=Market;
            if(i==5)return m.ringing>HillMarket.ChimeSpan-.8f?"风铃在响":"轻拨风铃";
            if(i==6)return m.steeping==0?"煮一壶花茶":m.Poured?"倒一杯热茶":"等水烧开";
            return m.flying>0?"纸燕在飞":"放飞纸燕";
        }
        bool CottageUse(int i)
        {
            var m=Market;
            if(i==5&&m.ringing>HillMarket.ChimeSpan-.8f||
                i==6&&m.steeping>0&&!m.Poured||i==7&&m.flying>0)return true;
            yaw=Heading(CottageFocus(i)-pos);linger=.57f;
            Emote("Offer",.91f);
            if(i==5){
                m.Ring();sound.Cue("discover");
                Note("窗台的三只小铃，一个接一个地晃了起来。",2.9f);
            }else if(i==6){
                if(m.steeping<=0){
                    m.Brew();sound.Cue("gadget");
                    Note("水快开了。等壶嘴冒出热气，再来倒茶。",2.3f);
                }else{
                    m.Drink();sound.Cue("heal");runFuel=100;waitRelease=false;
                    field.beacon.Pulse(HillMarket.Spout,Honey,.33f);
                    Note("一口热茶，气力回满了。",2.3f);
                }
            }else{
                m.Fly();sound.Cue("wind");
                Note("纸燕钻出了天窗。回头看看，它会从门口飞回来。",4.2f);
            }
            return true;
        }
    }
}
