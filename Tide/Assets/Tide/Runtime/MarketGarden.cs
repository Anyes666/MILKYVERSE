using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class HillMarket
    {
        // #012. Two faces of lime plaster in a timber frame. Each course of
        // overlapping crowns sheds towards the court and towards the slope.
        void Yard()
        {
            void Wall(Vector3 p,Vector3 q,int bays)
            {
                var along=(q-p).normalized;
                var side=Vector3.Cross(U,along);
                var rot=Quaternion.LookRotation(side);
                float length=(q-p).magnitude;
                var mid=(p+q)*.5f;
                bool east=Abs(along.x)<.1f;
                art.Block(mid+Y(1.32f),P(length+.12f,2.72f,.43f),east?90:0);
                art.Beam(p+Y(1.39f),q+Y(1.39f),.32f,2.24f,C("ece2cb"));
                art.Beam(p+Y(.21f),q+Y(.21f),.44f,.49f,Rock);
                art.Beam(p+Y(.49f),q+Y(.49f),.41f,.088f,Carbon);
                art.Beam(p+Y(2.45f),q+Y(2.45f),.41f,.126f,Ebony);
                art.Beam(p+Y(2.555f),q+Y(2.555f),.48f,.087f,Pale);
                for(int k=0;k<=bays;k++){
                    var foot=p+along*(k*length/bays);
                    art.Beam(foot,foot+Y(2.51f),.36f,.16f,Log);
                    art.Cube(foot+Y(.25f),P(.37f,.5f,.52f),rot,Carbon);
                    art.Cube(foot+Y(2.41f),P(.38f,.24f,.64f),rot,Timber);
                }
                int stones=CeilToInt(length/.84f);
                for(int k=0;k<stones;k++){
                    var foot=p+along*((k+.5f)*length/stones);
                    art.Cube(foot+Y(.28f),P(length/stones-.025f,.278f,.469f),rot,Dust(Rock,Grout,.33f+.29f*Sin(17*k)));
                }
                for(int s=-1;s<=1;s+=2){
                    var lip=side*(s*.54f)+Y(2.54f);
                    var crest=Y(2.836f);
                    art.Quad(p+crest,p+lip,q+lip,q+crest,Carbon);
                    art.Quad(p+crest,q+crest,q+lip,p+lip,Carbon);
                    int count=CeilToInt(length/.255f);
                    for(int k=0;k<count;k++){
                        var foot=p+along*((k+.45f)*length/count);
                        var cap=Dust(Pergola,Carbon,.34f+.23f*Sin(k*3f));
                        var edge=foot+lip+side*(.023f*s);
                        art.Rod(foot+crest,edge,.079f,.097f,cap,6);
                        art.Rod(edge,edge+side*(.029f*s),.064f,.063f,k%5==3?Tea:Rock,7);
                    }
                }
                art.Rod(p-along*.11f+Y(2.86f),q+along*.11f+Y(2.86f),.126f,.126f,Carbon,8);
            }
            Wall(G(.42f,-74.5f),G(2.93f,-74.5f),1);
            Wall(G(7.87f,-74.5f),G(17.04f,-74.5f),3);
            Wall(G(17.04f,-74.5f),G(17.04f,-89.48f),5);
            // Smooth gravel under two irregular runs of dressed stone. The
            // garden fork has a wider turning circle and no raised collision.
            for(int i=0;i<19;i++){
                float f=SmoothStep(0,1,(i-5)/11f);
                var m=G(5.4f+3.6f*f,-72.57f-.849f*i);
                for(int k=-1;k<=1;k++){
                    float t=17.14f*i+1.76f*k;
                    float a=k*(k==0?1:.88f)+.035f*Sin(t);
                    Flagstone(m+P(a,.016f,.033f*Sin(t*2)),.409f,.382f,t,Dust(C("c3b5a0"),Ivory,.53f+.28f*Sin(t)));
                }
            }
            for(int i=0;i<5;i++){
                float x=.492f+.865f*i;
                var basePoint=G(x,-79+.24f*Sin(.74f*x));
                for(int k=-1;k<=1;k++)
                    Flagstone(basePoint+P(0,.013f,.728f*k),.408f,.35f,i*9.24f+k,Dust(Rock,Sand,.72f));
            }
            // Shell fragments in raked combs, turning round the planted bank.
            for(int i=0;i<8;i++){
                var basePoint=G(2.83f,-86.27f)+Y(.008f);
                float r=.79f+i*.212f;
                for(int j=0;j<25;j++){
                    float theta=j*.234f+.34f;
                    var from=P(r*Cos(theta),0,r*Sin(theta));
                    var to=P(r*Cos(theta+.232f),0,r*Sin(theta+.232f));
                    art.Beam(basePoint+from,basePoint+to,.033f,.009f,i%2==1?C("cfac7c"):C("e5c99c"));
                }
            }
        }

        internal static readonly Vector3 Pool=G(13.89f,-81.87f)+Y(.14f);
        internal static readonly Vector2 PoolSize=new Vector2(4.68f,5.26f);
        internal static float Water(Vector3 p)
        {
            return Abs(p.x-Pool.x)<PoolSize.x*.5f&&Abs(p.z-Pool.z)<PoolSize.y*.5f
                ? Pool.y : float.NegativeInfinity;
        }

        // #037 #057. A red azalea border and a low, spring-fed stone bowl.
        // Both long banks have breaks at grade. The water and the character
        // wake use the same level and the same footprint.
        void Orchard()
        {
            var dark=C("3f684f");var bloom=C("ce4267");var rose=C("fb879a");
            void Bed(Vector3 o,float rx,float rz,int n,int key,bool shrubs)
            {
                for(int i=0;i<n;i++){
                    float k=key*7.621f+i*4.819f;
                    float angle=i*2.39996f;
                    float radial=Sqrt((i+.2f)/n);
                    var offset=P(Cos(angle)*radial*rx,0,Sin(angle)*radial*rz);
                    var foot=o+offset;
                    float h=shrubs?.35f+.41f*Wave(k):.21f+.1f*Wave(k);
                    art.Grass(foot,h,6,Dust(Moss,Lime,Wave(k-7)),key*44+i);
                    if(i%4==1){
                        float w=shrubs?.74f:.43f;
                        art.Rock(foot-Y(.042f),P(w,h*.7f,w*.92f),Dust(dark,Moss,Wave(k+1.42f)),key+i*3);
                    }
                    art.Flowers(foot,h*.9f,shrubs?6:4,i%5==0?Ivory:Dust(bloom,rose,Wave(k*.9f)),key*9+i);
                }
            }
            void Tree(float x,float z,float height,int n,float yaw)
            {
                var foot=G(x,z);
                ValleyProps.GardenTree(area,art,foot,height,n,yaw,false);
                float width=height*.117f;
                art.Block(foot+Y(height*.216f),P(width,height*.446f,width));
                for(int i=0;i<6;i++){
                    float k=i*1.0472f+yaw;
                    var d=P(Cos(k),0,Sin(k));
                    var a=foot+Y(.42f)+d*(width*.29f);
                    var b=foot+Y(.048f)+d*(width*(.51f+.36f*Wave(k*4)));
                    art.Rod(a,b,.143f,.097f,Log,6);
                    art.Rod(b,foot+d*(width*(1.14f+.31f*Wave(k*3)))-Y(.02f),.097f,.013f,Log,6);
                }
            }
            Tree(14.68f,-86.5f,8.8f,3,121);
            Tree(12.78f,-76.89f,7.64f,1,25);
            Tree(2.83f,-86.27f,6.4f,2,219);
            Bed(G(14.76f,-86.44f),1.66f,1.41f,23,76,true);
            Bed(G(12.58f,-77.32f),2.41f,1.22f,27,79,true);
            Bed(G(2.83f,-86.27f),.73f,.72f,8,82,false);
            Bed(G(2.05f,-75.52f),1.37f,.49f,10,84,false);
            // A stepping lip only 12-20 cm high. Keep the centre and west
            // mouth free for walking, including the diagonal exit.
            var c=Pool-Y(.14f);
            art.Water(Pool,PoolSize,C("46b6ad"));
            for(int j=0;j<4;j++){
                bool along=j<2;
                int s=j%2==0?1:-1;
                int n=along?9:10;
                for(int i=0;i<n;i++){
                    float k=49.97f*j+i*10.71f;
                    var offset=along?P(.528f*(i-4),0,2.63f*s):P(2.34f*s,0,.527f*(i-4.5f));
                    float h=(s<0&&i>=3&&i<=6?.165f:.28f+.12f*Wave(k+1));
                    float angle=Wave(k-1.5f);
                    var b=c+offset;
                    art.Rock(b-Y(.032f),P(.76f,h,.71f),Dust(Grout,Pergola,.39f+.38f*angle),i+51*j);
                    if(i%3==0&&s>0){
                        art.Grass(b+offset*.083f,.42f,5,Lime,122+i+j);
                        art.Flowers(b+offset*.12f,.41f,4,bloom,33+j+i);
                    }
                }
            }
            for(int i=0;i<15;i++){
                float k=i*2.4f;
                float size=.12f+.16f*Wave(k*.4f);
                var pad=Pool+P(1.15f+Cos(k)*(.28f+i*.041f),.008f+.004f*(i%4),1.41f+Sin(k)*.76f);
                for(int j=0;j<9;j++){
                    float theta=k+j*.62832f;
                    var left=pad+P(Cos(theta)*size,.01f,Sin(theta)*size);
                    var right=pad+P(Cos(theta+.629f)*size,.009f,Sin(theta+.629f)*size);
                    art.Tri(pad,right,left,Dust(Tea,Lime,.27f+.1f*Sin(j)));
                }
                if(i==3||i==8||i==11)art.Flowers(pad,.145f,3,rose,89+i);
            }
            var head=c+P(2.21f,0,-.43f);
            art.Block(head+Y(.79f),P(.98f,1.61f,1.95f));
            for(int i=0;i<6;i++){
                var lip=head+P(.13f*Sin(i*3.05f),.248f*i,.17f*Sin(i*1.63f));
                art.Rock(lip,P(1.12f,.54f,2.22f-.156f*i),Dust(Rock,Tea,.28f+.13f*Sin(i)),234+i);
                art.Grass(lip+P(-.34f,.31f,.53f),.26f,4,Lime,112+i);
            }
            art.MarketSpring(head,Pool.y);
        }

        // #053. Splayed braces, tamarisk thatch, rope collars and a hanging
        // relief of an open volume replace the distant sign at the new gate.
        void TimberGate()
        {
            var o=G(5.4f,-74.5f);
            var straw=C("cda365");var thatch=C("8a603d");
            for(int s=-1;s<=1;s+=2){
                var foot=o+X*(2.49f*s);
                art.Block(foot+Y(2.44f),P(.394f,4.99f,.394f));
                art.Rod(foot-Y(.11f),foot+Y(5.28f),.227f,.154f,Log,10);
                art.Rod(foot,foot+Y(.53f),.342f,.31f,Rock,8);
                for(int k=0;k<4;k++){
                    art.Rod(foot+Y(1.06f+k*.055f),foot+Y(1.106f+k*.055f),.241f,.24f,k==1?Brass:Sand,9);
                    art.Rod(foot+Y(4.58f+k*.047f),foot+Y(4.62f+k*.047f),.202f,.2f,Sand,9);
                }
                for(int t=-1;t<=1;t+=2){
                    var brace=foot+P(.24f*s,.06f,1.24f*t);
                    art.Rod(brace,foot+Y(1.54f),.114f,.089f,Timber,7);
                    art.Block(foot+P(.14f*s,.45f,.66f*t),P(.32f,1,.99f));
                    art.Beam(foot+Y(4.05f),foot+P(-.82f*s,4.82f,.064f*t),.12f,.099f,Timber);
                }
            }
            art.Beam(o+P(-3.38f,4.87f,0),o+P(3.38f,4.87f,0),.31f,.24f,Log);
            art.Beam(o+P(-3.5f,5.26f,0),o+P(3.5f,5.26f,0),.24f,.25f,Ebony);
            art.Block(o+Y(4.89f),P(6.9f,1.26f,1.8f));
            for(int s=-1;s<=1;s+=2){
                var a=o+P(-3.43f,5.42f,0);
                var b=o+P(-3.43f,4.94f,1.14f*s);
                art.Quad(a,b,b+X*6.86f,a+X*6.86f,thatch);
                art.Quad(a,a+X*6.86f,b+X*6.86f,b,thatch);
                for(int j=0;j<71;j++){
                    float key=j*39.45f+1.68f*s;
                    float x=j*.098f;
                    var lip=b+P(x,-.07f*Wave(key),s*.13f*Wave(key*1.25f));
                    var cap=a+P(x+.079f*Sin(key),.057f,0);
                    art.Rod(cap,lip,.116f,.077f,Dust(thatch,straw,.25f+.56f*Wave(key*4.4f)),5);
                    art.Sail(lip+P(-.06f,0,0),lip+P(.06f,0,0),lip+P(.007f,-.15f-.14f*Wave(key+2),.05f*s),
                        lip-P(.039f,.17f,0),Dust(Pale,straw,Wave(key)),0,0,.051f,.041f);
                    if(j%6==2)art.Rod(cap+Y(.04f),lip-Y(.115f),.063f,.054f,Log,6);
                }
            }
            var board=o+Y(4.46f);
            art.Joinery(board,P(2.84f,.73f,.17f),.06f,Log,Quaternion.identity);
            art.Joinery(board,P(2.65f,.59f,.191f),.039f,Tea,Quaternion.identity);
            for(int s=-1;s<=1;s+=2){
                var face=board+Z*(s*.111f);
                var center=face-Y(.115f);
                for(int j=-1;j<=1;j+=2){
                    var end=center+P(.56f*j,.097f,0);
                    art.Beam(center,end,.033f,.041f,Brass);
                    art.Beam(center+Y(.203f),end+Y(.193f),.032f,.034f,Ivory);
                    art.Beam(end,end+Y(.193f),.03f,.035f,Brass);
                    art.Rod(face+X*(.99f*j),face+P(.99f*j,0,.027f*s),.064f,.051f,Brass,8);
                }
                art.Beam(center,center+Y(.226f),.032f,.033f,Ivory);
            }
        }
    }
}
