using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class HillMarket
    {
        static Vector3 Dir(float angle)=>P(Cos(angle),0,Sin(angle));
        // #012. Two rubbed granite risers turning into the wall side veranda.
        // Fully walkable end to end, with its real plank seams and bronze pegs.
        void Veranda()
        {
            var q=G(10,-75.14f);
            for(int k=0;k<3;k++){
                float width=3.36f+.139f*k;
                var front=q-Z*(.49f+.45f*k);
                var edge=front+Y(.405f-.135f*k);
                var shade=Dust(Pergola,Sand,.22f+.12f*k);
                for(int j=0;j<3;j++){
                    var p=edge+X*(width/3*(j-1))+Z*.224f;
                    art.Joinery(p-Y(.082f),P(width/3-.018f,.16f,.455f),.024f,
                        Dust(shade,Ivory,.16f*Wave(j+6*k)),Quaternion.identity);
                    art.Beam(p-X*(width/6-.035f)-Z*.222f-Y(.047f),
                        p+X*(width/6-.035f)-Z*.222f-Y(.047f),.011f,.013f,Dust(Ivory,Rock,.4f));
                }
                art.Walk(edge+Z*.225f-Y(.071f),P(width,.142f,.457f),Quaternion.identity);
            }
            var center=q+Z*.271f;
            art.Box(center+Y(.23f),P(3.39f,.46f,.72f),Ebony);
            art.Walk(center+Y(.418f),P(3.39f,.153f,.72f),Quaternion.identity);
            for(int k=-2;k<=2;k++){
                var board=center+P(0,.46f,k*.151f);
                art.Box(board,P(3.4f,.075f,.149f),Dust(Pale,Timber,.16f+.32f*Wave(k*2.71f)));
                for(int s=-1;s<=1;s+=2){
                    var nail=board+P(1.527f*s,.037f,0);
                    art.Rod(nail,nail+Y(.012f),.022f,.019f,Brass,6);
                }
            }
            for(int k=0;k<5;k++){
                var p=center+P(-1.48f+k*.74f,.495f,.112f);
                art.Rod(p,p+Y(1.74f),.042f,.039f,Log,7);
                art.Rod(p+Y(1.5f),p+Y(1.61f),.059f,.053f,Sand,7);
            }
        }

        // A scalloped turf edge hides neither the gravel fork nor the stones.
        void MossBed(Vector3 p,float rx,float rz,float seed)
        {
            const int sides=24;
            var forest=C("50704b");
            Vector3 Ray(int k){
                float a=k*PI/12;
                float f=.92f+.063f*Sin(5*a+seed)+.019f*Cos(8*a+seed);
                return P(rx*f*Cos(a),0,rz*f*Sin(a));
            }
            for(int j=0;j<sides;j++){
                float a=j*2.4f+seed;
                var u=Ray(j);var v=Ray((j+1)%sides);
                var next=p+v*.68f+Y(.039f);
                var cur=p+u*.68f+Y(.039f);
                var c=Dust(forest,Moss,.51f+.15f*Sin(a));
                art.Tri(p+Y(.055f),next,cur,c);
                art.WashQuad(cur,next,p+v+Y(.0037f),p+u+Y(.0037f),c,c,Lime,Moss);
                var edge=p+u*.857f;
                art.Grass(edge,.14f+.17f*Wave(a),5,Dust(Moss,Lime,Wave(a)),310+j);
                if(j%3==0)art.Flowers(edge-Y(.016f),.182f,4,C("fa6881"),190+j);
            }
        }
        // Folded wet foliage. A thinner, lighter spine follows the curve
        // on both faces. No crossed billboard cards in front of the spray.
        void Frond(Vector3 root,float yaw,float span,float high,int key)
        {
            var along=Dir(yaw);
            var side=Vector3.Cross(U,along);
            var a=root;var l=root;var r=root;
            var green=Dust(Tea,Moss,.52f+.32f*Sin(key*2.8f));
            for(int j=1;j<=5;j++){
                float f=j*.2f,w=span*.154f*Sin(f*PI);
                var b=root+along*(span*f)+Y(high*(2.1f*f-1.54f*f*f))+side*(.053f*Sin(f*PI));
                var x=b+side*w-Y(w*.44f);var z=b-side*w-Y(w*.48f);
                var leaf=Dust(green,Lime,f*.5f);
                art.Sail(a,b,x,l,leaf,.011f*(j-1),.011f*j,.012f*j,.012f*(j-1));
                art.Sail(a,r,z,b,green,.011f*(j-1),.012f*(j-1),.012f*j,.011f*j);
                a=b;l=x;r=z;
            }
        }
        void AngularLimb(Vector3 a,Vector3 b,float r,float q,float twist)
        {
            var axis=(b-a).normalized;
            var side=Vector3.Cross(axis,X).normalized;
            if(side.sqrMagnitude<.2f)side=Vector3.Cross(axis,Z).normalized;
            var up=Vector3.Cross(axis,side);
            Vector3 Ring(int k,float t){
                float u=k*.62831853f;
                return (side*Cos(u+t)+up*Sin(u+t))*(1+.089f*Sin(u*3+twist));
            }
            var begin=a-axis*(r*.51f);
            var end=b+axis*(q*.63f);
            for(int k=0;k<10;k++){
                var p=Ring(k,twist);var n=Ring(k+1,twist);
                var v=Ring(k+1,twist+.156f);var s=Ring(k,twist+.156f);
                var bark=Dust(Log,Ebony,.24f+.2f*Sin(k*4.155f));
                var c=Dust(bark,Moss,.54f*Clamp01(p.y+.16f));
                art.WashQuad(begin+p*r,begin+n*r,end+v*q,end+s*q,bark,c,c,bark);
                if(k%2==1){
                    var stripe=Vector3.Lerp(p,n,.27f);
                    art.Tri(begin+p*r*1.015f,begin+stripe*r*1.011f,
                        Vector3.Lerp(begin+p*r*1.022f,end+s*q*1.038f,.32f+.52f*Wave(k)),Dust(Log,Grout,.42f));
                }
            }
        }
        // #037, #057. Rooted in the south bank, a living fork rises above
        // the highest wing tip before bending over the clear water channel.
        void Grove()
        {
            var grid=G(14.68f,-86.50f);
            MossBed(grid,2.26f,2.03f,3.2f);
            MossBed(G(12.81f,-77.09f),2.03f,1.84f,7.2f);
            var p=grid+P(-.057f,.62f,.27f);
            var next=grid+P(-.26f,2.64f,.72f);
            var span=grid+P(-.94f,3.56f,2.55f);
            var end=grid+P(-1.49f,4.33f,5.32f);
            var tip=grid+P(-2.41f,5.09f,7.01f);
            AngularLimb(p,next,.419f,.328f,.169f);
            AngularLimb(next,span,.339f,.27f,.41f);
            AngularLimb(span,end,.277f,.192f,.66f);
            AngularLimb(end,tip,.194f,.054f,.39f);
            art.Block(grid+P(-.136f,1.12f,.494f),P(.734f,2.24f,.69f));
            for(int i=0;i<6;i++){
                float f=.11f+i*.154f;
                int side=i%2==0?1:-1;
                var root=Vector3.Lerp(span,tip,f);
                var fork=root+P(side*(.63f+.28f*Wave(i)),.42f+.54f*Wave(3*i),.31f);
                var leaf=fork+P(.66f*side,.63f,.31f);
                AngularLimb(root,fork,.131f,.091f,i);
                AngularLimb(fork,leaf,.091f,.021f,i+.3f);
                for(int j=0;j<8;j++)Frond(leaf-Y(.016f),i*1.422f+j*PI*.25f,.51f+.44f*Wave(i+j),.48f+.22f*Wave(3*j),i*22+j);
                if(i%2==0){
                    var hang=root;float length=.48f+Wave(f*21)*.50f;
                    for(int k=1;k<=5;k++){
                        var q=root+P(.083f*Sin(1.34f*k+i),-length*k*.2f,.088f*Cos(.92f*k+i));
                        art.Rod(hang,q,.019f,.015f,Tea,4);
                        Frond(q,k*2.62f,.238f,.12f,k*7+i);
                        hang=q;
                    }
                }
            }
            for(int j=0;j<19;j++){
                float z=-84.33f+j*.26f;
                var bed=G(15.8f-.31f*Sin(z*2.76f),z);
                art.Rock(bed-Y(.013f),P(.46f,.18f+.15f*Wave(7*j),.46f),Dust(Tea,Grout,.22f+.32f*Wave(j)),811+j);
                if(j%3==0)for(int s=0;s<7;s++)
                    Frond(bed+Y(.174f),PI+.63f*Sin(2.77f*s),.41f+.39f*Wave(j*2.73f+s),.51f+.43f*Wave(j-s),701+j*24+s);
            }
            for(int i=0;i<26;i++){
                var stone=G(13.89f+1.96f*Sin(5.61f*i),-81.87f+2.23f*Cos(2.51f*i));
                float x=.23f+.21f*Wave(i);
                art.Rock(stone-Y(.006f),P(x,.049f+.081f*Wave(2*i),x*.84f),Dust(Rock,Sand,.21f+.55f*Wave(3*i)),241+i);
            }
        }
    }
}
