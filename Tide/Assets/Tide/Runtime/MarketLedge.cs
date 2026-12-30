using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class HillMarket
    {
        static float Wave(float a)=>.5f+.5f*Sin(a);
        static Color Dust(Color a,Color b,float v)=>Color.Lerp(a,b,Clamp01(v));
        // Build the lip, talus and broken folds as a continuous cliff below
        // the walk surface. Matching endpoints keep the corners watertight.
        void Headland()
        {
            var low=C("31575c");var dark=C("495d5b");var reef=C("798677");
            void Fold(float x0,float z0,float x1,float z1,int sections)
            {
                var p=G(x0,z0);var q=G(x1,z1);
                var outwards=Vector3.Cross((q-p).normalized,U).normalized;
                var first=new Vector3[6];var next=new Vector3[6];
                for(int j=0;j<=sections;j++){
                    float key=j*17.51f+x0*2.4f+z0*1.1f;
                    float u=(j==0||j==sections)?0f:1f;
                    float t=(j+u*.21f*Sin(key+.462f))/sections;
                    var edge=Vector3.Lerp(p,q,t);
                    var side=outwards*u;
                    var pA=edge-Y(.014f);
                    var pB=edge-Y(.32f+u*.17f*Wave(key))+side*(.13f+.15f*Wave(key));
                    var pC=edge-Y(1.28f+u*Wave(key*2.5f)*.88f)+side*(.39f+.92f*Wave(key+1.38f));
                    var pD=edge-Y(2.96f+u*Wave(key*1.33f)*2.6f)+side*(.68f+1.93f*Wave(key-1.24f));
                    var pE=Vector3.Lerp(edge,P(edge.x,-12.76f,edge.z),.60f)+side*(.83f+3.9f*Wave(key));
                    var pF=P(edge.x,-13,edge.z)+side*(3.21f+4.05f*Wave(key-2.42f));
                    next[0]=pF;next[1]=pE;next[2]=pD;next[3]=pC;next[4]=pB;next[5]=pA;
                    if(j!=0){
                        Color a=Dust(low,dark,.23f+Wave(key)*.62f);
                        Color b=Dust(dark,reef,.31f+.63f*Wave(key+.486f));
                        Color c=Dust(reef,Rock,.06f+.85f*Wave(key*1.41f));
                        var moss=Dust(C("526249"),Moss,Wave(key+.211f));
                        art.WashQuad(first[0],next[0],next[1],first[1],low,low,a,dark);
                        art.WashQuad(first[1],next[1],next[2],first[2],dark,a,b,b);
                        art.WashQuad(first[2],next[2],next[3],first[3],b,b,c,c);
                        art.WashQuad(first[3],next[3],next[4],first[4],c,b,moss,moss);
                        art.WashQuad(first[4],next[4],next[5],first[5],moss,moss,Grout,Rock);
                    }
                    if(u>0&&j%3==1){
                        float width=2.5f+Wave(key)*3.7f;
                        art.Rock(pD+side*1.19f-Y(4.1f),P(width,4.45f,3.7f),boulder(key),j+93);
                        art.Rock(pC+side*.9f-Y(.66f),P(2.18f,1.13f,1.92f),mossy(key),j+52);
                        if(j%2==1){
                            var hanging=pC+side*1.67f+Y(.10f);
                            for(int n=0;n<4;n++){
                                var start=hanging+Vector3.Cross(U,side)*(.16f*n-.34f)-side*.75f+Y(.22f);
                                var end=hanging+Vector3.Cross(U,side)*(.16f*n-.34f)+side*.12f-Y(1.25f+Wave(key+n)*2.4f);
                                art.Rod(start,end,.053f,.021f,Moss,4);
                                for(int h=0;h<5;h++){
                                    var v=Vector3.Lerp(start,end,(h+.35f)/5);
                                    var off=Vector3.Cross(U,side)*(.29f*(h%2==0?-1:1));
                                    art.Sail(v+Y(.16f),v+side*.22f+off,v-Y(.24f)+off*.46f,v-Y(.07f),
                                        Dust(Moss,Lime,.11f*h),0,.035f,.037f,.01f);
                                }
                            }
                        }
                    }
                    var swap=first;first=next;next=swap;
                }
            }
            Color boulder(float seed)=>Dust(dark,reef,Wave(seed*6.2f));
            Color mossy(float seed)=>Dust(Moss,reef,.58f*Wave(seed+.27f));
            Fold(Left,South,Left,North,14);Fold(Left,North,-15,North,11);
            Fold(-15,North,0,North,9);Fold(0,North,Right,North,9);
            Fold(Right,North,Right,South,14);Fold(Right,South,0,South,9);
            Fold(0,South,-15,South,9);Fold(-15,South,Left,South,11);
        }

        // #062, a sunlit turning court. Cut corners and swerving joints
        // are drawn on one continuous walk surface, away from the interior.
        void Flagstone(Vector3 p,float rx,float rz,float k,Color face)
        {
            var a=p+P(-rx,0,-rz*(.62f+.23f*Wave(k)));
            var b=p+P(-rx,0,rz*(.42f+.46f*Wave(k-.7f)));
            var c=p+P(-rx*(.55f+.34f*Wave(k+1.2f)),0,rz);
            var d=p+P(rx*(.42f+.42f*Wave(k+2.4f)),0,rz);
            var e=p+P(rx,0,rz*(.54f+.3f*Wave(k)));
            var f=p+P(rx,0,-rz*(.39f+.47f*Wave(k+.8f)));
            var g=p+P(rx*(.49f+.35f*Wave(k-1.4f)),0,-rz);
            var h=p+P(-rx*(.5f+.37f*Wave(k-.5f)),0,-rz);
            var sun=Dust(face,Ivory,.16f+.12f*Wave(k*2));
            var shade=Dust(face,Grout,.26f);
            art.WashQuad(a,b,c,h,shade,face,sun,face);
            art.WashQuad(h,c,d,g,face,sun,sun,face);
            art.WashQuad(g,d,e,f,face,sun,face,face);
            if(Wave(k+.56f)>.64f){
                art.Tri(a+Y(.002f),b+Y(.002f),b+X*.032f+Y(.002f),sun);
                art.Tri(g+Y(.002f),h+Y(.002f),h+Z*.032f+Y(.002f),shade);
            }
        }

        void Cobbles()
        {
            var tan=C("cead84");var pink=C("bd9174");var ocher=C("dfc093");
            int n=41;float z=South;
            for(int j=0;j<n;j++){
                float next=j==n-1?North:South+(j+1)*33f/n+.098f*Sin(j*3.14f+.27f*j);
                float x=Left;
                for(int k=0;k<40&&x< -15.01f;k++){
                    float key=j*25.11f+k*13.42f;
                    float dx=(k==0?.66f:.87f)+.51f*Wave(key+.94f);
                    if(x+dx> -15.56f)dx=-15-x;
                    var mid=G(x+dx*.5f,(z+next)*.5f);
                    bool outside=Abs(mid.x-Bake.x)>=4.4f||Abs(mid.z-Bake.z)>=7.47f;
                    // Hide only fully covered flagstones. A threshold or an
                    // interior veneer is always above their topmost facet.
                    if(outside&&!(Abs(mid.x-Alcove.x)<1.49f&&Abs(mid.z-Alcove.z)<6.48f||
                         Abs(mid.x-Pantry.x)<3.39f&&Abs(mid.z-Pantry.z)<2.74f||
                         Abs(mid.x-Studio.x)<2.89f&&Abs(mid.z-Studio.z)<2.41f)){
                        float t=.17f+.29f*Wave(key*1.9f)+.16f*Sin((mid.x+mid.z)*.6f);
                        var face=Dust(Wave(key-4)>.68f?pink:tan,ocher,t+.18f*Wave(key+2.72f));
                        if(Abs(mid.z+98.5f)<.58f||Abs(mid.x+18.1f)<.46f)face=Dust(face,Ivory,.36f);
                        Flagstone(mid+Y(.007f),dx*.5f-.013f,(next-z)*.5f-.015f,key,face);
                    }
                    x+=dx;
                }
                z=next;
            }
            // Broken grass, lichens, and warm seams at the base of the walls.
            for(int k=0;k<38;k++){
                float z1=South+.84f+(.5f+.5f*Sin(k*2.43f))*31.4f;
                float a=k%3==0?-36.27f:-31.44f;
                var at=G(a+.13f*Sin(32*k),z1);
                if(a> -34&&Abs(at.z+86)>7.79f)continue;
                if(a< -34&&(Abs(at.z-Alcove.z)<7.58f||at.z< -97.6f))continue;
                art.Grass(at+Y(.004f),.24f,5,Moss,44+k);
                if(k%4==0)art.Flowers(at+Y(.02f),.16f,3,Ivory,622+k);
            }
            for(int j=0;j<8;j++){
                float z1=-91.402f+.397f*j;
                var p=G(9,z1);
                art.Box(p-Y(.035f),P(6.88f,.095f,.388f),Dust(Log,Pale,.67f+.1f*Sin(2.63f*j)));
                for(int sign=-1;sign<=1;sign+=2){
                    var nail=p+X*(3.24f*sign);
                    art.Rod(nail+Y(.012f),nail+Y(.018f),.025f,.022f,Carbon,6);
                }
            }
        }
    }
}
