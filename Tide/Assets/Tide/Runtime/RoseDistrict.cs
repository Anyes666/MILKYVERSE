using System.Collections;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Both ends of the old Flower Lane now have real destinations. The old
    // high street, detours to canal level and both battles stay where they were.
    internal sealed partial class RoseDistrict
    {
        const float Height=7, Canal=6.16f, Mid=26, Span=5.8f;
        internal const string Title="灯花南街";
        internal static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        internal static Vector3 G(float x,float z)=>V(x,Height,z);
        static Vector3 U(float h)=>Vector3.up*h;
        static readonly Vector3 X=Vector3.right,Z=Vector3.forward;
        internal static readonly Vector3 Archive=G(-15,-34),Salon=G(4,-36.4f),Juice=G(25,-35),
            Lane=G(-15,-64),Arch=G(4,-62.4f),Moat=G(Mid,-67.5f);
        static readonly Color Ink=C("30324b"),Tile=C("485574"),Fog=C("f2e9d6"),Dust=C("b2a498"),
            Limestone=C("ded7c8"),Paper=C("fff3de"),Mauve=C("936e78"),Brick=C("c77c64"),
            Turquoise=C("258797"),Lapis=C("285590"),Orchid=C("9a74b6"),Mist=C("83b7a1"),
            Flame=C("ffe782"),Gilt=C("ebb65f"),Shade=C("717386"),Hunter=C("2a5a52"),
            Willow=C("87ae5c"),Grass=C("c5d879"),DarkOak=C("583636"),Oak=C("a96543"),Red=C("c9413c");
        readonly TideLayout w;
        readonly TideArt a;
        RoseDistrict(TideLayout world){w=world;a=new TideArt(w){LightStudy="Rose",AtlasOffset=.6125f};}
        internal static IEnumerable Steps(TideLayout w)
        {
            var d=new RoseDistrict(w);
            d.Quays();yield return null;
            d.Balustrade();yield return null;
            d.Boulevard();yield return null;
            CivicArchive.Build(d.a,Archive);yield return null;
            TraceryHall.Build(d.a,Salon);d.Dome();yield return null;
            LanternJuice.Build(d.a,Juice);yield return null;
            DuskYard.Build(d.a,Lane);yield return null;
            WisteriaGate.Build(d.a,Arch);yield return null;
            d.StoneBridge();yield return null;
            d.Harbour();yield return null;
            foreach(var district in d.SouthCanal())yield return null;
            d.WillowTree(G(20.11f,-59.89f),1);yield return null;
            d.WillowTree(G(31.94f,-75.3f),-1);yield return null;
            d.Assemble();d.Reset();yield return null;
            foreach(var block in d.a.FinishSteps())yield return null;
            w.rose=d;
        }
        static Vector3 Rad(float f)=>V(Sin(f),0,Cos(f));
        static float N(float f)=>.5f+.5f*Sin(f*34.791f+Sin(f*5.423f)*73.7f);
        static Color D(Color k,float d)=>new Color(k.r*d,k.g*d,k.b*d,k.a);
        internal static bool Raised(Vector3 p)=>
            (p.x>=-9.02f&&p.x<=-6.93f&&p.z>=-71.07f&&p.z< -63.88f)||
            (p.x>=15.305f&&p.x<36.704f&&p.z>=-69.47f&&p.z<=-65.52f);
        void Quays()
        {
            void Platform(float l,float r,float s,float n,Color c){
                var p=G((l+r)*.5f,(s+n)*.5f);
                a.Floor(p,new Vector2(r-l,n-s),.48f,c);
                a.Box(p-U(4.37f),V(r-l-.064f,7.79f,n-s-.067f),Shade);
                a.Box(p-U(.54f),V(r-l-.039f,.166f,n-s-.038f),Dust);
            }
            Platform(-27,39,-52,-23,Limestone);
            Platform(-27,Mid-Span,-79,-52,Dust);
            Platform(Mid+Span,42,-79,-52,Limestone);
            Platform(39,42,-52,-42,Limestone);
            Platform(-27,42,-83,-79,Shade);
            // Water is at its own elevation. It has no underlying shortcut
            // through the city, and the moon bridge is walkable in both directions.
            a.Water(V(Mid,Canal,-65.5f),new Vector2(Span*2+.04f,27.02f),C("358281"));
            a.Box(V(Mid,Canal-1.35f,-65.5f),V(Span*2,.3f,27),C("527273"));
            for(int j=0;j<2;j++){
                int s=j*2-1;
                a.Water(V(4+s*5.61f,7.047f,-72.48f),new Vector2(5.89f,2.21f),C("4d9ba4"));
                for(int k=0;k<3;k++){
                    var p=G(4+s*(3.49f+2*k),-72.53f);
                    a.Ball(p+U(.074f),V(.38f,.039f,.28f),Hunter,8);
                    for(int i=0;i<8;i++){
                        var d=Rad(i*PI*.25f);
                        a.Rod(p+U(.088f),p+U(.217f)+d*.153f,.069f,.019f,i%2==0?Orchid:Paper,5);
                    }
                }
            }
        }
        void Footrail(Vector3 left,Vector3 right,bool light=false,bool solid=true)
        {
            var run=right-left;var dir=run.normalized;
            float len=run.magnitude,top=light?.84f:1.102f;
            var normal=Vector3.Cross(dir,Vector3.up);
            int count=Max(1,RoundToInt(len/(light?2.57f:3.04f)));
            a.Beam(left+U(top),right+U(top),.186f,.128f,light?Tile:DarkOak);
            a.Beam(left+U(.089f),right+U(.089f),.238f,.19f,Dust);
            if(solid)a.Block((left+right)*.5f+U(.89f),V(.193f,1.81f,Vector3.Distance(new Vector3(left.x,0,left.z),new Vector3(right.x,0,right.z))+.09f),
                Atan2(dir.x,dir.z)*Rad2Deg);
            for(int i=0;i<=count;i++){
                var p=left+run*(i/(float)count);
                a.Box(p+U(top*.51f),V(.233f,top+.064f,.233f),light?Shade:Brick);
                a.Box(p+U(top+.039f),V(.283f,.124f,.283f),Dust);
                a.Rod(p+U(top+.096f),p+U(top+.248f),.173f,.058f,light?Tile:Gilt,6);
                if(i==count)break;
                var q=p+run/count;
                var center=(p+q)*.5f;
                if(len/count<.82f)continue;
                a.Beam(p+U(.407f),q+U(.407f),.051f,.068f,Shade);
                var v=U((top-.44f)*.5f);var u=dir*Min(.49f,len/count*.28f);
                var pin=center+U(top)-v;
                a.Beam(pin-u,pin+v,.059f,.058f,light?Ink:Brick);
                a.Beam(pin+v,pin+u,.059f,.058f,light?Ink:Brick);
                a.Beam(pin+u,pin-v,.059f,.058f,light?Ink:Brick);
                a.Beam(pin-v,pin-u,.059f,.058f,light?Ink:Brick);
                a.Rod(pin-normal*.041f,pin+normal*.041f,.089f,.09f,light?Turquoise:Gilt,6);
            }
        }
        void Balustrade()
        {
            void Rail(float l,float s,float r,float n,bool stone=false)=>Footrail(G(l,s),G(r,n),stone);
            Rail(-26.88f,-82.87f,-26.88f,-23.14f);
            Rail(-26.88f,-23.14f,-17.74f,-23.14f);
            Rail(-12.26f,-23.14f,38.87f,-23.14f);
            Rail(38.87f,-23.14f,38.87f,-42.13f);Rail(38.87f,-42.13f,41.87f,-42.13f);
            Rail(41.87f,-42.13f,41.87f,-82.87f);
            Rail(41.87f,-82.87f,-26.88f,-82.87f,true);
            for(int s=-1;s<=1;s+=2){
                float x=Mid+(Span+.12f)*s;
                Rail(x,-52,x,-65.52f,true);Rail(x,-69.48f,x,-79,true);
                // The two recessed beds sit at the edge of the flower court.
                float cx=4+s*5.61f;
                Rail(cx-3.06f,-73.7f,cx+3.06f,-73.7f,true);
                Rail(cx-3.06f,-71.28f,cx+3.06f,-71.28f,true);
                for(int i=-1;i<=1;i+=2)Rail(cx+i*3.06f,-73.7f,cx+i*3.06f,-71.28f,true);
            }
            Rail(20.2f,-51.91f,31.8f,-51.91f,true);
            Rail(20.2f,-79.09f,31.8f,-79.09f,true);
        }
        void Paving(float l,float r,float s,float n,float pitch,Color p,Color q)
        {
            int rows=CeilToInt((n-s)/pitch),cols=CeilToInt((r-l)/(pitch*1.8f));
            float dx=(r-l)/cols,dz=(n-s)/rows;
            for(int i=0;i<rows;i++){
                float z=s+i*dz;
                for(int j=0;j<=cols;j++){
                    float x=l+dx*(j-(i%2)*.46f);
                    float x0=Max(l,x)+.014f,x1=Min(r,x+dx)-.014f;
                    if(x0>=x1)continue;
                    float key=x*43.19f+z*3.47f,d=.006f+.008f*N(key);
                    var c=Color.Lerp(p,q,N(key+1));
                    var o=G(x0,z+.012f)+U(d);var up=Z*(dz-.024f);var across=X*(x1-x0);
                    a.WashQuad(o,o+up,o+up+across,o+across,D(c,.959f),c,D(c,1.034f),c);
                }
            }
        }
        void Boulevard()
        {
            Paving(-26.81f,38.81f,-51.82f,-45.28f,.66f,Paper,Brick);
            Paving(-9.36f,38.81f,-27.38f,-23.2f,.78f,Fog,Dust);
            Paving(-26.86f,41.83f,-82.75f,-79.16f,.76f,Shade,Limestone);
            Paving(-25.97f,-21.1f,-44.98f,-23.49f,.81f,Limestone,Shade);
            Paving(13.97f,20.08f,-77.74f,-52.05f,.66f,Limestone,Shade);
            Paving(32.08f,40.99f,-77.74f,-52.05f,.69f,Fog,Dust);
            Paving(13.07f,16.66f,-44.9f,-27.75f,.64f,Paper,Dust);
            Paving(-8.97f,-5.05f,-45.03f,-27.57f,.79f,Paper,Shade);
            Paving(-26.79f,-23.86f,-77.61f,-52.6f,.74f,Limestone,Shade);
            Paving(-3.44f,12.51f,-78.87f,-74.02f,.68f,Dust,Paper);
            for(int j=-1;j<=1;j+=2){
                float z=-48.55f+j*1.87f;
                a.Beam(G(-26.85f,z)+U(.016f),G(38.66f,z)+U(.016f),.055f,.014f,Tile);
                for(int i=0;i<41;i++){
                    var c=G(-26.4f+1.58f*i,z)+U(.027f);
                    a.Box(c,V(.255f,.018f,.255f),i%3==0?Turquoise:Mauve,45);
                    a.Box(c+U(.017f),V(.14f,.014f,.14f),Gilt,45);
                }
            }
            for(int i=0;i<4;i++){
                var q=G(i==0?-25.06f:i==1?-7.54f:i==2?14.89f:34.6f,-45.17f);
                Pillar(q);
                if(i>0)Pillar(q-Z*7.28f);
            }
            for(int j=0;j<6;j++){
                var c=G(-4.06f+j*7.25f,-23.98f);
                a.Box(c+U(.31f),V(2.76f,.6f,1.09f),Brick);
                a.Box(c+U(.57f),V(2.91f,.12f,1.17f),Fog);
                a.Block(c+U(.34f),V(2.88f,.7f,1.2f));
                for(int k=0;k<7;k++){
                    var b=c+U(.68f)+V(.35f*(k-3),0,.148f*Sin(k*2.516f));
                    a.Grass(b,.177f,8,Hunter,k+14*j+1);
                    a.Ball(b+U(.18f+.19f*N(j*58+k)),V(.131f,.112f,.154f),(k+j)%2==0?Orchid:Red,6);
                }
            }
        }
        void Pillar(Vector3 p)
        {
            a.Rod(p,p+U(.37f),.41f,.292f,Tile,8);
            a.Rod(p+U(.36f),p+U(3.52f),.154f,.093f,Ink,8);
            a.Rod(p+U(2.88f),p+U(2.97f),.181f,.192f,Gilt,8);
            a.Block(p+U(1.52f),V(.47f,3.06f,.47f));
            for(int s=-1;s<=1;s+=2){
                var hook=p+U(3.42f)+X*(s*.61f);
                a.Beam(p+U(3.25f),hook,.09f,.092f,Ink);
                a.Beam(p+U(3.04f),hook-X*(s*.21f),.054f,.054f,Brick);
                a.Rod(hook,hook-U(.54f),.016f,.016f,Gilt,5);
                a.Ball(hook-U(.756f),V(.205f,.316f,.216f),Flame,8);
                a.Rod(hook-U(.574f),hook-U(.52f),.178f,.15f,Gilt,7);
                a.Rod(hook-U(1.038f),hook-U(1.092f),.124f,.06f,Red,7);
                a.Glow(hook-U(.743f),.451f,C("ffe199c4"));
            }
        }
        void Dome()
        {
            var foot=Salon+U(9.43f)-Z*4.096f;
            TraceryEaves();
            a.Rod(foot-U(1.109f),foot+U(.53f),3.49f,3.45f,Fog,32);
            a.Rod(foot+U(.43f),foot+U(.62f),3.57f,3.51f,Gilt,32);
            Vector3 point(float theta,float t)=>foot+U(.6f+2.22f*Sin(t*PI*.5f))
                +Rad(theta)*(3.431f*Cos(t*PI*.5f)+.034f);
            for(int i=0;i<40;i++){
                float f=i*PI*.05f,k=(i+1)*PI*.05f;
                for(int j=0;j<11;j++){
                    float t=j/11f,s=(j+1)/11f;
                    var p=point(f,t);var q=point(k,t);var l=point(f,s);var r=point(k,s);
                    Color c=Color.Lerp(Lapis,Turquoise,.18f+.28f*N(i*11+j));
                    var g=j==2&&i%2==0?Gilt:Color.Lerp(c,Fog,.17f*s);
                    a.WashQuad(p,q,r,l,c,g,g,c);
                    if(i%4==0)a.Rod(p,l,.049f,.046f,Gilt,6);
                }
                if(i%2==0){
                    var d=Rad(f)*3.458f;
                    a.Rod(foot+d,foot+d+U(.48f),.097f,.094f,Tile,7);
                }
            }
            var cap=foot+U(2.82f);
            a.Rod(cap-U(.04f),cap+U(.119f),.46f,.381f,Gilt,12);
            a.Rod(cap+U(.117f),cap+U(.63f),.19f,.021f,Gilt,10);
            a.Ball(cap+U(.426f),V(.121f,.11f,.121f),Flame,9);
            a.Block(foot+U(1.4f),V(5.1f,2.82f,5.1f));
        }
    }
}
