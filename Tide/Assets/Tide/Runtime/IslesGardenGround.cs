using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class Isles
    {
        readonly List<Vector3> floorPoints=new List<Vector3>();
        readonly List<int> floorFaces=new List<int>();

        void Ground()
        {
            var floor=new GameObject("纸风群岛 · 九岛草台"){layer=8};
            floor.transform.SetParent(w.root,false);
            var mesh=new Mesh{name=floor.name};
            mesh.SetVertices(floorPoints);
            mesh.SetTriangles(floorFaces,0);
            a.Own(mesh);
            floor.AddComponent<MeshCollider>().sharedMesh=mesh;
        }

        // Cut each crown perpendicular to its bridges. The render and physics
        // fans share the same rim so a diagonal approach cannot meet a ledge.
        void Island(Cay c)
        {
            const int n=56;
            var edge=new Vector3[n];
            int first=floorPoints.Count;
            floorPoints.Add(c.p);
            for(int i=0;i<n;i++)
            {
                float t=i*360f/n;
                var dir=D(t);
                float r=c.r*(1.017f+.028f*Sin(t*.105f+c.p.z)+.015f*Sin(t*.2269f+c.p.x));
                foreach(var exit in c.exits)
                {
                    float facing=Vector3.Dot(dir,exit);
                    if(facing>0) r=Min(r,.89f*c.r/facing);
                }
                edge[i]=c.p+dir*r;
                floorPoints.Add(edge[i]);
                floorFaces.Add(first);
                floorFaces.Add(first+1+i);
                floorFaces.Add(first+1+(i+1)%n);
            }
            for(int i=0;i<n;i++)
            {
                var l=edge[i];var r=edge[(i+1)%n];
                var ll=Vector3.Lerp(l,c.p,.065f);var rr=Vector3.Lerp(r,c.p,.065f);
                var m=Vector3.Lerp(l,c.p,.4f);var o=Vector3.Lerp(r,c.p,.4f);
                a.Tri(c.p,m,o,c.turf);
                a.Quad(ll,rr,o,m,Dye(c.turf,Rand(-.024f,.036f)));
                a.Quad(l,r,rr,ll,Color.Lerp(c.turf,gold,Rand(.19f,.45f)));
                bool crossing=false;
                foreach(var exit in c.exits)
                {
                    var along=(l+r)*.5f-c.p;
                    if(Vector3.Dot(along,exit)>0 && Abs(Vector3.Dot(along,Vector3.Cross(U,exit)))<4.15f)
                        crossing=true;
                }
                if(c==quay || c==peak && l.z>peak.p.z+6)
                {
                    var from=RailPoint(c,l);var to=RailPoint(c,r);
                    if((to-from).sqrMagnitude<.005f || (to-from).sqrMagnitude>11) continue;
                    a.Beam(from+.64f*U,to+.64f*U,.075f,.075f,timber);
                    a.Beam(from+.3f*U,to+.3f*U,.045f,.05f,brass);
                    if(!crossing && i%2==0) Bollard(from,.84f,i%4==0);
                    a.Block((from+to)*.5f+.4f*U,V(.15f,.85f,(to-from).magnitude+.03f),Yaw(to-from));
                }
                else if(!crossing && i%4==0)
                {
                    var foot=Vector3.Lerp(l,c.p,.036f);
                    if(c==arch&&foot.z>73.27f&&Abs(foot.x+13.5f)<2.69f)continue;
                    a.Rod(foot,foot+.18f*U,.093f,.073f,beam,5);
                    a.Rod(foot+.18f*U,foot+.26f*U,.08f,.05f,gold,5);
                }
            }
            Crag(c.p,edge,c.r*1.52f,c.turf);
            if(c!=web && c!=guard) HangingGardens(c,edge);
            int branch=0;
            foreach(var dir in c.exits)
                Track(c.p+U*(.009f+branch++*.0025f),dir,c.r*.89f,c==haven||c==dairy);
            Disc(c.p+.018f*U,2.5f,C("daac62"));
            Disc(c.p+.021f*U,2.31f,C("f5d99a"));
            if(c==quay||c==peak) Rose(c.p+U*.025f,1.87f,jade);
            else if(c!=web && c!=guard) Postmark(c);
        }

        // Route rays move with the islands. Clip the circle to the first and
        // last bridge lanterns rather than leaving a gap beside the handrail.
        Vector3 RailPoint(Cay c,Vector3 rim)
        {
            foreach(var dir in c.exits)
            {
                var side=Vector3.Cross(U,dir);
                float offset=Vector3.Dot(rim-c.p,side);
                if(Vector3.Dot(rim-c.p,dir)<=0 || Abs(offset)>3.47f) continue;
                float half=c==quay && dir.z>.98f?2.67f:2.32f;
                return c.p+c.r*.89f*dir+side*(offset<0?-half:half);
            }
            return Vector3.Lerp(rim,c.p,.038f);
        }

        // Pale sedimentary seams jut out of the basalt. The silhouette narrows
        // to a slate blue tip, with individual teeth catching rim light.
        void Crag(Vector3 p,Vector3[] edge,float depth,Color turf)
        {
            int n=edge.Length;
            var rim=edge;
            float[] heights={ .018f,.046f,.185f,.253f,.47f,.78f,1f };
            float[] radii={ 1.005f,.98f,.948f,.874f,.78f,.44f,.055f };
            Color[] bands={ Dye(turf,-.12f),C("53795a"),C("ad9980"),C("869399"),
                C("677e92"),C("526788"),C("465d7a") };
            var drift=V(Rand(-.16f,.16f),0,Rand(-.11f,.11f));
            for(int layer=0;layer<heights.Length;layer++)
            {
                float h=heights[layer],size=radii[layer];
                var next=new Vector3[n];
                for(int i=0;i<n;i++)
                {
                    var dir=edge[i]-p;
                    float offset=layer<2?.004f:layer<4?.035f:.095f;
                    next[i]=p+(dir*(size+Rand(-offset,offset)))+
                        depth*h*(drift-U*Rand(.81f,1.12f));
                }
                for(int i=0;i<n;i++)
                {
                    int j=(i+1)%n;
                    a.Quad(rim[i],next[i],next[j],rim[j],Dye(bands[layer],Rand(-.12f,.13f)));
                if(layer==2 && i%3==0)
                    {
                        float drop=depth*Rand(.09f,.4f);
                        var q=rim[i];
                        a.Rod(q-U*drop,q-U*.04f,.03f,drop*.14f,Dye(bands[layer],-.14f),5);
                        if(i%2==0) a.Rod(q-U*(drop*.68f),q,.01f,drop*.09f,pine,5);
                    }
                }
                rim=next;
            }
        }

        void Track(Vector3 start,Vector3 dir,float len,bool sunny)
        {
            var right=Vector3.Cross(U,dir);
            int steps=CeilToInt(len);
            Color sand=sunny?C("ffdfa0"):C("edca84");
            Vector3 prev=start,pl=start,pr=start;
            for(int i=0;i<=steps;i++)
            {
                float t=i/(float)steps;
                var p=start+(len*t)*dir+right*(.29f*Sin(t*PI));
                float half=1.84f+.28f*t;
                var l=p-right*(half+Rand(-.12f,.16f));var r=p+right*(half+Rand(-.12f,.16f));
                if(i>0)
                {
                    a.Quad(pl,l,p,prev,Dye(sand,Rand(-.025f,.022f)));
                    a.Quad(prev,p,r,pr,sand);
                    a.Quad(pl-right*.27f,l-right*.18f,l,pl,C("d8bd67"));
                    a.Quad(pr,r,r+right*.32f,pr+right*.24f,C("d8bd67"));
                    var mark=Vector3.Lerp(p,prev,.52f)+Rand(-1.65f,1.65f)*right;
                    var head=mark+U*.006f;
                    a.Tri(head-.25f*right,head+.1f*dir,head+.3f*right,paint);
                    // Chips of pale sandstone at the worn outer edge.
                    if(i>2)
                    {
                        foreach(float sign in new[]{-1f,1f})
                        {
                            var foot=Vector3.Lerp(p,prev,.5f)+U*.004f+sign*right*(half-.22f);
                            var along=dir*(i%3==0?.31f:.44f);
                            var v=right*(i%2==0?.083f:.123f);
                            a.Quad(foot-v-along,foot-v+along,foot+v+along,foot+v-along,
                                i%4==0?C("d8aa62"):C("fadd9f"));
                        }
                    }
                }
                prev=p;pl=l;pr=r;
            }
        }

        void Connect(Cay from,Cay to,bool slope,float width)
        {
            var s=from.Mouth(to);var e=to.Mouth(from);
            var dir=Flat(e-s).normalized;var right=Vector3.Cross(U,dir);
            from.exits.Add(dir);to.exits.Add(-dir);
            var rot=Quaternion.LookRotation(e-s);
            float len=(e-s).magnitude;
            var lip=(e-s).normalized*.075f;
            a.Path(s-lip,e+lip,width,slope?.55f:.25f,slope?C("e8c477"):beam);
            if(slope)
            {
                WornSand(s,e,right,width,from==haven);
                // These are solid ridges. Keep the ochre walk clear through the
                // grass and break up the stone flank with tapered outcrops.
                int steps=CeilToInt(len/.9f);
                for(int i=0;i<steps;i++)
                {
                    var l=Vector3.Lerp(s,e,i/(float)steps);
                    var r=Vector3.Lerp(s,e,(i+1f)/steps);
                    foreach(float sign in new[]{-1f,1f})
                    {
                        var outwards=right*sign;
                        var bank=outwards*(width*.5f);
                        var p=(l+r)*.5f+bank;
                        a.Cube(p-outwards*.4f, V(.8f,.035f,len/steps+.008f),rot,Dye(grass,Rand(-.12f,.05f)));
                        SlopeGarden(l+bank,r+bank,outwards,i,sign>0,from==haven);
                        float depth=Rand(4,8);
                        a.Rod(p-U*depth,p-U*.17f,.25f,.85f,Dye(stone,Rand(-.3f,.04f)),6);
                        if(i%3==0) a.Rock(p-U*.72f,V(1.8f,.82f,1.3f),grass,i);
                    }
                }
                a.Cube((s+e)*.5f-U*2.2f,V(width-.2f,3.9f,len),rot,stone);
            }
            else
            {
                int planks=CeilToInt(len/.46f);
                for(int j=0;j<planks;j++)
                {
                    var p=Vector3.Lerp(s,e,(j+.5f)/planks);
                    var color=Dye(C("c68555"),Rand(-.08f,.13f));
                    a.Cube(p-U*.022f,V(width+Rand(.05f,.24f),.092f,len/planks-.018f),rot,color);
                    if(j%3==0)
                    {
                        a.Cube(p-.26f*U,V(width+.66f,.28f,.23f),rot,timber);
                        a.Cube(p+right*Rand(-1,1)+.027f*U,V(Rand(.5f,1.3f),.006f,.04f),rot,Dye(color,.29f));
                    }
                }
            }
            foreach(float sign in new[]{-1f,1f})
            {
                var offset=right*((width*.5f-.13f)*sign);
                var low=s+offset;var high=e+offset;
                a.Cube((low+high)*.5f+U*.075f,V(.19f,.2f,len),rot,timber);
                a.Cube((low+high)*.5f-U*.38f,V(.28f,.29f,len),rot,beam);
                int count=CeilToInt(len/3.45f);
                for(int k=0;k<=count;k++)
                {
                    var post=Vector3.Lerp(low,high,k/(float)count);
                    bool lamp=k==0||k==count;
                    Bollard(post,lamp?1.24f:.98f,lamp);
                    if(k==count) continue;
                    var next=Vector3.Lerp(low,high,(k+1f)/count);
                    var mid=(post+next)*.5f;
                    a.Block(mid+.42f*U,V(.16f,.91f+Abs(next.y-post.y),(Flat(post-next)).magnitude+.04f),Yaw(dir));
                    Cable(post+.9f*U,next+.9f*U,.18f,.044f,paint);
                    Cable(post+.55f*U,next+.55f*U,.1f,.028f,brass);
                    if(k%2==0) Pennant(mid+.72f*U,dir,.33f,sign<0?red:jade);
                    if(!slope)
                    {
                        var bottom=mid-U*(1.15f+.025f*len);
                        a.Beam(post-.29f*U,bottom,.105f,.13f,beam);
                        a.Beam(bottom,next-.29f*U,.105f,.13f,beam);
                    }
                }
            }
        }

        // The path on the two sloping bridges keeps its original walkable
        // crown. A scalloped verge and a rubbed ochre centre follow the
        // actual slope, right to the white flowers on the descending side.
        void WornSand(Vector3 s,Vector3 e,Vector3 right,float width,bool ascending)
        {
            var along=(e-s).normalized;
            var normal=Vector3.Cross(along,right).normalized;
            int rows=CeilToInt(Vector3.Distance(e,s)/.272f);
            var verge=C("84ba53");var green=C("a5bd4b");var mottled=C("c39942");
            var sand=C("e9ae64");var ochre=C("f2c879");var light=C("ffda92");
            float half=width*.5f-.648f;
            var last=new Vector3[11];var now=new Vector3[11];
            var paint0=new Color[11];var paint1=new Color[11];
            float side=ascending?1:-1;
            for(int row=0;row<=rows;row++)
            {
                float f=row/(float)rows;
                var centre=Vector3.Lerp(s,e,f);
                float wave=Sin(f*6.1f)*.193f*side+Sin(row*.28f)*.046f;
                float w=.956f+.106f*Sin(row*.58f+side)+.063f*Sin(4.72f*row);
                float ends=SmoothStep(0,1,Min(f,1-f)*12);
                for(int k=-5;k<=5;k++)
                {
                    int j=Abs(k),m=k+5;
                    float speckle=Sin(row*3.71f+m*15.87f)*.037f+.023f*Cos(row*12.5f+m*4.96f);
                    float span=j>=5?half:j==4?1.42f+speckle:j==3?w+.17f+speckle:
                        j==2?w-.105f+speckle:j==1?w*.58f+speckle:0;
                    float offset=wave*(j==5?0:j==4?.33f:1)+Sign(k)*span;
                    float step=j<=2?.0052f+.009f*Abs(speckle):j==3?.0076f:j==4?.0147f:.0234f;
                    now[m]=centre+right*offset+normal*step;
                    var pigment=j==5?verge:j==4?green:j==3?mottled:j==2?sand:j==1?ochre:Color.Lerp(sand,ochre,.53f);
                    paint1[m]=Color.Lerp(j<4?ochre:green,Dye(pigment,speckle),ends);
                    if(row==0||m==0)continue;
                    a.WashQuad(last[m-1],now[m-1],now[m],last[m],
                        paint0[m-1],paint1[m-1],paint1[m],paint0[m]);
                }
                (last,now)=(now,last);(paint0,paint1)=(paint1,paint0);
                if(row==0||row==rows)continue;
                for(int j=0;j<8;j++)
                {
                    int k=row*37+j*13;
                    float u=Sin(k*1.419f);
                    float sign=j%2==0?1:-1;
                    float clump=.5f+.29f*Cos(.84f*row+sign)+.21f*Sin(4.363f*row+sign);
                    if(j<6 && clump+.33f*Sin(.642f*k)<.256f)continue;
                    float x=j<6?sign*Lerp(w+.036f,half-.021f,Abs(Sin(4.18f*k)))+wave*.38f:u*.886f+wave;
                    var foot=centre+right*x+along*(.124f*Cos(k*.871f));
                    var d=along*(.018f+.013f*Abs(u));
                    var b=right*(.026f+u*.015f);
                    var p=foot+normal*(j<6?.026f:.013f);
                    Color tint=j<6?(j==0?verge:green):j%2==0?light:mottled;
                    a.WashQuad(p-b,p+d,p+b,p-d,tint,Dye(tint,.06f),tint,Dye(tint,-.12f));
                    if(j<6){
                        var colour=Color.Lerp(pine,green,.29f+k%5*.122f);
                        var outward=right*sign;
                        var size=.068f+clump*.05f+Abs(u)*.078f;
                        Tuft(foot-normal*.007f,along+outward*(u*.66f),outward,size,colour);
                        if(k%5==3 && clump>.48f)
                        {
                            var stem=foot+U*size+outward*(size*.26f);
                            var petal=ascending?milk:rose;
                            a.Sail(foot-along*.005f,foot+along*.005f,stem+along*.005f,stem-along*.005f,colour,0,0,.026f,.026f);
                            RidgeBloom(stem,along,outward,.033f+.016f*clump,petal,k,.026f);
                        }
                    }else if(k%3==1){
                        var chip=foot+normal*.0147f;
                        var peak=chip+normal*(.018f+.014f*Abs(u));
                        var colour=Color.Lerp(stone,ochre,.71f);
                        var rim=Color.Lerp(stone,sand,.54f);
                        a.Tri(chip-b*2,chip+d*2,peak,rim);
                        a.Tri(chip+d*2,chip+b*2,peak,colour);
                        a.Tri(chip+b*2,chip-d,peak,light);
                        a.Tri(chip-d,chip-b*2,peak,colour);
                    }
                }
            }
        }


        // Sample along the inclined verge, never on a horizontal scatter disc.
        // Alternating pockets leave the sand and the lantern rope unobstructed.
        void SlopeGarden(Vector3 l,Vector3 r,Vector3 outward,int i,bool right,bool climbing)
        {
            int phase=i+(right?0:2);
            bool blooms=phase%3==1;
            var flower=climbing?(phase%9==4?milk:rose):(phase%9==1?rose:paint);
            var along=Flat(r-l).normalized;
            for(int j=0;j<3;j++)
            {
                int k=(phase*5+j*7)%11;
                float t=.139f+j*.312f+.009f*k;
                var foot=Vector3.Lerp(l,r,t)-outward*(.293f+.025f*k)+.008f*U;
                var color=Color.Lerp(pine,grass,.16f+k*.061f);
                Tuft(foot,along,outward,.163f+.013f*k,color);
                if(!blooms) continue;
                var head=foot+U*(.226f+.017f*k)+along*(.034f*(j-1));
                var edge=along*.009f;
                a.Sail(foot-edge,foot+edge,head+edge,head-edge,pine,0,0,.045f,.045f);
                var joint=Vector3.Lerp(foot,head,.32f);
                var reach=(j==1?-along:along)*.12f-outward*.077f;
                var point=joint+reach+U*.093f;
                var fold=joint+.59f*reach+U*.084f;
                var width=Vector3.Cross(U,reach)*.32f;
                a.Sail(joint,fold-width-U*.031f,point,fold,color,.0144f,.029f,.042f,.03f);
                a.Sail(joint,fold,point,fold+width-U*.027f,
                    Color.Lerp(color,grass,.43f),.0144f,.03f,.042f,.029f);
                RidgeBloom(head,along,outward,.078f+.004f*k,flower,k,.045f);
            }
        }

        // A cupped corolla. The base, throat and outer lips share the
        // stalk's wind displacement, including the small flowers by the path.
        void RidgeBloom(Vector3 head,Vector3 along,Vector3 outward,float radius,
            Color dye,int seed,float bend)
        {
            var n=(U*(1.17f+.45f*Sin(seed))-outward+along*(Cos(seed)*.314f)).normalized;
            var axis=Vector3.Cross(n,outward).normalized;
            var across=Vector3.Cross(n,axis);
            var shade=Color.Lerp(dye,rose,.29f);
            for(int b=0;b<5;b++)
            {
                float angle=seed*1.813f+b*1.25663706f;
                var v=radius*(axis*Cos(angle)+across*Sin(angle));
                var side=radius*(across*Cos(angle)-axis*Sin(angle));
                var basePt=head+.563f*v+.089f*radius*n;
                var l=basePt-.341f*side;
                var r=basePt+.341f*side;
                var tip=head+v*(.91f+.076f*Sin(seed+3.1f*b))+radius*.306f*n;
                var fold=head+.715f*v+radius*.115f*n;
                a.Sail(head,l,fold,r,shade,bend,bend,bend,bend);
                a.Sail(l,tip-.244f*side,tip+v*.072f,fold,dye,bend,bend,bend,bend);
                a.Sail(fold,tip+v*.072f,tip+.241f*side,r,Color.Lerp(dye,milk,.27f),bend,bend,bend,bend);
            }
            var center=head+.113f*radius*n;
            var u=axis*(radius*.273f);
            var v0=across*(radius*.273f);
            a.Sail(center-u,center-v0,center+u,center+v0,gold,bend,bend,bend,bend);
            var dot=center+n*(.023f*radius);
            a.Sail(dot-u*.62f,dot-v0*.62f,dot+u*.62f,dot+v0*.62f,brass,bend,bend,bend,bend);
        }

        void Tuft(Vector3 foot,Vector3 tangent,Vector3 outwards,float height,Color leaf)
        {
            var bend=V(.29f,0,.11f)*height;
            for(int j=-1;j<=1;j++)
            {
                var p=foot+tangent*(j*.019f);
                var tip=p+bend+height*(U*(j==0?1:.76f)+tangent*(j*.43f)+outwards*(j==0?.29f:-.19f));
                var mid=Vector3.Lerp(p,tip,.51f)+U*(.121f*height);
                var rib=(outwards+tangent*(.43f*j))*(.108f*height);
                a.Sail(p,mid-rib,tip,mid+rib,j==0?Color.Lerp(leaf,gold,.24f):leaf,0,.016f,.063f,.016f);
            }
        }

        void Bollard(Vector3 p,float h,bool lamp)
        {
            a.Rod(p-U*.1f,p+U*h,.115f,.093f,timber,6);
            a.Rod(p+U*.07f,p+U*.22f,.155f,.132f,jade,6);
            a.Rod(p+U*(h-.12f),p+U*h,.132f,.16f,brass,6);
            if(!lamp) return;
            a.Rod(p+U*h,p+U*(h+.24f),.115f,.14f,paint,6);
            a.Rod(p+U*(h+.24f),p+U*(h+.36f),.19f,.045f,jade,6);
            a.Glow(p+U*(h+.15f),.32f,gold);
        }

        void Meadow(Cay c)
        {
            // A deliberately empty duel floor, dense flower banks at the entry,
            // and a warm grassy lee at the post house.
            bool duel=c==web||c==guard;
            int groups=duel?8:c==quay?44:29;
            for(int i=0;i<groups;i++)
            {
                var d=D(i*137.508f);
                float r=c.r*(duel?.88f:Rand(.43f,.94f));
                var p=c.p+d*r;
                if(c==arch&&p.z>72.79f&&Abs(p.x+13.5f)<2.9f)continue;
                // Do not sprout rocks through the floors or the porch steps.
                if(c==haven && (p-haven.At(-6,1.9f)).sqrMagnitude<13.69f ||
                   c==dairy && (p-dairy.At(6.7f,1.1f)).sqrMagnitude<13.69f) continue;
                bool clear=true;
                foreach(var route in c.exits)
                    if(Vector3.Dot(route,d)>0 && Vector3.Cross(route,d).magnitude*r < 2.95f) clear=false;
                foreach(var s in w.spots)
                    if((s.pos-p).sqrMagnitude<3 || (s.target-p).sqrMagnitude<3) clear=false;
                if(!clear) continue;
                var leaf=c==haven?straw:i%2==1?pine:C("79b54a");
                var petal=i%5==0?gold:i%3==0?milk:rose;
                a.Grass(p,.7f,12,leaf,107+i);
                a.Flowers(p,.53f,i%3+4,petal,i+86);
                if(!duel && i%3==1) Wildflowers(p,petal,c==haven?straw:grass);
                if(i%4==0 && r>c.r*.68f)
                {
                    a.Rock(p-U*.05f,V(1.22f,.46f,.77f),stone,i);
                    a.Rock(p+.3f*X,V(.52f,.32f,.47f),chalk,i+1);
                    a.Grass(p+Z*.44f,.38f,6,grass,i);
                }
            }
            if(c==quay)
            {
                Wildflowers(c.At(-3.21f,1.46f),rose,grass);
                Wildflowers(c.At(-2.96f,7.39f),milk,grass);
                Wildflowers(c.At(-5.66f,5.82f),rose,grass);
                Wildflowers(c.At(3.17f,7.92f),rose,grass);
            }
        }

        // Broad, individually folded leaves lift the flowers out of the flat
        // turf. Small wind weights leave their roots fixed on the island.
        void Wildflowers(Vector3 p,Color petals,Color leaf)
        {
            for(int j=0;j<17;j++)
            {
                var d=D(j*137.508f);
                var side=Vector3.Cross(U,d);
                var basePt=p+d*(.56f*Abs(Cos(j*2.3f)));
                var tip=basePt+U*(.19f+.18f*Abs(Sin(j*2.16f)))+d*.28f;
                var spine=Vector3.Lerp(basePt,tip,.72f)+.056f*U;
                var wing=side*(j%3==0?.13f:.082f);
                var color=Color.Lerp(pine,leaf,.33f+.51f*Abs(Cos(j)));
                a.Sail(basePt,spine-wing,tip,spine+wing,color,0,.035f,.062f,.035f);
                if(j%3!=1) continue;
                var bloom=tip+.14f*U;
                a.Sail(basePt-.009f*X,basePt+.009f*X,bloom+.009f*X,bloom-.009f*X,pine,0,0,.065f,.065f);
                var normal=(U*.66f+d).normalized;
                var up=Vector3.Cross(side,normal);
                for(int i=0;i<5;i++)
                {
                    float angle=i*PI*.4f;
                    var v=up*Sin(angle)+side*Cos(angle);
                    var wisp=Vector3.Cross(normal,v)*.055f;
                    var outer=bloom+v*.148f+normal*.027f;
                    var mid=bloom+v*.086f;
                    a.Sail(bloom,mid-wisp,outer,mid+wisp,j%2==0?petals:milk,.065f,.065f,.065f,.065f);
                }
                var center=bloom+.016f*normal;
                a.Sail(center-.043f*side,center+.043f*up,center+.043f*side,center-.043f*up,
                    brass,.065f,.065f,.065f,.065f);
            }
        }

        // Shallow turf over a fractured lip. The inner edge dies into
        // the island, the existing vine roots start inside its front face.
        void CliffSod(Vector3 p,Vector3 d,Vector3 side,Color turf,int index)
        {
            var lip=p+U*.169f+d*(index%2==0?.37f:.25f);
            var back=p-d*.42f+U*.043f;
            var heel=p+d*.148f-U*.48f;
            for(int sign=-1;sign<=1;sign+=2)
            {
                var wing=sign*side;
                var corner=p+wing*.548f+d*.119f+U*.091f;
                var root=back+wing*.54f;
                var toe=p+wing*.418f-U*.294f;
                var bright=Color.Lerp(turf,gold,sign<0?.09f:.24f);
                var face=Color.Lerp(stone,pine,sign<0?.32f:.14f);
                if(sign>0)
                {
                    a.WashQuad(back,lip,corner,root,pine,bright,turf,turf);
                    a.WashQuad(lip,heel,toe,corner,bright,face,face,turf);
                    a.Tri(root,corner,toe,face);
                    a.WashQuad(back,root,toe,heel,face,face,face,stone);
                }
                else
                {
                    a.WashQuad(back,root,corner,lip,pine,turf,turf,bright);
                    a.WashQuad(lip,corner,toe,heel,bright,turf,face,face);
                    a.Tri(root,toe,corner,face);
                    a.WashQuad(back,heel,toe,root,face,stone,face,face);
                }
                Tuft(Vector3.Lerp(lip,corner,.47f)-U*.03f,side,d,sign>0?.36f:.215f,turf);
            }
        }

        void HangingGardens(Cay c,Vector3[] edge)
        {
            for(int i=1;i<edge.Length;i+=3)
            {
                var d=(edge[i]-c.p).normalized;
                if(c.exits.Exists(dir=>Vector3.Dot(d,dir)>.925f)) continue;
                var side=Vector3.Cross(U,d);
                var p=edge[i]+d*.06f-U*.09f;
                if(c==arch&&p.z>73.45f&&Abs(p.x+13.5f)<2.81f)continue;
                if(c==ledge) CliffSod(p,d,side,c.turf,i);
                else a.Ball(p,V(.67f,.24f,.59f),Dye(c.turf,-.08f),6);
                for(int j=-1;j<=1;j++)
                {
                    float length=1.44f+.99f*Sin(i+j*1.28f);
                    var start=p+j*side*.28f;
                    var basePt=start-U*length+d*.32f;
                    a.Sail(start-side*.128f,start+side*.128f,basePt+side*.018f,basePt-side*.018f,
                        j==0?pine:C("659e54"),0,0,.15f,.15f);
                    for(int k=0;k<4;k++)
                    {
                        var pt=Vector3.Lerp(start,basePt,.18f+.19f*k);
                        var leaf=pt+(k%2==0?1:-1)*side*.23f+d*.12f-U*.23f;
                        a.Sail(pt,pt+side*.11f-U*.14f,leaf,pt-side*.09f-U*.06f,
                            k%2==0?grass:pine,.045f,.07f,.12f,.07f);
                    }
                }
            }
        }
    }
}
