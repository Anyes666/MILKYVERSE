using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class WindPress
    {
        // #029. Two opposed boughs crop the actual tower on the next
        // island. Leaves catch the wind, seeds and older growth stay put.
        static readonly Color Bark=C("492e38"),Grain=C("86474d"),Wood=C("c77a57"),
            OldPink=C("b73860"),Ripe=C("ef6581"),Blush=C("ffafad"),Snow=C("ffdec7");

        void Bough()
        {
            Tree(P(-8.055f,Top,87.934f),-1,4.87f);
            Tree(P(-8.06f,Top,82.75f),1,3.61f);
            for(int j=0;j<27;j++){
                float s=Roll(8.47f*j),t=Roll(7.22f*j+.17f);
                var p=P(-11.54f+3.59f*s,Top+.012f,86.57f+2.26f*t);
                var v=P(Cos(j),0,Sin(j));
                var w=Vector3.Cross(v,Y);
                a.Quad(p-v*.052f,p+w*.027f,p+v*.043f,p-w*.016f+U(.006f),j%3==0?Ripe:Blush);
            }
        }
        void Tree(Vector3 foot,int sign,float h)
        {
            float f=h/4.87f;
            Vector3 R(float inwards,float y,float sideways)=>foot+P(-inwards*f,y*f,sideways*sign*f);
            // Give several roots a folded return on the soil side.
            var trunk=R(.141f,.841f,.04f);
            var start=R(.56f,1.41f,.06f);
            var fork=R(.426f,2.68f,.42f);
            var elbow=R(.84f,3.706f,.69f);
            var crown=R(.36f,4.46f,1.13f);
            a.Block(foot+P(-.269f*f,1.06f,.13f*sign),P(.831f,2.11f,.80f));
            a.Block(foot+P(-.597f*f,2.91f*f,.573f*sign*f),P(.617f,1.62f*f,.727f));
            var stone=C("52525e");
            a.Rod(foot+U(.024f),foot+U(.204f),.481f,.549f,stone,12);
            a.Rod(foot+U(.202f),foot+U(.234f),.556f,.566f,Pine,12);
            for(int j=0;j<8;j++){
                float rq=j*.77f;
                var d=P(Sin(rq),0,Cos(rq));
                var root=foot+U(.23f)+d*.439f;
                Branch(root,Vector3.Lerp(trunk,root,.52f)+d*.023f,.092f,.071f,j*.87f);
                Branch(Vector3.Lerp(trunk,root,.52f)+d*.023f,trunk,.071f,.064f,j*.38f);
                if(j%2==0)a.Grass(root,.163f,6,Moss,j+66);
            }
            Branch(foot+U(.205f),trunk,.239f,.224f,.21f);
            Branch(trunk,start,.23f,.193f,.462f);
            Branch(start,fork,.199f,.15f,.17f);
            Branch(fork,elbow,.163f,.114f,.31f);
            Branch(elbow,crown,.124f,.076f,.04f);
            var knee=R(.238f,2.051f,-.462f);
            Branch(start,knee,.139f,.072f,.76f);
            Twig(knee,R(.35f,2.82f,-.524f),R(.42f,3.31f,-1.08f),f*.72f,48+sign);
            var bend=R(-.32f,2.8f,1.68f);
            Branch(fork,bend,.106f,.071f,.84f);
            Twig(bend,R(-.47f,2.66f,2.16f),R(-.711f,2.94f,2.93f),f*.69f,6-sign);
            Twig(bend,R(-.59f,3.51f,2.06f),R(-.87f,3.74f,2.56f),f*.74f,14);
            Twig(fork,R(1.499f,3.153f,.136f),R(1.748f,3.264f,-.386f),f*.72f,71);
            Twig(elbow,R(1.209f,3.85f,1.184f),R(1.42f,4.18f,1.922f),f*.77f,57-sign);
            Twig(crown,R(.843f,4.54f,1.782f),R(.683f,4.929f,2.32f),f*.92f,36);
            Twig(crown,R(.331f,4.682f,.583f),R(-.221f,5.196f,.147f),f,89);
        }

        void Branch(Vector3 p,Vector3 q,float r,float s,float offset)
        {
            var d=(q-p).normalized;
            var x=Vector3.Cross(d,(Abs(d.y)<.8f?Y:Z)).normalized;
            var z=Vector3.Cross(x,d);
            int n=r>.129f?9:6;
            Vector3 B(float j){
                float theta=offset+j*PI*2/n;
                return (x*Cos(theta)+z*Sin(theta))*(.953f+.084f*Sin(3*theta+.665f));
            }
            for(int j=0;j<n;j++){
                var u=B(j);var v=B(j+1);
                float t=.08f+.83f*Clamp01(.33f-.47f*u.x+.2f*u.z+.41f*u.y);
                var tint=Wash(Bark,Grain,t);
                var warm=Wash(Grain,Wood,t);
                var b=p-d*.35f*r;var c=q+d*.23f*s;
                a.WashQuad(b+u*r,c+u*s,c+v*s,b+v*r,tint,warm,tint,Bark);
                if(r>.128f&&j%2==1){
                    var e=u*(r+.002f);
                    a.Tri(b+e,b+(v*.141f+u*.859f)*r,c+u*(s+.004f),Grain);
                }
            }
        }
        void Twig(Vector3 from,Vector3 joint,Vector3 tip,float scale,int seed)
        {
            Branch(from,joint,.093f*scale,.049f*scale,seed*.17f);
            Branch(joint,tip,.053f*scale,.023f*scale,seed*.49f);
            for(int i=0;i<5;i++){
                float phase=seed*4.321f+i*2.39996f;
                var p=Vector3.Lerp(joint,tip,i*.248f);
                var d=P(Cos(phase),.13f+.57f*Sin(phase*2.3f),Sin(phase));
                var q=p+d*(scale*.597f);
                var fork=p+d*(scale*.305f)+P(0,.067f,0);
                a.Rod(p,fork,.029f*scale,.017f*scale,Grain,5);
                a.Rod(fork,q,.017f*scale,.009f*scale,Bark,5);
                var colour=Wash(OldPink,Ripe,Roll(.61f*phase));
                var green=Wash(Pine,Moss,.19f+.52f*Roll(phase));
                Corollas(fork,d,green,.14f*scale,phase,true);
                Corollas(q,d,colour,.334f*scale,phase,false);
                if(i%2==0)Corollas(q-U(.08f*scale),d,colour,.199f*scale,phase+1.95f,false);
            }
        }
        void Corollas(Vector3 foot,Vector3 forward,Color c,float width,float phase,bool leaf)
        {
            var front=forward.normalized;
            var side=Vector3.Cross(front,Y).normalized;
            var up=Vector3.Cross(side,front);
            for(int i=0;i<(leaf?4:8);i++){
                float t=phase+i*2.39996f;
                var d=side*Cos(t)+up*Sin(t);
                var across=side*Sin(t)-up*Cos(t);
                var at=foot+front*width*(.56f*Roll(phase+i))+.15f*width*d;
                float length=width*(.68f+.42f*Roll(6*t));
                var outer=at+(d+front*.45f)*length;
                var mid=Vector3.Lerp(at,outer,.54f)+U(.076f)+front*.041f;
                var w=across*length*(leaf?.29f:.45f);
                var tint=leaf?c:Wash(c,Blush,.26f+.62f*Roll(t));
                var lit=leaf?Moss:Wash(Blush,Snow,.87f*Roll(t+.97f));
                a.Sail(at,mid-w,outer,mid+w,tint,.014f,.077f,.108f,.082f);
                if(leaf||i%2==0)continue;
                var p=mid-d*length*.16f;
                var r=outer-U(.014f);
                a.Sail(p,mid+w*.85f,r,r+across*.06f,lit,.071f,.082f,.104f,.104f);
                var bud=mid+forward*.036f;
                for(int j=0;j<4;j++){
                    float arc=j*PI*.5f+.7f;
                    var a1=side*Cos(arc)+up*Sin(arc);
                    var b1=Vector3.Cross(a1,front);
                    a.Sail(bud,bud+.056f*a1-.037f*b1,bud+.088f*a1+front*.03f,
                         bud+.062f*a1+.032f*b1,lit,.061f,.077f,.081f,.07f);
                }
            }
        }
    }
}