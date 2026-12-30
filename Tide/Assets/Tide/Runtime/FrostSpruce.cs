using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    internal sealed partial class FrostLanding
    {
        static readonly int[] SpruceWhorls={9,8,9,7,8,7,7,6,6,5,4};
        static readonly float[] SpruceSpread={2.78f,2.66f,2.56f,2.42f,2.13f,1.99f,1.71f,1.48f,1.16f,.83f,.49f};
        static readonly Color SpruceHeart=C("173f36"), SpruceNeedle=C("377c58"),
            SpruceTip=C("6b9a6a"), SpruceBark=C("52352f"), SpruceWood=C("785643"),
            SpruceFrost=C("dceef5"), SpruceWhite=C("f6f7f0");

        struct SpruceBough
        {
            internal Vector3 a,b,c,d;

            internal Vector3 At(float t)
            {
                if(t<.36f)return Vector3.Lerp(a,b,t/.36f);
                if(t<.74f)return Vector3.Lerp(b,c,(t-.36f)/.38f);
                return Vector3.Lerp(c,d,(t-.74f)/.26f);
            }
        }

        static Vector3 SpruceLeader(float y)
        {
            float t=Clamp01(y/9.6f);
            return P(.12f*t+.092f*Sin(t*5.4f),y,-.13f*t+.087f*Sin(t*5.1f));
        }

        void BuildSpruce()
        {
            art.Block(Pine+Y(.385f),P(3.32f,.92f,3.25f));
            var ties=new Vector3[SpruceWhorls.Length][];
            Piece("Snow spruce",Pine,a=>{
                var random=new System.Random(34273);
                var mesh=new TideArt.SpruceMesh(a);
                SpruceGround(a,mesh,random);
                for(int row=0;row<SpruceWhorls.Length;row++)
                {
                    int n=SpruceWhorls[row];
                    ties[row]=new Vector3[n];
                    for(int j=0;j<n;j++)
                    {
                        float angle=PI*2f*(j+(row%2==0?.08f:.51f))/n+row*.227f+Pick(random,-.12f,.12f);
                        float span=SpruceSpread[row]*Pick(random,.89f,1.09f);
                        float y=2.68f+row*.622f+Pick(random,-.115f,.132f);
                        var forward=Spin(angle);
                        var side=Vector3.Cross(Vector3.up,forward);
                        var origin=SpruceLeader(y);
                        float s=Clamp01(span/2.8f);
                        var bough=new SpruceBough {
                            a=origin+forward*Lerp(.045f,.218f,s),
                            b=origin+forward*(span*.39f)+side*Pick(random,-.17f,.19f)*s+Y(Pick(random,-.14f,-.04f)*s),
                            c=origin+forward*(span*.76f)+side*Pick(random,-.21f,.18f)*s+Y(Pick(random,-.43f,-.22f)*s),
                            d=origin+forward*span+side*Pick(random,-.22f,.24f)*s+Y(Lerp(.16f,-.13f,s)+Pick(random,-.085f,.10f))
                        };
                        var bark=Color.Lerp(SpruceBark,SpruceWood,Pick(random,.18f,.69f));
                        mesh.Wood(bough.a,bough.b,bough.c,bough.d,Lerp(.042f,.127f,s),
                            Lerp(.03f,.088f,s),Lerp(.017f,.048f,s),.011f,row<6?5:4,bark,angle);
                        var shade=Color.Lerp(SpruceHeart,Spruce,Pick(random,.05f,.62f));
                        var green=Color.Lerp(SpruceNeedle,SpruceTip,Pick(random,.08f,.68f));
                        SpruceFoliage(mesh,bough,forward,side,s,shade,green,random,row<6?6:5);

                        if((row+2*j)%5!=1)
                        {
                            float begin=Pick(random,.28f,.47f),end=Pick(random,.76f,.96f);
                            float r=Pick(random,.56f,.92f)*Lerp(.11f,.34f,s);
                            var skin=Color.Lerp(SpruceFrost,SpruceWhite,Pick(random,.32f,.80f));
                            mesh.Snow(bough.At(begin)+Y(r*.46f),
                                bough.At((begin+end)*.5f)+Y(r*.60f)+side*Pick(random,-.08f,.09f)*s,
                                bough.At(end)+Y(r*.31f),r,r*.40f,SpruceFrost,skin,angle);
                        }
                        if((row+j)%4==1)
                        {
                            var node=bough.At(.76f);
                            float sign=(j%2==0?1:-1);
                            float r=Lerp(.084f,.17f,s)*Pick(random,.76f,1.32f);
                            mesh.Snow(node+Y(.067f),node+side*(sign*r*.77f)+forward*(r*.84f)+Y(.08f),
                                node+side*(sign*r*1.59f)+forward*(r*1.77f)+Y(.044f),
                                r,r*.54f,Ice,SpruceWhite,angle+2.7f);
                        }

                        ties[row][j]=bough.At(.92f)-Y(.032f);
                        if((j+row*3)%5==0)
                        {
                            var knot=bough.At(Pick(random,.78f,.9f));
                            var tip=knot-Y(Pick(random,.12f,.19f));
                            mesh.Wire(knot,tip,.009f,Ochre);
                            var glaze=j%3==0?Scarlet:j%3==1?Gilt:Pale;
                            mesh.Bulb(tip-Y(.041f),Lerp(.051f,.073f,s),Lerp(.077f,.119f,s),glaze,false);
                        }
                    }
                }
                for(int i=0;i<4;i++)
                {
                    var start=SpruceLeader(8.97f+i*.126f);
                    var dir=Spin(i*2.43f);
                    SpruceShoot(mesh,start,start+dir*.223f+Y(.28f),.51f,Spruce,SpruceTip,random,5);
                }
            });
            festoon=Piece("Fir lanterns",Pine,a=>SpruceLanterns(new TideArt.SpruceMesh(a),ties));

            var stem=SpruceLeader(8.98f);
            art.Rod(Pine+stem,Pine+Y(10.19f),.069f,.044f,Gilt,7);
            for(int k=0;k<2;k++)Star(Pine+Y(10.09f),.77f,k==0?Vector3.back:Vector3.right,Gilt);
            art.Glow(Pine+Y(10.09f),1.24f,Candle);
        }

        static float Pick(System.Random r,float lo,float hi)
            =>Lerp(lo,hi,(float)r.NextDouble());

        static void SpruceGround(TideArt a,TideArt.SpruceMesh mesh,System.Random r)
        {
            // The old stop is unchanged. The low rim covers the collider's base
            // while a visibly rooted trunk rises from its broken snow surface.
            a.Rod(Vector3.zero,Y(.13f),1.67f,1.77f,Blue,16);
            a.Rod(Y(.13f),Y(.57f),1.77f,1.87f,Color.Lerp(Blue,Ebon,.22f),16);
            a.Rod(Y(.57f),Y(.685f),1.87f,1.94f,Color.Lerp(Blue,Ice,.27f),16);
            a.Rod(Y(.678f),Y(.722f),1.94f,1.95f,Blue,16);
            a.Rod(Y(.705f),Y(.775f),1.83f,1.80f,SpruceFrost,16);
            a.Rock(Y(.747f),P(2.96f,.233f,3.14f),SpruceWhite,155);
            for(int i=0;i<6;i++)
            {
                var dir=Spin(i*PI/3+Pick(r,-.24f,.24f));
                var side=Vector3.Cross(dir,Vector3.up);
                var root=Y(.96f)+dir*.23f;
                var a1=Y(Pick(r,.85f,.90f))+dir*Pick(r,.57f,.83f);
                var a2=Y(Pick(r,.788f,.814f))+dir*Pick(r,1.03f,1.21f)+side*Pick(r,-.12f,.16f);
                var a3=Y(.779f)+dir*Pick(r,1.39f,1.67f)+side*.095f;
                mesh.Wood(root,a1,a2,a3,.21f,.128f,.068f,.012f,6,SpruceBark,i+.3f);
            }
            mesh.Wood(SpruceLeader(.73f),SpruceLeader(1.23f),SpruceLeader(2.07f),SpruceLeader(2.84f),
                .43f,.36f,.30f,.259f,13,SpruceWood,1.12f,true);
            mesh.Wood(SpruceLeader(2.76f),SpruceLeader(4.41f),SpruceLeader(6.43f),SpruceLeader(9.61f),
                .267f,.187f,.115f,.035f,12,SpruceBark,1.88f,true);
            for(int i=0;i<11;i++)
            {
                var dir=Spin(i*PI*2/11+Pick(r,-.10f,.10f));
                var a0=SpruceLeader(.89f)+dir*.382f;
                var a1=SpruceLeader(Pick(r,1.14f,1.38f))+dir*.343f;
                var a2=SpruceLeader(Pick(r,1.7f,2.01f))+dir*.297f;
                var a3=SpruceLeader(Pick(r,2.14f,2.49f))+dir*.269f;
                mesh.Wood(a0,a1,a2,a3,.021f,.018f,.016f,.007f,4,
                    Color.Lerp(SpruceBark,SpruceWood,Pick(r,.28f,.83f)),i,true);
            }
        }

        static void SpruceFoliage(TideArt.SpruceMesh m,SpruceBough b,Vector3 forward,Vector3 across,
            float vigor,Color shadow,Color green,System.Random r,int needles)
        {
            for(int k=0;k<6;k++)
            {
                float t=.25f+(k/2)*.216f+Pick(r,-.062f,.078f);
                float sign=k%2==0?-1:1;
                float length=Lerp(.31f,.91f,vigor)*(1-t*.58f)*Pick(r,.85f,1.18f);
                var foot=b.At(t);
                var tip=foot+(forward*Pick(r,.39f,.73f)+across*(sign*Pick(r,.65f,.97f)))*length
                    +Y(Pick(r,-.24f,.38f)*length);
                SpruceShoot(m,foot,tip,vigor,shadow,green,r,needles);
            }
            SpruceShoot(m,b.c,b.d+forward*Lerp(.095f,.207f,vigor)+Y(.056f),vigor,shadow,green,r,needles);
        }

        static void SpruceShoot(TideArt.SpruceMesh m,Vector3 foot,Vector3 tip,float vigor,
            Color shade,Color green,System.Random r,int needles)
        {
            var stem=tip-foot;
            var side=Vector3.Cross(Vector3.up,stem).normalized;
            var bent=Vector3.Lerp(foot,tip,.57f)-Y(.061f*vigor)+side*Pick(r,-.045f,.043f);
            m.Stem(foot,bent,tip,Lerp(.016f,.036f,vigor),shade,green);
            var rise=Vector3.Cross(stem.normalized,side);
            for(int j=0;j<needles;j++)
            {
                float t=.19f+j*.59f/(needles-1)+Pick(r,-.035f,.049f);
                var needle=t<.57f?Vector3.Lerp(foot,bent,t/.57f):Vector3.Lerp(bent,tip,(t-.57f)/.43f);
                float phase=j*2.405f+Pick(r,-.27f,.34f);
                var ray=side*Cos(phase)+rise*Sin(phase);
                float blade=Lerp(.129f,.295f,vigor)*(1-t*.44f)*Pick(r,.76f,1.14f);
                var end=needle+(stem.normalized*Pick(r,.46f,.82f)+ray)*blade+Y(.033f);
                m.Needle(needle,end,Lerp(.010f,.026f,vigor)*Pick(r,.76f,1.14f),shade,green);
            }
        }

        static void SpruceLanterns(TideArt.SpruceMesh m,Vector3[][] ties)
        {
            var points=new List<Vector3>();
            foreach(int level in new[]{0,2,4,6,8,10})
            {
                var branch=ties[level];
                int first=0;
                if(points.Count>0)
                {
                    Vector3 last=points[points.Count-1];last.y=0;
                    float closest=float.PositiveInfinity;
                    for(int j=0;j<branch.Length;j++)
                    {
                        Vector3 delta=branch[j]-last;delta.y=0;
                        if(delta.sqrMagnitude>=closest)continue;
                        first=j;closest=delta.sqrMagnitude;
                    }
                }
                for(int j=0;j<branch.Length;j++)points.Add(branch[(first+j)%branch.Length]);
            }
            Color wire=Color.Lerp(SpruceHeart,Ochre,.29f);
            for(int i=1;i<points.Count;i++)
            {
                var a=points[i-1];var b=points[i];
                float drop=Min(.26f,(b-a).magnitude*.139f);
                var q=Vector3.Lerp(a,b,.26f)-Y(drop*.77f);
                var r=Vector3.Lerp(a,b,.54f)-Y(drop);
                m.Wire(a,q,.018f,wire);
                m.Wire(q,r,.018f,wire);
                m.Wire(r,b,.018f,wire);
                var lower=r-Y(.088f);
                m.Wire(r,lower,.013f,Gilt);
                Color warm=i%9==0?Ice:i%7==0?C("ffc483"):Candle;
                m.Bulb(lower-Y(.014f),i%3==0?.087f:.066f,i%3==0?.123f:.103f,warm,true);
            }
        }
    }
}
