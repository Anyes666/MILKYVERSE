using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    public sealed partial class PierGarden
    {
        // 035. The north entrance opens onto the nursery lane. Keep the
        // masonry, collision and baked firelight in one local frame.
        System.Collections.IEnumerable Library()
        {
            var door=G(-34,1.5f);
            Paving(G(-34,2.82f),3.6f,2.75f,5,4,chalk);
            var root=new GameObject("035 · 高窗书屋").transform;
            root.SetParent(w.root,false);
            root.localPosition=door-Z(4.05f);
            root.localRotation=Quaternion.Euler(0,180,0);
            var room=new TideLayout(w.zone,root);
            var art=new TideArt(room,a){LightStudy="Library"};
            foreach(var step in new PierGarden(room,art).BuildLibrary())yield return step;
            art.HearthLight(P(-1.5f,0,-1.59f));
            art.Finish();
        }

        System.Collections.IEnumerable BuildLibrary()
        {
            const float h=5.45f,d=4.05f;
            var stone=C("897767");
            var oak=C("74412e");
            a.Floor(Y(.072f),new Vector2(11.1f,8.42f),.19f,shade);
            for(int i=-11;i<=11;i++)
                for(int j=0;j<3;j++)
                {
                    float start=j==0?-4.19f:-4.19f+2.79f*j+.24f*(i%3);
                    float end=j==2?4.19f:-4.19f+2.79f*(j+1)+.24f*(i%3);
                    a.Box(P(i*.48f,.065f,(start+end)*.5f),P(.472f,.04f,end-start-.014f),Tint(oak,.22f));
                }
            ArchWall(d,stone);
            Solid(P(0,4.51f,-d),P(4.4f,1.14f,.32f),oak);
            Solid(Y(5.1f),P(11,.22f,8.2f),oak);
            for(int j=-2;j<=2;j++)
                a.Box(P(0,4.88f,j*1.83f),P(10.8f,.31f,.24f),bark);
            for(int i=-8;i<=8;i++)
                a.Box(P(.63f*i,4.99f,0),P(.62f,.05f,8),Tint(oak,.16f));
            for(int j=0;j<10;j++)
                for(int i=-5;i<=5;i++)
                {
                    float x=i*.95f+(j%2)*.42f;
                    if(x>1.09f&&x<3.61f)continue;
                    a.Box(P(x,.302f+j*.49f,3.87f),P(.93f,.476f,.11f),Tint(C("a28d75"),.19f));
                }
            foreach(int s in new[]{-1,1})
            {
                Solid(P(s*h,2.54f,0),P(.31f,5.08f,8.34f),stone);
                Solid(P(s*3.86f,2.54f,-d),P(3.32f,5.08f,.32f),C("c3ab89"));
                foreach(float z in new[]{-d,0,d})
                    a.Box(P(s*h,2.51f,z),P(.45f,5.02f,.41f),bark);
                a.Box(P(s*2.24f,2.5f,-d),P(.31f,5,.55f),bark);
                a.Beam(P(s*2.24f,3.16f,-d),P(s*1.33f,4.03f,-d),.14f,.22f,heart);
                Pane(P(s*3.87f,2.37f,-4.22f),-1);
                StoneCourses(P(s*3.86f,0,-4.222f),X(1),Z(-1),3.22f);
                StoneCourses(P(s*5.612f,0,0),Z(1),X(s),8.12f);
                a.Box(P(s*5.619f,3.78f,0),P(.152f,.162f,8.19f),bark);
                foreach(int end in new[]{-1,1})
                {
                    var knee=P(s*5.622f,2.36f,end*3.97f);
                    a.Beam(knee,knee-Z(1.44f*end)+Y(1.43f),.125f,.16f,heart);
                    Runner(knee+P(s*.157f,1.37f,-.26f*end),Z(1),X(s),1.71f,s*end);
                }
                var lamp=P(s*2.29f,2.63f,-4.58f);
                a.Rod(lamp+Y(.77f),lamp+Y(2.18f),.032f,.032f,bark,5);
                Lantern(lamp,1.37f);
                LibraryPanels(s);
                LibraryShelf(s,1.22f);
                LibraryShelf(s,-2.42f);
                Armchair(P(s*3.34f,.086f,-1.27f),s);
            }
            yield return "PierGarden.library-shelves";
            Roof(Vector3.zero,h,d,5.4f,2.88f,C("385e66"),false);
            RoundLight(P(0,6.01f,-4.24f),.72f);
            Fireplace(P(-1.5f,.085f,1.89f),true);
            LibraryWindow(P(2.35f,.085f,3.79f));
            LibraryTable(P(2.35f,.085f,3.14f),true);
            for(int i=0;i<4;i++)
                a.Box(P(.12f,.089f+i*.005f,-1.36f),P(6.36f-i*.21f,.006f,3.01f-i*.21f),
                    i==0?bark:i==2?sand:C("913c32"));
            ReadingRug();
            LibraryTable(P(1.76f,.109f,-1.47f),false);
        }

        void ReadingRug()
        {
            var center=P(.12f,.112f,-1.36f);
            var thread=C("bf7445");
            foreach(int s in new[]{-1,1})
            {
                for(int i=-7;i<=7;i++)
                {
                    var c=center+P(i*.376f,0,s*1.097f);
                    var u=X(.176f);var v=Z(.066f);
                    a.Quad(c-u,c+v,c+u,c-v,i%2==0?thread:sand);
                    var mark=c+Y(.003f);
                    a.Quad(mark-u*.61f,mark+v*.61f,mark+u*.61f,mark-v*.61f,C("913c32"));
                }
                for(int j=-10;j<=10;j++)
                {
                    var c=center+P(s*3.164f,-.015f,j*.133f);
                    var edge=X(.089f);var w=Z(.029f);
                    a.Quad(c-edge-w,c-edge+w,c+edge+w,c+edge-w,j%2==0?thread:brass);
                }
            }
            RoseInlay(center,X(.836f),-Z(.802f),thread,sand);
        }

        void LibraryPanels(int side)
        {
            var wood=C("69382c");
            var board=P(side*3.486f,.671f,-3.869f);
            a.Box(board,P(2.289f,1.183f,.079f),wood);
            a.Box(board+Y(.597f),P(2.344f,.106f,.127f),heart);
            a.Box(board+Y(.653f),P(2.356f,.026f,.139f),sand);
            a.Box(board-Y(.534f),P(2.338f,.131f,.134f),heart);
            for(int j=-1;j<=1;j++)
            {
                var c=board+P(j*.728f,.043f,.042f);
                a.Box(c,P(.638f,.886f,.052f),heart);
                a.Box(c+Z(.024f),P(.554f,.802f,.03f),wood);
                var trim=c+Z(.041f);
                var high=Y(.207f);var wide=X(.155f);
                a.Quad(trim-wide,trim-high,trim+wide,trim+high,C("9b5935"));
                a.Quad(trim-wide*.75f+Z(.003f),trim-high*.75f+Z(.003f),
                    trim+wide*.75f+Z(.003f),trim+high*.75f+Z(.003f),wood);
            }
        }

        void LibraryWindow(Vector3 p)
        {
            // Radial voussoirs frame the opening and tie into the exterior arch.
            // Open tracery looks out on the actual west bank.
            var spring=p+Y(3.08f);
            for(int k=-6;k<=6;k++)
            {
                float t=k*PI/13;
                a.Cube(spring+P(1.045f*Sin(t),1.045f*Cos(t),-.07f),
                    P(.254f,k==0?.48f:.357f,.31f),Quaternion.Euler(0,0,-t*Rad2Deg),Tint(chalk,.28f));
            }
            for(int i=-1;i<=1;i++)
            {
                float height=1.94f+Sqrt(.81f-i*i*.2025f);
                a.Box(p+P(.45f*i,1.13f+height*.5f,-.072f),P(.071f,height,.086f),shade);
            }
            for(int i=1;i<=5;i++)
                a.Box(p+P(0,1.13f+.486f*i,-.077f),P(i==5?1.51f:1.8f,.069f,.088f),shade);
            foreach(int s in new[]{-1,1})
            {
                for(int i=0;i<4;i++)
                    a.Box(p+P(s*1.04f,1.373f+i*.487f,-.071f),P(.35f,.476f,.31f),Tint(chalk,.28f));
                var lamp=p+P(s*1.52f,2.29f,-.51f);
                a.Beam(lamp,lamp+Z(.59f),.087f,.083f,bark);
                Lantern(lamp,1.05f);
            }
            a.Box(p+P(0,1.08f,-.1f),P(2.63f,.15f,.48f),chalk);
            // Open metalwork keeps a view through the upper lights.
            var hub=spring-Z(.147f);
            a.Rod(hub,hub-Z(.044f),.195f,.184f,brass,12);
            a.Rod(hub-Z(.043f),hub-Z(.059f),.153f,.147f,teal,12);
            RoseInlay(hub-Z(.062f),X(.13f),-Y(.136f),sand,ivory);
            foreach(int s in new[]{-1,1})
            {
                var high=hub+Y(.761f);var low=hub-Y(.728f);
                a.Beam(hub+X(.649f*s),high,.033f,.032f,brass);
                a.Beam(hub+X(.649f*s),low,.033f,.032f,brass);
                for(int i=0;i<3;i++)
                {
                    var point=hub+P(.45f*s,i*.486f-.976f,.016f);
                    var u=X(.054f);var v=Y(.084f);
                    a.Quad(point-u,point+v,point+u,point-v,brass);
                }
            }
            a.Glow(p+P(0,2.6f,-.21f),.71f,C("a5e0ff"));
        }

        void LibraryShelf(int s,float z)
        {
            var p=P(s*4.91f,.085f,z);
            var covers=new[]{C("913e34"),C("295757"),C("56693e"),C("b37737"),C("613849"),C("33415a")};
            a.Block(p+Y(1.94f),P(.94f,3.88f,2.61f));
            a.Box(p+P(s*.31f,1.94f,0),P(.1f,3.88f,2.55f),C("432b29"));
            foreach(int edge in new[]{-1,1})
                a.Box(p+P(0,1.94f,edge*1.22f),P(.83f,3.88f,.13f),bark);
            for(int row=0;row<=6;row++)
            {
                var plank=p+Y(.14f+.606f*row);
                a.Box(plank,P(.93f,.11f,2.61f),heart);
                ShelfEdge(plank-X(s*.465f),Z(s),X(-s),1.286f,row);
                if(row==6)break;
                int bay=(s>0?2:0)+(z>0?1:0);
                int motif=(row+bay*2)%6;
                int end=motif==1?-1:motif==4?1:0;
                if(end!=0)
                {
                    var place=plank+P(-s*.117f,.055f,end*.773f);
                    if((row+bay)%2==0)AtlasStand(place,X(-s),C("225468"));
                    else for(int k=0;k<3;k++)
                        FlatBook(place+Y(k*.135f),covers[(bay+k+row)%covers.Length],s*90+4*k-5,k==2);
                }
                int serial=0;
                float lean=0;
                // Keep the original draws even at gaps. A shelf must never
                // change the random stream used by the rest of the garden.
                for(float u=-1.15f;u<1.01f;)
                {
                    float width=Min(R(.13f,.245f),1.15f-u),height=R(.32f,.49f);
                    var book=plank+P(-s*R(.107f,.185f),.055f,u+width*.5f);
                    var cover=Tint(covers[rng.Next(covers.Length)]);
                    var label=rng.Next(3)==0?ivory:brass;
                    bool pulled=row==2&&z>0&&u< -1.05f;
                    bool reserved=end<0?u<-.39f:end>0&&u+width>.39f;
                    if(end==0 && serial==2+motif%3)lean=-s*(width+.025f);
                    else if(!reserved)
                    {
                        int pattern=serial+row*7+bay*3;
                        if(serial>=5&&serial<=7)
                        {
                            cover=Color.Lerp(covers[(row+bay)%6],cover,.16f);
                            pattern=motif+bay;
                            height=Lerp(height,.434f,.91f);
                        }
                        if(lean!=0)height=Min(.379f,height);
                        Binding(book-X(s*(pulled?.13f:0)),X(-s),.41f,width,height,cover,label,pulled,pattern,lean);
                        lean=0;
                    }
                    serial++;
                    u+=width+.013f;
                }
            }
            ShelfCrest(p,X(-s),1.288f,3.894f,true);
            a.Joinery(p+Y(3.91f),P(1.05f,.181f,2.76f),.077f,bark,Quaternion.identity);
        }

        void Armchair(Vector3 p,int s)
        {
            var fabric=C("a22e2b");
            a.Block(p+Y(.78f),P(1.43f,1.56f,1.59f));
            foreach(int edge in new[]{-1,1})
            {
                foreach(int i in new[]{-1,1})
                    a.Box(p+P(i*.52f,.18f,edge*.63f),P(.144f,.36f,.144f),bark);
                a.Joinery(p+P(0,.72f,edge*.64f),P(1.36f,.63f,.31f),.139f,fabric,Quaternion.identity);
            }
            a.Joinery(p+Y(.39f),P(1.34f,.32f,1.49f),.11f,C("692931"),Quaternion.identity);
            a.Joinery(p+Y(.613f),P(1.29f,.29f,1.08f),.14f,red,Quaternion.identity);
            a.Joinery(p+P(s*.548f,1.06f,0),P(.34f,1.22f,1.46f),.141f,fabric,Quaternion.Euler(0,0,-s*7));
            // The back panel and its stitched diamonds use the same seven-degree
            // rake as the chair, so each brass tack sits on the upholstered face.
            var tilt=Quaternion.Euler(0,0,-s*7);
            var front=tilt*X(-s);var up=tilt*Y(1);var axis=Z(s);
            var panel=p+P(s*.548f,1.06f,0)+front*.174f;
            var oxblood=C("78232c");var thread=C("db8150");
            for(int i=-1;i<=1;i++)
            {
                var stud=panel+axis*(i*.348f)+up*.144f;
                foreach(int k in new[]{-1,1})
                    foreach(int j in new[]{-1,1})
                    {
                        var u=axis*(k*.17f);var v=up*(j*.212f);
                        var c=stud+u;var d=stud+v;
                        var width=(u+v)*.03f;
                        if(k==j)a.Quad(c-width,c+width,d+width,d-width,oxblood);
                        else a.Quad(d-width,d+width,c+width,c-width,oxblood);
                    }
                a.Rod(stud,stud+front*.015f,.051f,.045f,oxblood,7);
                a.Ball(stud+front*.023f,P(.03f,.033f,.033f),brass,6);
            }
            foreach(int edge in new[]{-1,1})
            {
                var arm=p+P(-s*.683f,.718f,edge*.64f);
                var roll=arm+Y(.246f);
                a.Rod(roll,roll+X(s*1.127f),.161f,.164f,fabric,10);
                a.Rod(roll,roll+X(-s*.026f),.163f,.159f,thread,12);
                a.Rod(roll-X(s*.026f),roll-X(s*.051f),.142f,.129f,oxblood,12);
                RoseInlay(roll-X(s*.053f),axis*.095f,Y(.095f),thread,brass);
                var line=arm-Y(.154f);
                for(int i=0;i<3;i++)
                {
                    var rivet=line+Y(i*.104f);
                    a.Rod(rivet,rivet-X(s*.016f),.021f,.019f,brass,6);
                }
                var foot=p+P(-s*.52f,.144f,edge*.63f);
                a.Box(foot,P(.163f,.041f,.159f),brass);
            }
            var cord=panel+up*.421f;
            a.Quad(cord-axis*.564f,cord+axis*.564f,cord+axis*.564f+up*.014f,cord-axis*.564f+up*.014f,thread);
            var welt=p+P(-s*.649f,.612f,0);
            a.Quad(welt-axis*.4f,welt+axis*.4f,welt+axis*.4f+Y(.019f),welt-axis*.4f+Y(.019f),thread);
        }

        void LibraryTable(Vector3 p,bool desk)
        {
            float h=desk?.98f:.64f,half=desk?1.26f:.79f;
            a.Block(p+Y(h*.5f),P(half*2,h,1.06f));
            foreach(int i in new[]{-1,1})
                foreach(int j in new[]{-1,1})
                    a.Box(p+P(i*(half-.135f),h*.5f,j*.384f),P(.142f,h,.142f),bark);
            a.Joinery(p+Y(h-.081f),P(half*2,.162f,1.06f),.088f,heart,Quaternion.identity);
            Drawer(p,half,h);
            Pages(p+Y(h),true);
            var jar=p+P(-half*.763f,h,.26f);
            if(desk)jar+=P(.34f,0,.041f);
            a.Rod(jar,jar+Y(.145f),.101f,.073f,teal,8);
            a.Rod(jar+Y(.145f),jar+Y(.184f),.079f,.073f,brass,8);
            var nib=jar+Y(.117f);
            var tip=nib+P(-.147f,.419f,.087f);
            a.Rod(nib,tip,.016f,.009f,sand,5);
            var mid=Vector3.Lerp(nib,tip,.72f);
            a.Sail(Vector3.Lerp(nib,tip,.32f),mid-X(.056f),tip,mid+X(.068f),ivory,0,0,0,0);
            if(!desk)return;
            Lantern(p+P(-.9f,h,.06f),.86f);
            for(int k=0;k<3;k++)FlatBook(p+P(.853f,h+k*.136f,.08f),k==1?teal:red,k*9-5,k==2);
        }
    }
}
