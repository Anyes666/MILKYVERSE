using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideFx
    {
        // Six petals share one low rim. Each curls from a narrow foot into a
        // concave blade, so even the side view reads as a cup opening out.
        void FlowerWard(Vector3 foot,Paint m,float age,float fade)
        {
            float open=Ease(age/.38f), bloom=1-Ease(Max(0,age-.34f)/.56f);
            float radius=.62f+.22f*open+.12f*open*bloom+.018f*Sin(age*3);
            float turn=age*.23f+.32f*open;
            float alpha=fade*(.64f+.35f*bloom);
            int steps=low?4:6;
            var center=foot+U*(.54f+.075f*open+.028f*Sin(3*age));
            Nib rim=default;
            for(int i=0;i<=6*steps;i++)
            {
                float t=(float)i/(6*steps), angle=turn+t*Tau;
                var outwards=X*Cos(angle)+Z*Sin(angle);
                float side=Abs(Vector3.Dot(eyeRight,outwards));
                var at=center+outwards*radius+U*(.07f*Cos(3*angle+age));
                Stroke(Brush.Silk,ref rim,at,U*(low?.051f:.034f),
                       Color.Lerp(m.accent,m.edge,side),alpha*(.34f+.66f*side),t);
            }
            for(int i=0;i<6;i++)
            {
                float angle=turn+i*Tau/6;
                var radial=X*Cos(angle)+Z*Sin(angle);
                var tangent=Z*Cos(angle)-X*Sin(angle);
                float side=Abs(Vector3.Dot(eyeRight,radial));
                float opacity=alpha*(.14f+.86f*side*side);
                float spread=Ease((age-.042f*(i%3))/.36f);
                float reach=.55f+spread*(.42f+.13f*bloom+.055f*Sin(i*5+age*2));
                var root=foot+U*.19f+radial*(radius*.45f);
                var left=root;
                var right=root;
                Nib lip=default;
                for(int j=0;j<=steps;j++)
                {
                    float t=(float)j/steps, bow=4*t*(1-t);
                    var mid=root+U*(t*reach)+radial*(radius*(t*(.14f+.47f*spread)+.26f*bow))
                            +tangent*(t*t*.27f);
                    var half=(tangent+U*.23f)*(.36f*bow*spread);
                    if(j>0)
                        Quad(Brush.Paper,left,mid-half,mid+half,right,
                             Color.Lerp(m.ink,m.accent,(j-1f)/steps),Color.Lerp(m.ink,m.accent,t),
                             opacity*(.08f+.14f*(j-1f)/steps),opacity*(.08f+.14f*t));
                    left=mid-half; right=mid+half;
                    Stroke(Brush.Silk,ref lip,right,(tangent-U)*(.026f*bow),
                           Color.Lerp(m.ink,m.edge,t),opacity*.86f,t);
                }
                Card(Brush.Petal,right,tangent*.14f,U*.1f+radial*.105f,m.accent,opacity);
                if(!low) Jewel(right,.092f,m.edge,opacity,angle);
            }
        }

        void DrawWard(Vector3 foot,Paint dye,float age,float remaining)
        {
            float settle=1-Ease(age/.34f);
            float fade=Clamp01(remaining/.23f);
            if(dye.kind==Art.Peony)
            {
                FlowerWard(foot,dye,age,fade);
                return;
            }
            float radius=.81f+.073f*settle+.018f*Sin(age*3);
            float spin=age*.48f;
            var center=foot+U*.87f;
            float alpha=(.62f+.34f*settle)*fade;
            int n=low ? 6:9;
            // Interrupted meridians enclose the flanks without tinting the face
            // or drawing a full warning-shaped circle on the ground.
            for (int i=0;i<n;i++)
            {
                float angle=spin+i*Tau/n;
                var radial=X*Cos(angle)+Z*Sin(angle);
                var tangent=Z*Cos(angle)-X*Sin(angle);
                var flank=center+radial*radius;
                float shift=.061f*Sin(2*angle+age);
                float opacity=alpha*(.57f+.38f*Abs(Vector3.Dot(eyeRight,radial)));
                var lower=flank-U*(.32f+shift)-radial*.13f;
                var upper=flank+U*(.31f+shift)-radial*.065f;
                switch (dye.kind)
                {
                    case Art.Peach:
                        Sweep(lower-tangent*.34f,upper+tangent*.34f,radial*.12f,.024f,
                              dye.ink,dye.edge,opacity,Brush.Silk,6);
                        Sweep(lower+tangent*.34f,upper-tangent*.34f,radial*.12f,.023f,
                              dye.edge,dye.accent,opacity,Brush.Silk,6);
                        Stamp(Brush.Flower,flank,.103f,dye.accent,opacity,age);
                        break;
                    case Art.Beacon:
                        Sweep(lower,upper,radial*.124f,.032f,dye.ink,dye.edge,opacity,Brush.Silk,6);
                        Jewel(upper,.13f,dye.edge,opacity,spin);
                        if (i%3==0) Lantern(flank,.119f,dye,opacity);
                        break;
                    case Art.Swan:
                        Card(Brush.Plume,flank,tangent*.21f,U*.48f+tangent*.27f,dye.accent,opacity*.74f);
                        Line(lower,upper,.022f,dye.edge,opacity);
                        break;
                    case Art.Dune:
                        var apex=flank+U*(.53f+shift)-radial*.15f;
                        Fold(apex,lower-tangent*.22f,lower+tangent*.22f,dye.ink,dye.accent,opacity*.31f);
                        Line(lower-tangent*.22f,apex,.032f,dye.edge,opacity);
                        Line(lower+tangent*.22f,apex,.032f,dye.accent,opacity);
                        Stamp(Brush.Shard,flank,.123f,dye.edge,opacity);
                        break;
                    default:
                        var basePt=center+radial*(radius*.83f)+U*(.055f+shift);
                        var nextAngle=angle+Tau/n;
                        var next=X*Cos(nextAngle)+Z*Sin(nextAngle);
                        var endPt=center+next*(radius*.83f)+U*(.055f+.061f*Sin(2*nextAngle+age));
                        var rim=center+Unit(radial+next,radial)*radius-U*.119f;
                        Line(basePt,rim,.04f,dye.edge,opacity);
                        Line(rim,endPt,.043f,dye.accent,opacity);
                        Sweep(center-U*.73f+radial*.37f,rim,radial*.139f,.029f,
                              dye.ink,dye.accent,opacity*.85f,Brush.Silk,6);
                        Sweep(basePt,center+U*.72f+radial*.44f,radial*.19f,.031f,
                              dye.accent,dye.edge,opacity*.87f,Brush.Silk,6);
                        if (i%2==0) Stamp(Brush.Shard,rim,.076f,dye.edge,opacity,.04f,.69f);
                        break;
                }
            }
        }
    }
}
