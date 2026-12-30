using UnityEngine;

namespace Milk.Tide
{
    public static partial class CityGarden
    {
        // The eight low rail colliders leave the camera above the rails free to
        // cross the shaft. Keep these bounds optical only, in the same world
        // coordinates as the lathed shaft and the five raised gold collars.
        internal static float GardenEye(Vector3 focus,Vector3 axis,float distance,float pad)
        {
            if(focus.z+distance>86)distance=Garden.CourtEye(focus,axis,distance,pad);
            float x=focus.x,z=focus.z-30f;
            float squared=x*x+z*z;
            // Lower folded petals dip to 4.57 m at the tips. Never let a
            // steep orbit from below put the eye on top of their opaque backs.
            if(axis.y>.001f&&focus.y<4.56f)
            {
                float ceiling=Mathf.Max(.58f,(4.56f-pad-focus.y)/axis.y-.105f);
                float dx=x+axis.x*ceiling,dz=z+axis.z*ceiling;
                if(ceiling<distance&&dx*dx+dz*dz<8.05f*8.05f)distance=ceiling;
            }
            if(squared>(distance+1.4f)*(distance+1.4f))return distance;
            float slope=axis.x*axis.x+axis.z*axis.z;
            float dot=x*axis.x+z*axis.z;
            float nearest=distance;
            for(int i=-1;i<5;i++)
            {
                float bottom=i<0?.35f:.65f+i*.96f;
                float top=i<0?5.55f:bottom+.24f;
                float radius=(i<0?.62f:.54f+i*.11f)+pad;
                float enter=0f,leave=nearest+.105f;
                if(slope>1e-7f)
                {
                    float discriminant=dot*dot-slope*(squared-radius*radius);
                    if(discriminant<0)continue;
                    float root=Mathf.Sqrt(discriminant);
                    enter=Mathf.Max(enter,(-dot-root)/slope);
                    leave=Mathf.Min(leave,(-dot+root)/slope);
                }
                else if(squared>radius*radius)continue;
                if(Mathf.Abs(axis.y)>1e-6f)
                {
                    float a=(bottom-pad-focus.y)/axis.y,b=(top+pad-focus.y)/axis.y;
                    enter=Mathf.Max(enter,Mathf.Min(a,b));leave=Mathf.Min(leave,Mathf.Max(a,b));
                }
                else if(focus.y<bottom-pad||focus.y>top+pad)continue;
                if(enter<=leave)nearest=Mathf.Min(nearest,Mathf.Max(.58f,enter-.105f));
            }
            return nearest;
        }

        sealed partial class Garden
        {
            const float Turn=2*Mathf.PI;

            // One profile segment of a lathed surface, from lower to upper rim.
            // With equal heights and a smaller top radius this is a flat inlay.
            void Band(Vector3 p,float bottom,float top,float height,Color c,int n=32)
            {
                for(int i=0;i<n;i++)
                {
                    var f=Ray(Turn*i/n);
                    var g=Ray(Turn*(i+1)/n);
                    a.Quad(p+f*bottom,p+g*bottom,p+g*top+U*height,p+f*top+U*height,c);
                }
            }

            void Disk(Vector3 center,float radius,Color c,int n=16)
            {
                for(int i=0;i<n;i++)
                    a.Tri(center,center+Ray(Turn*i/n)*radius,center+Ray(Turn*(i+1)/n)*radius,c);
            }

            void Compass(Vector3 p,float radius,Color outline,Color fill,int n=8)
            {
                p+=.018f*U;
                Band(p,radius,.945f*radius,0,outline,24);
                Band(p,.91f*radius,.885f*radius,0,fill,24);
                for(int i=0;i<n;i++)
                {
                    Vector3 f=Ray(i*Turn/n)*radius;
                    Vector3 h=Vector3.Cross(U,f)*(.93f/n);
                    Vector3 root=p+f*.21f, tip=p+f*(i%2==0?.85f:.68f);
                    a.Tri(root,tip,p+f*.48f+h,outline);
                    a.Tri(root,p+f*.48f-h,tip,fill);
                }
                Disk(p,.16f*radius,fill);
                Disk(p+.006f*U,.1f*radius,outline);
            }

