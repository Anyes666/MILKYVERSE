using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        sealed partial class Garden
        {
            // A small, folded blossom rather than a painted flower card.
            void Blossom(Vector3 p,Vector3 face,float r,Color c)
            {
                Vector3 h=Vector3.Cross(face,R).normalized*r;
                Vector3 v=Vector3.Cross(h,face);
                for(int i=0;i<5;i++)
                {
                    float t=i*Turn/5;
                    var d=h*Mathf.Cos(t)+v*Mathf.Sin(t);
                    var b=Vector3.Cross(face,d);
                    var tip=p+d+face*r*.38f;
                    var left=p+d*.65f+b*.46f+face*r*.18f;
                    var right=left-b*.92f;
                    a.Quad(p,right,tip,left,c);
                    a.Quad(p,left,tip,right,Color.Lerp(c,ruby,.24f));
                }
                a.Ball(p+face*r*.15f,V(.22f,.22f,.22f)*r,light,4);
            }

            // Preserve the original number and order of random draws. It also
            // determines the heights and collider sizes of subsequent houses.
            void Spray(Vector3 p,float r,Color color,bool lush=false,bool inPot=false)
            {
                a.Ball(p,V(.732f,.283f,.711f)*r,leaf,6);
                for(int i=0;i<6;i++)
                {
                    float theta=Turn*i/6+Pick(-.21f,.21f);
                    Vector3 f=Ray(theta),side=Vector3.Cross(U,f);
                    Vector3 q=p+f*r*.56f+U*Pick(-.11f,.16f)*r;
                    var tint=i%3==0?ruby:color;
                    var normal=(f+(.37f+.4f*Mathf.Sin(theta))*U+.18f*side).normalized;
                    a.CityLeaf(q-.16f*r*f,q+r*(.46f*side+.32f*f+.32f*U),
                        (.18f*f-.11f*side)*r,.108f*r*U,jade,lush);
                    a.CityLeaf(q-.13f*r*f,q+r*(-.39f*side+.43f*f-.22f*U),
                        (.146f*side+.18f*f)*r,.097f*r*U,leaf,lush);
                    a.CityBloom(q+normal*(.148f*r),normal,(lush?.319f:.375f)*r,tint,theta,lush);
                    if(lush)
                    {
                        var outer=(.66f*f+.71f*U-.54f*side).normalized;
                        a.CityBloom(q+r*(.16f*U-.198f*side),outer,.242f*r,
                            i%2==0?Color.Lerp(color,peach,.66f):pink,theta*2,false);
                    }
                    if(i%2!=0)continue;
                    float drop=r*Pick(.56f,1.24f);
                    if(inPot)drop=Mathf.Min(drop,.736f);
                    var low=q+r*(.29f*f-.21f*side)-U*drop;
                    var middle=(q+low)*.5f+.17f*r*side;
                    var half=.031f*r*side;
                    a.Sail(q-half,q+half,middle+half,middle-half,leaf,0,0,0,0);
                    a.Sail(middle-half,middle+half,low+.28f*half,low-.28f*half,leaf,0,0,0,0);
                    for(int j=0;j<(lush?4:2);j++)
                    {
                        float sign=j%2==0?1:-1;
                        float t= lush ? .22f*j+.13f : .29f+.4f*j;
                        var joint=t<.5f?Vector3.Lerp(q,middle,2*t):Vector3.Lerp(middle,low,2*t-1);
                        a.CityLeaf(joint,joint+r*(sign*.26f*side-.27f*U+.103f*f),
                            r*.1f*(side+sign*U),.077f*r*f,j%3==0?jade:leaf,false);
                    }
                    if(lush)a.CityBloom(middle+.044f*r*f,(f+.32f*side-.28f*U).normalized,.228f*r,tint,theta+.2f,false);
                    a.CityBloom(low,(f-.58f*U).normalized,.162f*r,peach,theta-.3f,false);
                }
            }

            void Planter(Vector3 p,float radius,Color color)
            {
                // 003. The rolled lip and indented neck stay inside the old silhouette.
                a.CityPot(p,radius,orange,wood,tile,honey,ink);
                // Seat even the smallest root ball in the clay and keep the
                // lowest tip clear of the paving. Only lane pots need extra blooms.
                Spray(p+(.946f+.173f*radius)*U,radius,color,p.z<0,true);
                a.Block(p+.54f*U,V(1.28f*radius,1.08f,1.28f*radius));
            }

            void LightAndFlowers()
            {
                // Warm and cool tile bands continue through the turns to the
                // corresponding ramps. Brass scales mark the two boat landings.
                for(int x=-38;x<=38;x+=2)
                    for(int z=-5;z<=7;z+=2)
                    {
                        var p=V(x,High+.006f,z);
                        float t=Pick(0,.57f);
                        Inlay(p+.006f*U,1.96f,1.96f,Color.Lerp(pearl,plaster,t));
                        if((x+z+5)%4==0)
                        {
                            Vector3 q=p+U*.013f;
                            a.Quad(q-.12f*R,q+.12f*F,q+.12f*R,q-.12f*F,gold);
                        }
                    }
                for(int z=-2;z<=4;z+=6)
                {
                    a.Box(V(-15,High+.016f,z),V(30,.006f,.13f),blue);
                    a.Box(V(15,High+.016f,z),V(30,.006f,.13f),orange);
                }
                Compass(V(0,High+.018f,1),4.85f,blue,gold);
                Compass(V(-30,High+.018f,2),4,blue,peach);
                Compass(V(29,High+.018f,-1),4,gold,shadow);
                Compass(V(0,0,60.8f),3.5f,blue,gold);
                for(int s=-1;s<=1;s+=2)
                {
                    Compass(V(s*18.9f,.02f,18.5f),1.38f,glass,honey);
                    Compass(V(s*30,0,40),2.25f,pearl,blue);
                    for(int i=0;i<4;i++)
                    {
                        var corner=V(s*(9.4f+7.65f*i),High,-4.1f);
                        Planter(corner,.8f+Pick(0,.25f),i%2==0?ruby:peach);
                        if(i%2==0)
                        {
                            a.Tree(corner+.58f*U,7.2f+i*.71f,s<0?pink:peach,i+9);
                            a.Block(corner+U*2,V(.77f,4,.77f));
                        }
                    }
                    Vector3 tree=V(s*11.7f,High,8.35f);
                    a.Tree(tree,9.4f,s<0?pink:peach,23+s);
                    a.Block(tree+2*U,V(1,4,1));
                    a.Flowers(tree+.08f*U,1.6f,18,peach,11);
                    for(int i=0;i<6;i++)
                    {
                        Vector3 b=V(16*s,6.32f,10.1f+i*5.68f);
                        Spray(b,1.32f,i%3==1?peach:pink);
                    }
                    for(int i=0;i<4;i++)
                    {
                        Vector3 b=V(s*(34.25f+.27f*i),5.9f-1.94f*i,11+6.6f*i);
                        a.Rod(b-7.9f*U,b,.73f,1.11f,slate);
                        Spray(b,1.7f,i%2==0?peach:ruby);
                        if(i%2==0) a.Tree(b,6.7f,pink,37+i+s);
                    }
                    // Wine-coloured ivy along the hard edge of the water.
                    for(int i=0;i<5;i++)
                    {
                        Vector3 p=V(s*(5.9f+2.17f*i),2.6f,9);
                        a.Beam(p-.93f*R,p+.93f*R,.64f,.32f,tile);
                        Spray(p+.36f*U,1.28f,i%2==0?ruby:pink);
                    }
                    for(int i=0;i<3;i++)
                    {
                        var p=V(45.7f*s,0,40+i*19.7f);
                        Planter(p,1.18f,i==0?peach:pink);
                        a.Tree(p+.69f*U,8+i*1.5f,i==1?jade:pink,41+i);
                        a.Block(p+2.2f*U,V(1,4.4f,1));
                        a.Flowers(p,1.54f,18,light,51+i);
                    }
                    for(int i=0;i<17;i++)
                    {
                        var p=V(s*Pick(1.1f,14.87f),Pool+.085f,Pick(21.8f,54.1f));
                        if((p-V(0,Pool,Iris)).sqrMagnitude<87||Mathf.Abs(p.z-Iris)<3.3f||Mathf.Abs(p.x)<3) continue;
                        float r=Pick(.24f,.69f);
                        Disk(p,r,leaf,8);
                        Disk(p+R*.53f*r+.012f*U+F*r,.72f*r,jade,7);
                        Blossom(p+U*.06f,U,.74f*r,i%2==0?peach:light);
                    }
                    // Low pontoons and marker lights make the boat approaches
                    // visible without placing posts across either gangway.
                    for(int i=-1;i<=1;i+=2)
                    {
                        Vector3 p=V(15.93f*s,.44f,18.5f+i*2.49f);
                        a.Rod(p-2*U,p,.23f,.16f,wood);
                        Lamp(p+.27f*U,.32f);
                    }
                    for(int i=0;i<6;i++)
                    {
                        var p=V(2.35f*s,Pool+.17f,40.5f+i*2.79f);
                        a.Rod(p-1.32f*U,p,.21f,.16f,blue,6);
                        Lamp(p+.22f*U,.29f);
                    }
                }
                // A handful of blown petals under the trees. No text on the
                // road and no emissive overlay on the fighting courts.
                for(int i=0;i<285;i++)
                {
                    float x=Pick(-37.5f,37.5f), z=Pick(-5.5f,8.4f);
                    if(Mathf.Abs(x)<5&&z<5) continue;
                    var p=V(x,High+.04f,z);
                    Vector3 d=Ray(Pick(0,Turn))*Pick(.055f,.155f);
                    Vector3 h=Vector3.Cross(U,d)*.49f;
                    a.Quad(p-d,p-h,p+d,p+h,i%4==0?pink:peach);
                }
            }

            void Skyline()
            {
                // Stepped, inhabited silhouettes around a clear canal axis.
                // Roofs beyond the quay sit behind the lower canal houses.
                for(int i=0;i<58;i++)
                {
                    var f=Ray(i*Turn/58);
                    Vector3 p=V(f.x*Pick(63,84),-2,43+f.z*Pick(77,87));
                    // Recede against the new waterfront without changing random draws.
                    if(p.z< -12){
                        p.z-=100;
                        p.x=p.x*1.32f+(p.x<26?-12:12);
                        if(p.x>6&&p.x<41)p.x+=p.x<26?-18:18;
                    }
                    else if(p.z<38&&p.x>48)p.x+=25;
                    float r=Pick(3.7f,7.9f), h=Pick(9,29);
                    Vector3 peak=p+h*U;
                    Color wall=i%3==0?plaster:i%3==1?peach:slate;
                    a.Rod(p,peak,r*1.05f,r,wall,8);
                    a.Rod(peak-.68f*U,peak,r*1.08f,r*1.12f,stone,8);
                    Color slateRoof=i%3==0?tile:Color.Lerp(orange,tile,.23f);
                    a.Rod(peak,peak+U*.22f,r*1.15f,r*1.18f,shadow,8);
                    a.Rod(peak+U*.22f,peak+U*r*.42f,r*1.18f,r*.57f,slateRoof,8);
                    a.Rod(peak+U*r*.42f,peak+U*r*.71f,r*.55f,r*.48f,wall,8);
                    a.Rod(peak+U*r*.68f,peak+U*r*.77f,r*.58f,r*.62f,stone,8);
                    a.Rod(peak+U*r*.77f,peak+U*r*.98f,r*.62f,r*.37f,slateRoof,8);
                    a.Rod(peak+U*r*.98f,peak+U*r*1.37f,r*.37f,.08f,Color.Lerp(slateRoof,shadow,.19f),8);
                    for(int j=0;j<3;j++)
                    {
                        Vector3 dir=Ray(i*Turn/58+Mathf.PI+.53f*(j-1));
                        var w0=peak+r*dir-3.8f*U;
                        a.Beam(w0,w0+2.3f*U,.84f,.89f,i%2==0?light:glass);
                    }
                    if(i%4==1) a.Rod(peak+U*r,peak+U*(r*1.41f+3),.31f,.04f,gold);
                    if(i%5==0) a.Rock(p+f*21,V(26,Pick(28,53),28),slate,i);
                }
                CourtArches();
                // The same azure dome is visible above and below the bridge.
                for(int i=0;i<3;i++)
                {
                    Vector3 p=i==0?CourtDrum:V(14+14*i,-2,106+i*3);
                    float r=i==0?7.6f:4.7f, h=i==0?25:17;
                    a.Rod(p,p+h*U,r,r,plaster,16);
                    a.Rod(p+(h-7.4f)*U,p+(h-7)*U,r*1.11f,r*1.11f,gold,16);
                    for(int j=0;j<8;j++)
                    {
                        Vector3 d=Ray(Turn*(j+4.5f)/16);
                        var b=p+d*r+U*(h-6.6f);
                        a.Beam(b,b+U*5.9f,.93f,.87f,blue);
                    }
                    if(i==0)CourtTower(p,r);
                    Cupola(p+U*h,r,i==0?blue:orange);
                }
                // A garden screen softens the bases of the background towers.
                for(int i=-4;i<=4;i++)
                {
                    Vector3 p=V(5.8f*i,-1.4f,109-.048f*i*i);
                    float h=Pick(6,11);
                    a.Box(p-3.73f*F+.9f*U,V(5.8f,1.36f,3.3f),slate);
                    a.Box(p-3.73f*F+1.598f*U,V(5.8f,.12f,3.4f),pearl);
                    a.Rod(p,p+h*U,3.43f,3.19f,stone,8);
                    a.Rod(p+h*U,p+U*(h+.47f),3.53f,3.49f,gold,8);
                    a.Rod(p+U*(h+.47f),p+U*(h+3.69f),3.47f,.1f,i%2==0?tile:orange,8);
                    for(int j=-1;j<=1;j++)
                    {
                        var d=Ray(Mathf.PI+j*.54f);
                        a.Beam(p+3.26f*d+2.14f*U,p+3.26f*d+(h-.5f)*U,.74f,.56f,blue);
                        var basePoint=p-F*3.04f+R*j*1.74f;
                        float top=Pick(4,8);
                        CourtCypress(basePoint,top,i,j);
                    }
                    if(i%2==0) Spray(p+U*(h-.18f)-3.25f*F,1.45f,i<0?peach:pink);
                }
            }
        }
    }

    // The city ornaments use TideArt's existing spatial batches. Sharing
    // petal and leaf vertices avoids a second set of back-facing triangles.
    public sealed partial class TideArt
    {
        internal void CityLeaf(Vector3 root,Vector3 tip,Vector3 across,Vector3 lift,Color color,bool curled)
        {
            var batch=At(root,Kind.Silk);
            var axis=tip-root;
            var n=Vector3.Cross(axis,across).normalized;
            if(Vector3.Dot(n,lift)<0)n=-n;
            var mid=root+.39f*axis+lift;
            var dark=Dye(color,.64f);
            var light=Color.Lerp(color,new Color(1,.94f,.47f),.24f);
            var start=batch.Add(root,n,dark,0,.46f);
            var left=batch.Add(mid-across,(n-across.normalized*.46f).normalized,color,.022f,.48f);
            var end=batch.Add(tip,n,light,.076f,.47f);
            var right=batch.Add(mid+across,(n+across.normalized*.46f).normalized,FootShade(color),.022f,.48f);
            if(curled)
            {
                var rib=batch.Add(mid+n*across.magnitude*.38f,n,light,.022f,.48f);
                var lobe=root+.115f*axis+.57f*lift;
                var l=batch.Add(lobe-.61f*across,n,color,.009f,.41f);
                var r=batch.Add(lobe+.61f*across,n,dark,.009f,.41f);
                batch.Panel(start,l,left,rib);
                batch.Panel(rib,right,r,start);
                batch.Face(left,end,rib);
                batch.Face(rib,end,right);
            }
            else batch.Panel(start,left,end,right);
            batch.padding=Mathf.Max(batch.padding,.076f);
        }

        // A single open corolla shares the five notches and the centre.
        // Large blossoms have an extra turned lip on each petal.
        internal void CityBloom(Vector3 p,Vector3 face,float radius,Color tint,float twist,bool full)
        {
            var batch=At(p,Kind.Silk);
            var u=Vector3.Cross(face,Mathf.Abs(face.y)>.95f?Vector3.right:Vector3.up).normalized;
            var v=Vector3.Cross(face,u);
            var pale=Color.Lerp(tint,new Color(1,.97f,.86f),.36f);
            var throat=Color.Lerp(tint,new Color(.68f,.08f,.22f),.31f);
            var centre=Color.Lerp(tint,new Color(1,.97f,.5f),full?.94f:.58f);
            var heart=batch.Add(p+.24f*radius*face,face,centre,0,.22f);
            int first=heart+1;
            float step=Tau/5;
            if(!full)
            {
                // Four lobes on trailing flowers keep their silhouette
                // distinct from the five-point stars collected in the street.
                for(int i=0;i<12;i++)
                {
                    float t=twist+i*Tau/12;
                    var d=u*Mathf.Cos(t)+v*Mathf.Sin(t);
                    bool notch=i%3==0;
                    float reach=notch?.292f:i%3==1?.878f:.95f;
                    var vertex=p+radius*(d*reach+face*(notch?.084f:.347f));
                    batch.Add(vertex,(face-.31f*d).normalized,notch?throat:i%3==1?tint:pale,notch?.006f:.021f,.28f);
                }
                Fan(batch,first,heart,12,true);
                batch.padding=Mathf.Max(batch.padding,.022f);
                return;
            }
            for(int i=0;i<5;i++)
            {
                float t=twist+(i-.5f)*step;
                var d=u*Mathf.Cos(t)+v*Mathf.Sin(t);
                batch.Add(p+radius*(d*.255f+face*.047f),face,throat,0,.24f);
            }
            for(int i=0;i<5;i++)
            {
                float t=twist+i*step;
                var d=u*Mathf.Cos(t)+v*Mathf.Sin(t);
                var side=Vector3.Cross(face,d);
                float curl=.24f+.083f*Mathf.Sin(t*3+twist);
                var rim=p+radius*(d*(i%2==0?.793f:.85f)+curl*face);
                var inset=i+first;
                var next=first+(i+1)%5;
                var left=batch.Add(rim-side*radius*.396f,(face-d*.4f+side*.24f).normalized,tint,.018f,.32f);
                var right=batch.Add(rim+side*radius*.397f,(face-d*.41f-side*.29f).normalized,pale,.018f,.32f);
                batch.Face(heart,inset,next);
                batch.Panel(inset,left,right,next);
                var tip=batch.Add(p+radius*(d+face*(curl+.203f)),(face-d*.71f).normalized,pale,.028f,.32f);
                batch.Face(left,tip,right);
            }
            batch.padding=Mathf.Max(batch.padding,.028f);
        }

        // The turned clay and its glaze are one continuous indexed profile.
        internal void CityPot(Vector3 p,float radius,Color body,Color shade,Color glaze,Color rim,Color earth)
        {
            var b=At(p);
            const int sides=9;
            int first=b.points.Count;
            void Ring(float height,float width,float slope,Color color)
            {
                int ring=b.points.Count;
                for(int i=0;i<sides;i++)
                {
                    var dir=Radial(Tau*i/sides);
                    var normal=(dir+Vector3.up*slope).normalized;
                    b.Add(p+Vector3.up*height+dir*(radius*width),normal,color);
                }
                if(ring>first)Belt(b,ring-sides,ring,sides);
            }
            Ring(0,.444f,-.55f,shade);
            Ring(.078f,.458f,-.44f,body);
            Ring(.292f,.66f,-.57f,body);
            Ring(.51f,.745f,-.13f,body);
            Ring(.525f,.753f,-.1f,rim);
            Ring(.58f,.756f,.05f,rim);
            Ring(.593f,.748f,.12f,body);
            Ring(.733f,.685f,.74f,body);
            Ring(.81f,.592f,.32f,shade);
            Ring(.836f,.691f,-.67f,rim);
            Ring(.877f,.724f,.17f,glaze);
            Ring(.949f,.715f,.32f,glaze);
            Ring(.964f,.611f,3.8f,rim);
            Lid(b,b.points.Count-sides,sides,Vector3.up,earth,true);
            Contact(p,radius*1.07f+.16f,.25f);
        }
    }
}
