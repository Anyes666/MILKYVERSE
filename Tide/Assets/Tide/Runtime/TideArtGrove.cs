using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // Planting is deterministic per call, independent of gameplay's RNG.
        struct Seed
        {
            uint state;
            public Seed(int seed)
            {
                state = unchecked((uint)seed * 2654435761u + 1013904223u);
                if (state == 0) state = 1;
            }
            public float Pick(float lo, float hi)
            {
                state ^= state << 13;
                state ^= state >> 17;
                state ^= state << 5;
                return lo + (hi - lo) * ((state >> 8) * (1f / 16777216f));
            }
            public Vector3 Disk(float radius)
                => Radial(Pick(0, Tau)) * (radius * Mathf.Sqrt(Pick(0, 1)));
        }

        static Vector3 Radial(float angle) => new Vector3(Mathf.Cos(angle), 0, -Mathf.Sin(angle));

        public void Rock(Vector3 foot, Vector3 size, Color color, int seed = 1)
        {
            if (size.x <= 0 || size.y <= 0 || size.z <= 0) return;
            var dice = new Seed(seed);
            var b = At(foot);
            const int sides = 8;
            // Three correlated fractured rings. The widest ring determines
            // the footprint, even when its long axis is rotated or skewed.
            var stone = new Vector3[3 * sides];
            float angle = dice.Pick(0, Tau);
            Vector3 lean = dice.Disk(.14f);
            Vector3 min = Vector3.zero, max = Vector3.zero;
            for (int i = 0; i < sides; ++i)
            {
                Vector3 dir = Radial(angle + i * Tau / sides + dice.Pick(-.12f,.12f));
                Vector3 edge = dir * dice.Pick(.84f,1.06f);
                stone[i] = edge * dice.Pick(.78f,.96f);
                stone[i+sides] = edge + Vector3.up * dice.Pick(.38f,.73f);
                stone[i+sides*2] = edge * dice.Pick(.48f,.76f) + lean
                    + Vector3.up * (1 + Vector3.Dot(lean,dir) * .52f + dice.Pick(-.04f,.04f));
                min = Vector3.Min(min, edge);
                max = Vector3.Max(max, edge);
                max.y = Mathf.Max(max.y, stone[i+sides*2].y);
            }
            var offset = new Vector3((max.x+min.x)*.5f, 0, (max.z+min.z)*.5f);
            var scale = new Vector3(size.x / (max.x - min.x), size.y / max.y, size.z / (max.z - min.z));
            for (int i = 0; i < stone.Length; ++i)
                stone[i] = foot + Vector3.Scale(stone[i] - offset, scale);
            Color low = FootShade(FootShade(color));
            Color top = Color.Lerp(color, new Color(1,.92f,.78f), .1f);
            for (int i = 0; i < sides; ++i)
            {
                int j = (i+1) % sides;
                float hue = dice.Pick(.93f,1.04f);
                Color band = Dye(color, hue), cap = Dye(top, hue);
                Flat(b, stone[i], stone[j], stone[j+sides], stone[i+sides], low, low, band, band);
                Flat(b, stone[i+sides], stone[j+sides], stone[j+2*sides], stone[i+2*sides], band, band, cap, cap);
            }
            int start = b.points.Count;
            Vector3 topCenter = Vector3.zero;
            for (int i = 0; i < sides; ++i)
            {
                b.Add(stone[i], Vector3.down, low);
                topCenter += stone[2*sides+i] / sides;
            }
            int bottom = b.Add(foot, Vector3.down, low);
            Fan(b,start,bottom,sides,false);
            int face = b.points.Count;
            var normal = Normal(stone[2*sides], stone[2*sides+2], stone[2*sides+4]);
            for (int i = 0; i < sides; ++i)
                b.Add(stone[2*sides+i], normal, Dye(top, dice.Pick(.97f,1.04f)));
            // Angular irregularity can make the cap concave. A fan about the
            // interior avoids the backwards slivers of a fan about vertex 0.
            int topPoint = b.Add(topCenter, normal, top);
            Fan(b,face,topPoint,sides,true);
            Contact(foot, .76f * Mathf.Min(size.x,size.z) + .13f, .34f);
        }

        static void Leaf(Batch b, Vector3 root, Vector3 dir, Vector3 across, Vector3 n,
            Color baseColor, Color tip, float wind, float sway)
        {
            // A bent lanceolate blade. Its off-centre crease catches the light
            // and the tip moves more than the stem on both sides of the blade.
            Vector3 mid = root + dir * .43f + n * (across.magnitude * .32f);
            int i = b.Add(root, n, baseColor, wind, .45f);
            b.Add(mid - across, n, baseColor, (wind + sway) * .5f, .45f);
            b.Add(root + dir, n, tip, sway, .45f);
            b.Add(mid + across, n, tip, (wind + sway) * .5f, .45f);
            b.Panel(i,i+1,i+2,i+3);
        }

        public void Grass(Vector3 foot, float radius, int count, Color color, int seed = 1)
        {
            var dice = new Seed(seed);
            Color pale = Color.Lerp(color, new Color(1,.97f,.61f), .32f);
            for (int i = 0; i < count; ++i)
            {
                Vector3 p = foot + dice.Disk(radius) - Vector3.up * .012f;
                var b = At(p, Kind.Silk);
                b.padding = Mathf.Max(.12f, b.padding);
                float angle = dice.Pick(0,Tau);
                float h = dice.Pick(.13f,.32f);
                var tint = Color.Lerp(color, pale, dice.Pick(.25f,1));
                var bottom = FootShade(Dye(color, dice.Pick(.74f,.96f)));
                for (int k = 0; k < 3; ++k)
                {
                    Vector3 outwards = Radial(angle + k * 2.19f);
                    Vector3 n = (Vector3.up - outwards * .62f).normalized;
                    Vector3 across = Vector3.Cross(Vector3.up, outwards) * dice.Pick(.015f,.032f);
                    Vector3 dir = Vector3.up * h * dice.Pick(.58f,1.17f) + outwards * h * dice.Pick(.25f,.9f);
                    Leaf(b, p + outwards * .03f, dir, across, n, bottom, tint, 0, h * .25f);
                }
            }
        }

        public void Flowers(Vector3 foot, float radius, int count, Color petal, int seed = 1)
        {
            var dice = new Seed(seed);
            Color stalk = new Color(.21f,.48f,.28f), mint = new Color(.56f,.78f,.34f);
            Color pearl = new Color(1,.975f,.87f), gold = new Color(1,.67f,.13f);
            for (int i = 0; i < count; ++i)
            {
                var p = foot + dice.Disk(radius);
                var b = At(p, Kind.Silk);
                b.padding = Mathf.Max(b.padding, .12f);
                float height = dice.Pick(.19f, .43f);
                float size = dice.Pick(.06f,.115f);
                float sway = height * .17f;
                Vector3 look = Radial(dice.Pick(0, Tau));
                Vector3 n = (Vector3.up + look * dice.Pick(.34f,1.06f)).normalized;
                Vector3 x = Vector3.Cross(Vector3.up, look);
                Vector3 y = Vector3.Cross(n, x);
                Vector3 head = p + Vector3.up * height + look * (.23f * height);
                Vector3 width = x * .009f;
                int stem = b.Add(p-width, n, stalk, 0, .35f);
                b.Add(p+width, n, stalk, 0, .35f);
                b.Add(head+width, n, mint, sway, .35f);
                b.Add(head-width, n, mint, sway, .35f);
                b.Panel(stem,stem+1,stem+2,stem+3);
                Leaf(b, Vector3.Lerp(p,head,.3f), (Vector3.up-x) * .095f,
                    look * .035f, Vector3.up, stalk, mint, .3f*sway, .6f*sway);
                Color tip = Color.Lerp(petal, pearl, dice.Pick(.1f,.4f));
                int heart = b.Add(head+n*(size*.38f), n, pearl, sway, .32f);
                for (int j = 0; j < 5; ++j)
                {
                    float angle = Tau * j / 5;
                    Vector3 ray = x * Mathf.Cos(angle) + y * Mathf.Sin(angle);
                    Vector3 side = Vector3.Cross(n, ray) * (size * .4f);
                    Vector3 middle = head + ray * (.6f * size) + n * (size * .13f);
                    Vector3 end = head + (ray + n * dice.Pick(.23f,.47f)) * size;
                    int k = b.Add(head, n, petal, sway, .32f);
                    b.Add(middle-side, n, petal, sway, .32f);
                    b.Add(end, n, tip, sway, .32f);
                    b.Add(middle+side, n, tip, sway, .32f);
                    b.Panel(k,k+1,k+2,k+3);
                    b.Add(head + ray*(size*.3f) + n*(size*.095f), n, gold, sway, .32f);
                }
                for (int j = 0; j < 5; ++j)
                    b.Face(heart,heart+5+5*j,heart+5+5*((j+1)%5));
            }
        }

        // Bake the foot and the sunward gaps into the existing shore atlas.
        // The stamps have a height channel, so the arcade below stays clear.
        internal void TreeShade(Vector3 foot,float height)
        {
            Vector3 cast=layout.zone switch {
                Shore.Isles=>new Vector3(-.49f,0,.28f),
                Shore.City=>new Vector3(.61f,0,-.36f),
                Shore.Sea=>new Vector3(.06f,0,-1),
                _=>new Vector3(.47f,0,.45f)
            };
            Contact(foot,.125f*height,.54f);
            Contact(foot,.30f*height,.24f);
            Vector3 shade=foot+cast*(height*.48f);
            var side=Vector3.Cross(Vector3.up,cast)*(.2f*height);
            Contact(shade,.37f*height,.30f);
            Contact(shade+side,.22f*height,.34f);
            Contact(shade-side+cast*(height*.12f),.21f*height,.32f);
        }

        public void Tree(Vector3 foot, float height, Color foliage, int seed = 1)
        {
            if(height<=0)return;
            var dice=new Seed(seed);
            int variant=foliage.r>foliage.g*1.12f?3:
                foliage.b>foliage.g*.72f?2:(seed&1)==0?0:1;
            ValleyProps.GardenTree(layout,this,foot,height,variant,dice.Pick(0,360),false);
        }

        // PierGarden.Horizon supplies the old crown centres. Root each tree in
        // its rock shelf or in the outer row, retaining the road openings.
        public void Copse(Vector3 p,float r,Color tint,int seed)
        {
            if(r<=0)return;
            var dice=new Seed(seed);
            bool belt=seed>=142;
            var foot=p;
            if(belt)foot.y=-1.88f;
            else foot.y-=r*.12f;
            float h=belt?p.y-foot.y+r*.83f:r*dice.Pick(1.38f,1.77f);
            int type=(seed&7) switch {
                0=>5,1=>0,2=>2,3=>4,4=>1,5=>0,6=>4,_=>tint.g>.52f?1:2
            };
            ValleyProps.GardenTree(layout,this,foot,h,type,dice.Pick(0,360),true);
            if(!belt&&seed%3==0){
                Vector3 tangent=Vector3.Cross(Vector3.up,(p-new Vector3(0,p.y,12)).normalized);
                Vector3 shrub=foot+tangent*r*.38f-Vector3.up*(r*.11f);
                ValleyProps.GardenTree(layout,this,shrub,h*.68f,type==2?0:2,dice.Pick(0,360),true);
            }
        }

        public void RidgeBelt(float radius, float height, Color baseTint, Color topTint, int seed)
        {
            const int count = 144;
            var dice = new Seed(seed);
            Vector3[] last = new Vector3[6];
            Vector3[] next = new Vector3[6];
            Color[] tone = { FootShade(baseTint),baseTint,Color.Lerp(baseTint,topTint,.23f),
                Color.Lerp(baseTint,topTint,.52f),topTint,FootShade(baseTint) };
            // Leave the southern valley open. Each ridge has its own skyline,
            // secondary spurs and a rolling shoulder before it drops out of sight.
            for (int i=0; i<=count; i++)
            {
                // The crossing bends west at z=-47 and returns to z=0 at
                // x=-88. Keep every western ridge north of that approach.
                float u = -1.435f + 3.425f*i/count;
                Vector3 dir = Radial(u-Mathf.PI*.5f);
                float wave = .68f + .19f*Mathf.Sin(7*u+seed) + .11f*Mathf.Sin(13*u-seed)
                             + .07f*Mathf.Sin(23*u+.34f*seed) + dice.Pick(-.04f,.04f);
                float h = height*wave;
                float d = radius+6*Mathf.Sin(9*u+seed)+dice.Pick(-2,2);
                var origin = new Vector3(0,0,12);
                for (int k=0; k<6; k++)
                {
                    float t=k*.25f;
                    float rise = k==0 || k==5 ? -7 : h*(t+dice.Pick(-.055f,.055f));
                    next[k] = origin + dir*(d-13+t*16 + dice.Pick(-1,1)) + Vector3.up*rise;
                    if (i==0 || k==0) continue;
                    var b=At(next[k]);
                    Flat(b,last[k-1],last[k],next[k],next[k-1],tone[k-1],tone[k],tone[k],tone[k-1]);
                }
                var swap=next; next=last; last=swap;
            }
        }

        // A small, baked local lighting pass for the unlit interior. The mobile
        // paint shader has only a sun pass, so an extra point light would be ignored.
        public void HearthLight(Vector3 origin)
        {
            var fire = new Vector3(0,1.14f,3.05f);
            foreach (var b in batches)
            {
                if (b.kind != Kind.Solid && b.kind != Kind.Silk) continue;
                for (int i=0; i<b.points.Count; i++)
                {
                    var p = b.points[i]-origin;
                    if (Mathf.Abs(p.x)>7.36f || p.z>5.68f || p.z< -5.72f || p.y<.074f || p.y>4.54f) continue;
                    var delta=fire-p;
                    float light=(.47f+.53f*Mathf.Max(0,Vector3.Dot(b.normals[i],delta.normalized))) /
                                (1+.29f*delta.sqrMagnitude);
                    float lamp=1/(1+(new Vector3(Mathf.Abs(p.x)-4.57f,p.y-3.57f,p.z+3.49f)).sqrMagnitude);
                    float edge=Mathf.Clamp01((p.z+5.72f)*.68f);
                    float heat=(light+lamp*.37f)*edge;
                    Color c=b.colors[i];
                    c.r=c.r*(1-.12f*edge+.62f*heat)+.27f*heat;
                    c.g=c.g*(1-.19f*edge+.38f*heat)+.084f*heat;
                    c.b=c.b*(1-.23f*edge)+.018f*heat;
                    b.colors[i]=c;
                }
            }
        }

        // A rounded rectangular profile with bevels at both ends. Face normals
        // remain planar, the small chamfer rolls the light round the edges.
        public void Joinery(Vector3 p, Vector3 size, float radius, Color color, Quaternion rotation)
        {
            Vector3 half=size*.5f;
            float r=Mathf.Min(radius,Mathf.Min(half.x,half.z)*.98f);
            float bevel=Mathf.Min(r*.67f,half.y*.74f);
            var b=At(p);
            const int sides=16;
            for (int j=0;j<4;j++)
            {
                int ring=b.points.Count;
                float sign=j<2?-1:1;
                bool rim=j==0 || j==3;
                float y=sign*(half.y-(rim?0:bevel));
                for (int k=0;k<sides;k++)
                {
                    float t=(k/4+(k%4)/3f)*Mathf.PI*.5f;
                    var outward=Radial(t);
                    var corner=Radial((k/4+.5f)*Mathf.PI*.5f);
                    var v=new Vector3(Mathf.Sign(corner.x)*(half.x-r),y,Mathf.Sign(corner.z)*(half.z-r));
                    v+=outward*(r-(rim?bevel:0));
                    var n=(outward+Vector3.up*(sign*(rim?1.82f:.19f))).normalized;
                    b.Add(p+rotation*v,rotation*n,j<2?FootShade(color):color);
                }
                if(j>0) Belt(b,ring-sides,ring,sides);
                if(j==3)
                {
                    Lid(b,ring-3*sides,sides,rotation*Vector3.down,FootShade(color),false);
                    Lid(b,ring,sides,rotation*Vector3.up,color,true);
                }
            }
        }
    }
}