            void Pavilion()
            {
                Vector3 center=V(0,0,Iris);
                const int n=32;
                const float inner=2.65f, outer=8.5f;
                Band(center-1.3f*U,8.15f,outer,1.3f,shadow);
                Band(center-.28f*U,outer,outer+.03f,.28f,gold);
                Band(center,outer,inner,0,chalk);
                Band(center,inner,inner,-1.3f,tile);
                Band(center+.01f*U,8.32f,8.04f,0,slate);
                Band(center+.01f*U,7.94f,7.83f,0,orange);
                Band(center+.01f*U,4.05f,3.87f,0,blue);
                Band(center+.01f*U,3.8f,3.32f,0,glass);
                Band(center+.01f*U,3.25f,2.77f,0,gold);
                // One solid box under each stone sector. Adjacent boxes meet
                // exactly at the outer vertices and overlap by the open oculus.
                float c=Mathf.Cos(Mathf.PI/n);
                for(int i=0;i<n;i++)
                {
                    var f=Ray(Turn*(i+.5f)/n);
                    float yaw=(i+.5f)*360/n;
                    a.Walk(center+f*((inner+outer)*.5f*c)-U*.28f,
                        V(2*outer*Mathf.Sin(Mathf.PI/n),.56f,(outer-inner)*c),Quaternion.Euler(0,yaw,0));
                    var cap=center+f*inner;
                    a.Beam(cap+.36f*U-.27f*Vector3.Cross(U,f),cap+.36f*U+.27f*Vector3.Cross(U,f),.18f,.14f,honey);
                    if(i%2==0) a.Rod(cap,cap+.36f*U,.12f,.08f,blue,5);
                    if(i%4==0) a.Block(center+Ray(Turn*i/n)*1.25f+.25f*U,V(2.04f,1,2.75f),360*i/n);
                    var tip=center+f*7.72f+U*.014f;
                    var root=center+f*6.3f+U*.014f;
                    var side=Vector3.Cross(U,f);
                    a.Quad(root,tip-f*.52f-side*.17f,tip,tip-f*.52f+side*.17f,i%2==0?blue:honey);
                }

                // Slender paired shafts leave the four arrival axes clear.
                Vector3 crown=center+5.55f*U;
                for(int i=0;i<8;i++)
                {
                    Vector3 f=Ray((i+.5f)*Turn/8);
                    Vector3 side=Vector3.Cross(U,f);
                    Vector3 foot=center+7.32f*f;
                    Column(foot,5.55f,.28f,plaster);
                    a.Block(foot+2.8f*U,V(.72f,5.6f,.72f));
                    for(int s=-1;s<=1;s+=2)
                    {
                        var elbow=foot+4.6f*U+s*.75f*side;
                        a.Beam(foot+2.85f*U,elbow,.13f,.16f,gold);
                        a.Beam(elbow,crown+7.35f*Ray((i+(s+1)*.5f)*Turn/8),.12f,.15f,honey);
                    }
                    Pendant(foot+U*5.4f+f*.75f,1.65f);
                    a.Beam(foot+U*5.4f,foot+U*5.4f+f*.75f,.12f,.12f,wood);
                    Petal(crown,f,8.6f,3.35f,2.0f,peach,pink);
                    Petal(crown-.24f*U,Ray(i*Turn/8),7.75f,2.7f,-.74f,glass,blue);
                    Petal(crown+.18f*U,Ray((i+.1f)*Turn/8),5.4f,1.9f,4.6f,light,orange);
                    Petal(center-.32f*U,f,2.45f,.83f,1.55f,mint,glass);
                }
                Band(crown-.36f*U,7.48f,7.5f,.26f,tile);
                Band(crown-.11f*U,7.52f,7.52f,.14f,honey);
                Band(crown+.01f*U,7.52f,6.91f,0,chalk);
                Band(crown+.01f*U,6.91f,6.91f,-.37f,blue);
                Band(crown-.36f*U,6.91f,7.48f,0,honey);
                a.Rod(center-.95f*U,center+.35f*U,.87f,.41f,tile);
                a.Rod(center+.35f*U,crown,.33f,.62f,glass);
                for(int i=0;i<5;i++)
                {
                    var p=center+U*(.65f+i*.96f);
                    a.Rod(p,p+.24f*U,.4f+i*.083f,.54f+i*.11f,honey,12);
                    a.Glow(p+.2f*U,1.25f,mint);
                }
                a.Rod(crown,crown+6.4f*U,.43f,.07f,gold);
                a.Ball(crown+4.1f*U,V(1.42f,1.87f,1.42f),light,12);
                a.Glow(crown+4.5f*U,3.1f,honey);
                Star(crown+6.2f*U,1.25f);
                // Two tilted brass rings frame the central lamp from the entrance.
                for(int s=-1;s<=1;s+=2)
                {
                    Vector3 span=R*2.26f+s*F*.92f;
                    var eye=crown+U*4.42f;
                    var previous=eye+2.66f*U;
                    for(int j=1;j<=24;j++)
                    {
                        float t=Turn*j/24;
                        var q=eye+span*Mathf.Sin(t)+U*2.66f*Mathf.Cos(t);
                        a.Beam(previous,q,.096f,.085f,s<0?honey:gold);
                        if(j%6==3) a.Ball(q,V(.13f,.24f,.13f),mint,6);
                        previous=q;
                    }
                }
                // Fasten twelve glass drops to the underside of the brass eave.
                // Three sockets per quadrant sit between the folded petals and
                // clear of the column capitals and the approaches to the oculus.
                for(int quadrant=0;quadrant<4;quadrant++)
                {
                    float angle=quadrant*90f;
                    EaveDrop(crown,angle+15);
                    EaveDrop(crown,angle+30);
                    EaveDrop(crown,angle+60);
                }
                Compass(V(27.5f,0,45),2.34f,tile,honey);
                Compass(V(24.7f,High,45),1.2f,blue,gold);
            }

            void EaveDrop(Vector3 crown,float angle)
            {
                float heading=angle*Mathf.Deg2Rad;
                var socket=crown+7.055f*Ray(heading)-.352f*U;
                var collar=socket-.13f*U;
                var shoulder=socket-.392f*U;
                var belt=shoulder-.04f*U;
                var point=belt-.28f*U;
                const int sides=4;
                for(int i=0;i<sides;i++)
                {
                    var left=Ray(heading+(i+.5f)*Turn/sides);
                    var right=Ray(heading+(i+1.5f)*Turn/sides);
                    var throatLeft=collar+left*.055f;
                    var throatRight=collar+right*.055f;
                    var topLeft=shoulder+left*.18f;
                    var topRight=shoulder+right*.18f;
                    var trimLeft=belt+left*.17f;
                    var trimRight=belt+right*.17f;
                    bool bright=i%2==0;
                    a.Quad(throatLeft,throatRight,socket+right*.115f,socket+left*.115f,bright?honey:gold);
                    a.Quad(topLeft,topRight,throatRight,throatLeft,bright?light:Color.Lerp(honey,pearl,.58f));
                    a.Quad(trimLeft,trimRight,topRight,topLeft,bright?honey:gold);
                    a.Tri(point,trimRight,trimLeft,bright?glass:Color.Lerp(glass,blue,.43f));
                }
                a.Glow(belt,.34f,mint);
            }

            // Folded, two-sided petals with a pale centre vein and turned tip.
            // The lower corolla hangs down, so it also reads from the boats.
            void Petal(Vector3 p,Vector3 f,float length,float width,float rise,Color lit,Color dark)
            {
                Vector3 h=Vector3.Cross(U,f);
                Vector3 prev=p, left=p, right=p;
                for(int i=1;i<=6;i++)
                {
                    float t=i/6f;
                    float arc=Mathf.Sin(Mathf.PI*t);
                    float r=width*(.05f+.95f*arc)*(.65f+.55f*t);
                    Vector3 cur=p+f*(t*length)+h*(arc*.16f*width)+U*(rise*t*t+width*.28f*arc);
                    Vector3 l=cur-r*h+U*(r*.19f), q=cur+r*h+U*(r*.19f);
                    Color upper=Color.Lerp(lit,dark,t*.83f);
                    Color under=Color.Lerp(dark,lit,t*.72f);
                    a.Quad(prev,left,l,cur,upper);
                    a.Quad(prev,cur,q,right,Color.Lerp(upper,light,.22f));
                    a.Quad(cur,l,left,prev,under);
                    a.Quad(right,q,cur,prev,Color.Lerp(under,dark,.35f));
                    if(length>4)
                    {
                        a.Beam(prev,cur,.058f,.058f,honey);
                        a.Beam(left,l,.05f,.05f,light);
                        a.Beam(right,q,.05f,.05f,light);
                    }
                    prev=cur; left=l; right=q;
                }
                if(length>4) a.Ball(prev,V(.11f,.19f,.11f),honey,6);
            }

            void Arena()
            {
                var center=V(0,0,Court);
                const int n=24;
                const float radius=15.5f;
                Disk(center,radius,stone,n);
                Band(center-1.6f*U,15,radius,1.6f,shadow,n);
                Band(center-.3f*U,radius,radius+.07f,.3f,gold,n);
                Band(center+.007f*U,radius,13.8f,0,slate,n);
                Band(center+.01f*U,14.65f,14.43f,0,honey,n);
                Band(center+.01f*U,13.5f,13.35f,0,pearl,n);
                Compass(center,11.6f,pearl,Color.Lerp(orange,stone,.74f),12);
                for(int i=0;i<n;i++)
                {
                    Vector3 f=Ray((i+.5f)*Turn/n);
                    float chord=2*radius*Mathf.Sin(Mathf.PI/n);
                    float depth=radius*Mathf.Cos(Mathf.PI/n);
                    a.Walk(center+f*(.5f*depth)-.28f*U,V(chord,.56f,depth),Quaternion.Euler(0,(i+.5f)*360/n,0));
                    if(i%2==0)
                    {
                        Vector3 foot=center+f*15.03f;
                        if(foot.z<80||Mathf.Abs(foot.z-82)<4) continue;
                        float h=Pick(5.5f,10);
                        Column(foot,h,.67f,plaster);
                        CourtInlay(foot,h);
                        a.Block(foot+U*h*.45f,V(1.4f,h,1.4f));
                        Star(foot+U*h,1.15f);
                    }
                }
            }
        }
    }
}
