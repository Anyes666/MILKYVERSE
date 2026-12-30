using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // All published anchors are world-space. The other cottages retain
    // their original kit and collision. This one keeps the same tiled crown.
    internal static partial class ValleyCraft
    {
        const float Facade=.55f*Rad2Deg, R=2.84f, H=2.77f;
        static readonly Vector3 Center=HomeValley.Offset+P(11,1.30f,-31);
        static readonly Quaternion Turn=Quaternion.Euler(0,Facade,0);
        static readonly Vector3 Front=Turn*Vector3.back;
        internal static readonly Vector3 Out=Quaternion.Euler(0,Facade+45,0)*Vector3.back;
        internal static readonly Vector3 Door=Center+Front*R;
        internal static readonly Vector3 Threshold=Center+Front*1.91f;
        internal static readonly Vector3 Inner=Center+Out*2.02f;
        internal static readonly Vector3 Sill=Center+Out*2.98f+U(1.01f);
        internal static readonly Vector3 Book=At(.38f,-.51f);
        internal static Vector3 Outer=>Surface(Out*3.87f);
        internal static Vector3 Porch=>Surface(Front*4);
        internal static Vector3 At(float x,float z)=>Center+Turn*P(x,0,z);
        internal static bool IsCottage(Vector3 foot)=>(foot-Center).sqrMagnitude<.08f;
        // Along the two tight sides of the bookcase a fully retracted boom
        // can leave the hammer or the player's back in front of the lens.
        // Pull onto the open shoulder. At the rear wall, gain a little
        // height as well, so we can still see the next step and the door.
        // The door and the spaces between bookcases can reveal several
        // metres of corridor at once. Ease into a nearby obstruction from
        // either side of that narrow opening instead of snapping at its edge.
        static readonly Vector3 MillFloor=P(18.7f,.078f,31.4f);
        // A spinning blade can cross a camera ray between two frames. Limit
        // only that ray at the swept disk, leaving the entrance walkable.
        static float SailClearance(Vector3 focus,Vector3 axis,float distance)
        {
            var d=focus-P(18.7f,10.61f,27.53f);
            const float skin=.329f,radius=7.814f;
            float limit=distance+.105f;
            if(Abs(d.z)>limit+skin||Abs(d.x)>limit+radius||d.y+Max(0,axis.y*limit)<-radius)
                return distance;
            float enter=0,leave=limit;
            if(Abs(axis.z)<.00001f){if(Abs(d.z)>skin)return distance;}
            else
            {
                float a=(-skin-d.z)/axis.z,b=(skin-d.z)/axis.z;
                enter=Max(enter,Min(a,b));leave=Min(leave,Max(a,b));
                if(leave<enter)return distance;
            }
            float slope=axis.x*axis.x+axis.y*axis.y;
            float c=d.x*d.x+d.y*d.y-radius*radius;
            if(slope<1e-7f){if(c>0)return distance;}
            else
            {
                float dot=d.x*axis.x+d.y*axis.y;
                float disc=dot*dot-slope*c;
                if(disc<0)return distance;
                float root=Sqrt(disc);
                enter=Max(enter,(-dot-root)/slope);
                leave=Min(leave,(-dot+root)/slope);
            }
            return enter<=leave?Min(distance,Max(.58f,enter-.105f)):distance;
        }
        // At arm's length the usual 58 cm minimum orbit can leave the
        // lens within the bridge rail. Ease in before grazing the thin arch.
        static float BridgeWeight(Vector3 at)
        {
            if(at.x<=.36f||at.x>=15.64f||at.z<18.75f||at.z>29.25f)return 0;
            float x=InverseLerp(7.64f,5.73f,Abs(at.x-8));
            float z=InverseLerp(5.25f,3.42f,Abs(at.z-24));
            return SmoothStep(0,1,Min(x,z));
        }
        // Ease in before the view reaches a thin rail, a trunk, a jib
        // or a corner. The body collision sweep remains authoritative.
        internal static float CityEdgeWeight(Vector3 at)
        {
            float x=at.x+35,z=at.z-74;
            float cart=SmoothStep(0,1,InverseLerp(36,10,x*x+z*z));
            // The two stairways sit next to the ivy and cupola rooms.
            // Keep each indoor window's original low upward orbit.
            float street=InverseLerp(4.01f,3.06f,Abs(Abs(at.x)-30));
            float deck=Clamp((37-at.z)*.25f,0,7);
            street*=InverseLerp(-.15f,.82f,at.y-deck);
            float ramp=InverseLerp(21,16,Abs(at.z-23));
            return Max(cart,SmoothStep(0,1,Min(street,ramp)));
        }
        internal static float EdgeOrbit(Shore zone,Vector3 focus,Vector3 axis,float distance)
        {
            if(distance<=.58f)return distance;
            float w=0;
            if(zone==Shore.Pier){
                w=BridgeWeight(focus);
                float x=focus.x-18.7f,z=focus.z-31.4f;
                w=Max(w,SmoothStep(0,1,InverseLerp(146,60,x*x+z*z)));
            }else if(zone==Shore.City){
                w=Max(CityEdgeWeight(focus),SmoothStep(0,1,InverseLerp(75,82,focus.z)));
            }else if(zone==Shore.Isles){
                w=SmoothStep(0,1,InverseLerp(25,32,focus.z));
            }
            if(w<.001f)return distance;
            const int solids=(1<<8)|(1<<9);
            float b=distance;
            // Both sides have the same envelope, so a sudden reversal or
            // holding still cannot make the obstruction disappear.
            const float c=.998629535f,s=.052335956f;
            var right=axis;var left=axis;
            for(int i=1;i<=22;i++)
            {
                float cost=.112f*i+.0144f*i*i;
                if(cost+.58f>=b)break;
                right=new Vector3(right.x*c+right.z*s,right.y,right.z*c-right.x*s);
                left=new Vector3(left.x*c-left.z*s,left.y,left.z*c+left.x*s);
                for(int side=0;side<2;side++)
                {
                    var sample=side==0?right:left;
                    float range=b-cost;
                    if(range<=.58f)break;
                    if(zone==Shore.City&&focus.z>78)
                        b=Min(b,CityGarden.GardenEye(focus,sample,range,.21f)+cost);
                    if(zone==Shore.Pier&&focus.x>8)
                        b=Min(b,SailClearance(focus,sample,range)+cost);
                    if(Physics.SphereCast(focus,.21f,sample,out var obstacle,range+.08f,solids,QueryTriggerInteraction.Ignore))
                        b=Min(b,Max(.58f,obstacle.distance-.105f)+cost);
                }
            }
            return Lerp(distance,b,w);
        }

        internal static void BridgeLens(ref Vector3 eye,Vector3 focus,ref Quaternion rotation,float boom,float w)
        {
            if(w<=.0001f||boom>=3.55f)return;
            const float r=.128f;
            const int obstacles=(1<<8)|(1<<9);
            var toEye=eye-focus;
            float arm=toEye.magnitude;
            if(arm<.001f)return;
            if(Physics.SphereCast(focus,r,toEye/arm,out var back,arm+.024f,obstacles,QueryTriggerInteraction.Ignore))
                eye=focus+toEye*(Max(.045f,back.distance-.023f)/arm);
            float lift=1.50f*w*SmoothStep(0,1,InverseLerp(3.55f,.54f,boom));
            if(lift<.0005f)return;
            if(Physics.SphereCast(eye,r,Vector3.up,out var roof,lift+.024f,obstacles,QueryTriggerInteraction.Ignore))
                lift=Max(0,roof.distance-.023f);
            var raised=eye+Vector3.up*lift;
            var sweep=raised-focus;
            if(Physics.SphereCast(focus,r,sweep.normalized,out var brace,sweep.magnitude+.021f,obstacles,QueryTriggerInteraction.Ignore))
                raised=focus+sweep.normalized*Max(.045f,brace.distance-.022f);
            eye=raised;
            if((eye-focus).sqrMagnitude>.0001f)rotation=Quaternion.LookRotation(focus-eye,Vector3.up);
        }
        internal static float RoomOrbit(Vector3 focus,Vector3 axis,float distance)
        {
            if(focus.z>16f&&focus.z<39f&&focus.x>0&&focus.x<37.6f)
                distance=SailClearance(focus,axis,distance);
            var diff=focus-Center;
            if(diff.sqrMagnitude>17.64f)diff=focus-MillFloor;
            if(diff.sqrMagnitude>17.64f||distance<=.58f)return distance;
            float inside=SmoothStep(0,1,InverseLerp(3.72f,2.49f,new Vector2(diff.x,diff.z).magnitude));
            if(inside<=.001f)return distance;
            const int solid=(1<<8)|(1<<9);
            float span=Min(2.53f,distance);
            for(int i=1;i<=11;i++){
                float padding=i*.064f+.0098f*i*i;
                if(padding+.58f>=span)break;
                for(int side=-1;side<=1;side+=2){
                    var look=Quaternion.Euler(0,i*side*3.8f,0)*axis;
                    if(Physics.SphereCast(focus,.21f,look,out var stop,span-padding+.11f,solid,QueryTriggerInteraction.Ignore))
                        span=Min(span,Max(.58f,stop.distance-.105f)+padding);
                }
            }
            return Lerp(distance,span,inside);
        }
        internal static float AisleLift(Vector3 focus,float boom,float pitch)
        {
            if(boom>=1.48f)return 0;
            float bridge=BridgeWeight(focus);
            if(bridge>0)return bridge*SmoothStep(0,1,InverseLerp(1.48f,.58f,boom));
            if((focus-MillFloor).sqrMagnitude<=17.64f)
                return SmoothStep(0,1,InverseLerp(1.48f,.58f,boom))*InverseLerp(57f,21f,pitch);
            if((focus-Center).sqrMagnitude>15.6f)return 0;
            float back=(Quaternion.Inverse(Turn)*(focus-Center)).z;
            return SmoothStep(0,1,InverseLerp(.35f,1.35f,back))
                *SmoothStep(0,1,InverseLerp(1.48f,.58f,boom))*InverseLerp(57f,21f,pitch);
        }
        internal static void ClearView(ref Vector3 eye,Vector3 focus,ref Quaternion rotation,float boom,float lift)
        {
            float bridge=BridgeWeight(focus);
            if(bridge>0){BridgeLens(ref eye,focus,ref rotation,boom,bridge);return;}
            if(boom>=1.85f)return;
            bool mill=(focus-MillFloor).sqrMagnitude<=17.64f;
            if(!mill&&(focus-Center).sqrMagnitude>15.6f)return;
            const int solid=(1<<8)|(1<<9);
            const float radius=.138f;
            var arm=eye-focus;
            if(Physics.SphereCast(focus,radius,arm.normalized,out var back,arm.magnitude+.023f,solid,
                QueryTriggerInteraction.Ignore))
                eye=focus+arm.normalized*Max(.035f,back.distance-.022f);
            float shift=SmoothStep(.706f,0,InverseLerp(.65f,1.85f,boom));
            // The back aisle can be narrower than the full offset. Limit the
            // shoulder shift by the depth actually left after the wall sweep.
            float remaining=Vector3.Dot(eye-focus,rotation*Vector3.back);
            shift=Min(shift,Max(.0f,remaining)*.438f);
            var right=rotation*Vector3.right;
            var origin=eye;
            float Reach(Vector3 dir)
            {
                float dist=shift;
                if(Physics.SphereCast(origin,radius,dir,out var side,dist+.022f,solid,QueryTriggerInteraction.Ignore))
                    dist=Max(0,side.distance-.022f);
                var span=origin+dir*dist-focus;
                if(Physics.SphereCast(focus,radius,span.normalized,out _,span.magnitude,solid,QueryTriggerInteraction.Ignore))
                    return 0;
                return dist;
            }
            float offset=Reach(right);
            if(offset<shift*.84f&&shift>.01f){
                float left=Reach(-right);
                // Roll behind the head between shoulders rather than jumping
                // straight from one side to the other at a single threshold.
                offset=Lerp(-left,offset,SmoothStep(0,1,offset/(shift*.84f)));
            }
            eye=origin+right*offset;
            // The window and jamb can be closer than the minimum camera
            // boom. Measure the second sweep instead of trusting that floor.
            // Use the space above the shoulder when a sideways move would
            // leave the lens inside a hood or the player's weapon.
            float close=SmoothStep(0,1,InverseLerp(1.41f,.43f,Min(boom,remaining)));
            float rise=Min(Max(.79f*lift,1.09f*close),Max(0,(mill?MillFloor.y+2.44f:Center.y+2.12f)-eye.y));
            if(rise<=.003f)return;
            if(Physics.SphereCast(eye,radius,Vector3.up,out var roof,rise+.024f,solid,QueryTriggerInteraction.Ignore))
                rise=Max(0,roof.distance-.024f);
            var raised=eye+Vector3.up*rise;
            var path=raised-focus;
            if(rise<.003f||Physics.SphereCast(focus,radius,path.normalized,out _,path.magnitude,solid,QueryTriggerInteraction.Ignore))
                return;
            eye=raised;
            var up=rotation*Vector3.up;
            var ahead=rotation*Vector3.forward;
            float pitch=Atan2(rise*.535f*up.y,Max(.22f,remaining-rise*.535f*ahead.y))*Rad2Deg;
            rotation*=Quaternion.Euler(Min(48f,pitch),0,0);
        }
        internal static bool ClearApron(Vector3 foot)
        {
            Vector3 local=Quaternion.Inverse(Turn)*(foot-Center);
            return local.sqrMagnitude<3.31f*3.31f ||
                (Abs(local.x)<1.12f&&local.z<0&&local.z> -4.74f);
        }
        static Vector3 Surface(Vector3 d)=>HomeValley.Point(11+d.x,-31+d.z);
        static Vector3 P(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 U(float y)=>Vector3.up*y;
        static Vector3 Round(float a,float y,float radius)=>P(Sin(a)*radius,y,-Cos(a)*radius);
        // Alpha tags the opaque wood and plaster batches for local grain.
        static readonly Color Cedar=C("99553648"), Bark=C("58333148"), Maple=C("c17a4448"), Walnut=C("733d2d48"),
            Caramel=C("e4a05a48"), Paper=C("ffe1ac"), Chalk=C("ffe7be9c"), Cream=C("fff1ce"),
            Teal=C("1d6866"), Lagoon=C("37928c"), Red=C("c44136"), Gold=C("efb654"), Oil=C("ffdf7d"),
            Ink=C("35313b"), Moss=C("507c45"), Leaf=C("91ad43"), Violet=C("665380");

        static Transform Child(Transform root,string name,Vector3 p,Quaternion q)
        {
            var t=new GameObject(name).transform;
            t.SetParent(root,false);t.localPosition=p;t.localRotation=q;
            return t;
        }

        internal static void Build(TideLayout w,TideArt shared)
        {
            var shell=Child(w.root,"溪边红屋 · 榫架与陶檐",Center,Turn);
            TideArt Part(Transform t)=>new TideArt(new TideLayout(Shore.Pier,t),shared);
            var a=Part(shell);
            Floor(a,shell);
            Vault(a);
            for(int i=0;i<8;i++)Bay(a,i);
            a.Finish();

            var casement=Child(shell,"迎溪窗 · 顶轴",Quaternion.Euler(0,45,0)*P(0,2.28f,-2.98f),
                Quaternion.Euler(0,45,0));
            w.valley.sash=Child(casement,"翻窗 · 扶梁",Vector3.zero,Quaternion.identity);
            var moving=Part(w.valley.sash);
            Sash(moving);
            // The upper lattice retracts with the hinge. The bottom rail is
            // a grip, never a sweeping solid that could trap a nearby player.
            moving.Block(P(0,-.409f,0),P(1.54f,.818f,.087f));
            moving.Finish();

            var fit=Child(shell,"溪边红屋 · 窗前手稿",Vector3.zero,Quaternion.identity);
            var b=Part(fit);
            Furnish(b);
            b.Finish();

            var finish=new Material(Resources.Load<Shader>("ValleyCraft/Joinery"));
            shared.Own(finish);
            finish.SetTexture("_Brush",shared.Paint.GetTexture("_Brush"));
            finish.SetColor("_Mist",w.mist);
            finish.SetVector("_Air",new Vector4(w.fogStart,1f/Max(1,w.fogEnd-w.fogStart),0,0));
            foreach(var renderer in shell.GetComponentsInChildren<MeshRenderer>())
                if(renderer.sharedMaterial==shared.Paint)renderer.sharedMaterial=finish;

            // The desk, journal pages and shelf are one detail group. All
            // collision stays independent of distance.
            var lod=fit.gameObject.AddComponent<LODGroup>();
            lod.SetLODs(new[]{new LOD(.123f,fit.GetComponentsInChildren<Renderer>())});
            lod.RecalculateBounds();
        }

        // Clip each board to the actual octagonal footprint, including the
        // thin expansion joints. The collider uses the same eight corners.
        static void Floor(TideArt a,Transform root)
        {
            const float radius=2.925f;
            float Extent(float x)=>Min(radius,radius*1.41421356f-Abs(x));
            for(int j=0;j<8;j++){
                var q=Quaternion.Euler(0,45*j,0);
                var u=q*P(-radius*.41421356f,-.018f,-radius);
                var v=q*P(radius*.41421356f,-.018f,-radius);
                a.Tri(U(-.018f),v,u,Bark);
                a.Quad(u-U(.33f),u,v,v-U(.33f),Bark);
            }
            for(int k=0;k<24;k++){
                float l=(k-12)*radius/12+.004f,r=l+radius/12-.008f;
                float s=Extent(l),t=Extent(r);
                var wood=Color.Lerp(Cedar,Caramel,.44f+.18f*Sin(3.78f*k));
                a.Quad(P(l,0,-s),P(l,0,s),P(r,0,t),P(r,0,-t),wood);
                float seam=Sin(k*2.8f)*1.14f;
                a.Quad(P(l,.002f,seam),P(l,.002f,seam+.009f),P(r,.002f,seam+.009f),P(r,.002f,seam),Walnut);
                for(int side=-1;side<=1;side+=2){
                    var pin=P((l+r)/2,.001f,seam+side*.051f);
                    a.Rod(pin,pin+U(.005f),.012f,.009f,Bark,6);
                }
            }
            // A convex polygon uses the same vertices as the visual deck.
            var deck=new GameObject("红屋 · 八角地板"){layer=8};
            deck.transform.SetParent(root,false);
            var points=new Vector3[9];var faces=new int[24];
            for(int j=0;j<8;j++){
                points[j+1]=Quaternion.Euler(0,j*45,0)*P(-radius*.41421356f,0,-radius);
                faces[j*3]=0;faces[j*3+1]=j+1;faces[j*3+2]=(j+1)%8+1;
            }
            var mesh=new Mesh{name=deck.name,vertices=points,triangles=faces};
            a.Own(mesh);deck.AddComponent<MeshCollider>().sharedMesh=mesh;
            a.Floor(P(0,0,-3.02f),new Vector2(1.93f,.45f),.23f,Cedar);
            a.Floor(P(0,-.078f,-3.37f),new Vector2(2.13f,.34f),.18f,Maple);
            a.Box(P(0,-.016f,-3.243f),P(1.93f,.03f,.022f),Caramel);
        }

        static void Vault(TideArt a)
        {
            // Continuous radial soffit behind the original five shingle tiers.
            const int n=32;
            for(int i=0;i<n;i++){
                float l=i*PI*2/n,r=(i+1)*PI*2/n;
                var u=Round(l,2.76f,3.40f);var v=Round(r,2.76f,3.40f);
                var x=Round(l,3.65f,2.29f);var y=Round(r,3.65f,2.29f);
                var color=i%2==0?Walnut:Cedar;
                a.Quad(u,v,y,x,color);
                a.Tri(x,y,U(4.19f),color);
                a.Beam(u,v,.105f,.16f,Bark);
                a.Rod(u-U(.068f),v-U(.068f),.021f,.021f,Maple,6);
                if(i%2==0){
                    a.Beam(u-U(.039f),x-U(.043f),.094f,.117f,Bark);
                    a.Beam(x-U(.043f),U(4.09f),.096f,.114f,Bark);
                }
            }
            a.Rod(U(3.97f),U(4.18f),.28f,.43f,Teal,16);
            a.Rod(U(3.91f),U(3.99f),.22f,.30f,Gold,16);
            Lantern(a,U(3.02f),.89f);
            a.Block(U(3.97f),P(4.6f,.12f,4.6f));
        }

        static void Lantern(TideArt a,Vector3 basePoint,float drop)
        {
            Vector3 L(float h)=>basePoint+U(h);
            a.Rod(L(.28f),L(drop),.016f,.016f,Bark,6);
            a.Rod(L(.33f),L(.39f),.18f,.076f,Teal,8);
            a.Rod(L(.30f),L(.33f),.19f,.19f,Gold,8);
            a.Rod(L(.056f),L(.30f),.124f,.139f,Oil,8);
            for(int j=0;j<4;j++){
                var q=Round(j*PI*.5f,0,.135f);
                a.Rod(L(.053f)+q,L(.31f)+q,.014f,.014f,Bark,5);
            }
            a.Rod(L(0),L(.064f),.087f,.16f,Teal,8);
            a.Rod(L(-.093f),L(.01f),.039f,.017f,Gold,6);
            a.Glow(L(.175f),.49f,C("ffc05ca9"));
        }

        static void Bay(TideArt a,int bay)
        {
            float yaw=bay*45;
            Quaternion q=Quaternion.Euler(0,yaw,0);
            Vector3 F(float x,float y,float d=0)=>q*P(x,y,-R-d);
            void Plank(float x,float y,float w,float h,float depth,Color tint,float d=0)
                =>a.Box(F(x,y,d),P(w,h,depth),tint,yaw);
            void Stop(float x,float y,float w,float h,float depth,float d=0)
                =>a.Block(F(x,y,d),P(w,h,depth),yaw);
            bool door=bay==0,awning=bay==1;
            float opening=door?.94f:awning?.815f:.641f;
            const float span=1.18f;
            float top=door?2.44f:awning?2.30f:2.085f;
            float sill=awning?.99f:.948f;
            for(int side=-1;side<=1;side+=2){
                float x=side*(span+opening)*.5f;
                Plank(x,H*.5f,span-opening,H,.198f,Chalk);
                Plank(side*opening,top*.5f,.102f,top,.285f,Cedar);
                if(door){
                    Stop(x,H*.5f,span-opening+.078f,H,.274f);
                    Plank(side*opening,.158f,.15f,.32f,.34f,Teal);
                    Plank(side*opening,.32f,.166f,.047f,.35f,Gold);
                }
            }
            Plank(0,(top+H)*.5f,opening*2,H-top,.198f,Chalk);
            Plank(0,H-.069f,2.427f,.163f,.354f,Bark);
            Plank(0,top,2*opening+.14f,.119f,.298f,Walnut);
            Plank(0,top+.054f,2*opening+.22f,.036f,.32f,Maple);
            Plank(-span,H*.5f,.219f,H,.30f,Bark);
            Plank(-span,.20f,.262f,.46f,.37f,Teal);
            Plank(-span,.432f,.274f,.052f,.391f,Gold);
            a.Beam(F(-span,2.25f,.107f),F(-.829f,2.715f,.43f),.113f,.116f,Cedar);
            a.Beam(F(-span,2.29f,-.079f),F(-.784f,2.68f,-.33f),.115f,.125f,Bark);
            if(door){
                Stop(0,(H+top)*.5f,opening*2,H-top,.31f);
                for(int j=0;j<16;j++){
                    Vector3 Arch(float i)=>F(.943f*Cos(PI*i/16),1.75f+.693f*Sin(PI*i/16),.04f);
                    var u=Arch(j);var v=Arch(j+1);
                    a.Beam(u,v,.187f,.186f,Walnut);
                    a.Rod(u+q*P(0,0,-.099f),v+q*P(0,0,-.099f),.029f,.029f,Caramel,6);
                    var upperU=u+U(top-u.y);
                    var upperV=v+U(top-v.y);
                    var inward=q*P(0,0,.131f);
                    a.Quad(u,v,upperV,upperU,Chalk);
                    a.Quad(v+inward,u+inward,upperU+inward,upperV+inward,Chalk);
                    if(j%2==0){
                        var stud=u+q*P(0,0,-.113f);
                        a.Rod(stud,stud+q*P(0,0,-.031f),.034f,.024f,Gold,6);
                    }
                }
                Vine(a);
                Lantern(a,F(1.078f,1.871f,.283f),.83f);
                return;
            }
            // A sill, the deep timber reveal and the lintel form a real
            // through-opening. Collision prevents vaulting out of the window.
            if(awning){
                // The projecting beam is a little deeper than the rail.
                // At jump apex the capsule would otherwise slide a few
                // millimetres around two aligned edges and snag on landing.
                Stop(0,.573f,span*2,1.146f,.269f);
                Stop(0,(H+2.18f)*.5f,span*2,H-2.18f,.396f);
                Plank(0,1.089f,opening*2,.111f,.125f,Teal,-.05f);
                Plank(0,1.145f,opening*2,.021f,.14f,Maple,-.05f);
                Plank(0,2.225f,opening*2,.094f,.276f,Walnut,-.058f);
                for(int side=-1;side<=1;side+=2)
                    Stop(side*(span+opening)*.5f,H*.5f,span-opening+.084f,H,.282f);
            }else Stop(0,H*.5f,span*2,H,.276f);
            Plank(0,sill*.5f,opening*2,sill,.198f,Chalk);
            Plank(0,sill,opening*2+.194f,.097f,.51f,Walnut);
            Plank(0,sill+.041f,opening*2+.221f,.038f,.542f,Maple);
            Plank(0,.169f,span*2,.403f,.259f,Teal);
            Plank(0,.39f,span*2,.068f,.278f,Maple);
            Plank(0,.515f,span*2,.075f,.213f,Cedar);
            for(int k=-2;k<=2;k++){
                var p=F(.39f*k,.176f,.137f);
                a.Cube(p,P(.137f,.137f,.018f),q*Quaternion.AngleAxis(45,Vector3.forward),Gold);
                a.Cube(p+q*P(0,0,-.014f),P(.086f,.086f,.02f),q*Quaternion.AngleAxis(45,Vector3.forward),Lagoon);
            }
            if(awning){
                for(int s=-1;s<=1;s+=2){
                    var pin=F(s*.59f,2.28f,.14f);
                    a.Rod(pin-q*P(.093f,0,0),pin+q*P(.093f,0,0),.055f,.055f,Gold,8);
                }
                return;
            }
            // Fine spoke lights. Both the outside and interior rim are solid.
            Plank(0,1.446f,.044f,.902f,.074f,Walnut);
            Plank(0,1.762f,1.282f,.049f,.082f,Cedar);
            for(int j=0;j<6;j++){
                float b=j*PI/5f;
                a.Rod(F(0,1.762f),F(.575f*Cos(b),1.762f+.288f*Sin(b)),.023f,.023f,Cedar,6);
            }
            for(int j=0;j<12;j++){
                Vector3 Curve(int k)=>F(.593f*Cos(k*PI/12),1.762f+.286f*Sin(k*PI/12));
                a.Rod(Curve(j),Curve(j+1),.034f,.034f,Maple,6);
            }
            if(bay==3||bay==6)Lantern(a,F(.923f,1.81f,.25f),.91f);
            if(bay==2||bay==4||bay==7)Planter(a,q);
        }

        static void Vine(TideArt a)
        {
            // The hanging stem follows the outer stile, well clear of the hinge.
            Vector3 V(float t)=>P(-1.033f+.066f*Sin(t*16)+.422f*t*t*t,1.06f+t*1.448f,-3.039f-.023f*Cos(t*14));
            for(int j=0;j<22;j++){
                var p=V(j/22f);var n=V((j+1)/22f);
                a.Rod(p,n,.019f,.016f,Moss,5);
                float k=j*2.43f;
                var axis=P(Cos(k),Sin(k)*.86f,-.33f);
                var spread=P(-Sin(k),Cos(k),0)*.049f;
                var m=p+axis*.078f-P(0,0,.014f);
                a.Sail(p,m+spread,p+axis*.163f,m-spread,j%3==0?Leaf:Moss,0,.008f,.017f,.008f);
                if(j%4!=2)continue;
                var center=p+P(.036f*Cos(k),0,-.059f);
                for(int i=0;i<6;i++){
                    var ray=P(Cos(i*PI/3+k),Sin(i*PI/3+k),0)*.065f;
                    var side=Vector3.Cross(ray,Vector3.forward)*.37f;
                    a.Sail(center,center+ray*.57f+side,center+ray,center+ray*.57f-side,Cream,0,.005f,.008f,.005f);
                }
                a.Ball(center-P(0,0,.013f),P(.027f,.026f,.015f),Gold,7);
            }
        }

        static void Sash(TideArt a)
        {
            void Slat(float x,float y,float w,float h,float depth,Color color,float z=0)
                =>a.Box(P(x,y,z),P(w,h,depth),color);
            for(int sign=-1;sign<=1;sign+=2){
                Slat(sign*.744f,-.58f,.101f,1.171f,.116f,Teal);
                Slat(sign*.66f,-.6f,.022f,1.13f,.074f,Gold);
                Slat(sign*.231f,-.58f,.034f,1.11f,.07f,Cedar);
                Slat(sign*.566f,-1.087f,.061f,.159f,.162f,Gold);
            }
            Slat(0,-.047f,1.53f,.097f,.12f,Walnut);
            Slat(0,-.37f,1.456f,.047f,.084f,Maple);
            Slat(0,-.914f,1.456f,.076f,.095f,Teal);
            Slat(0,-1.00f,1.453f,.118f,.086f,Maple);
            Slat(0,-1.102f,1.566f,.114f,.147f,Walnut);
            for(int j=-2;j<=2;j++){
                a.Cube(P(j*.27f,-.999f,-.045f),P(.076f,.076f,.019f),Quaternion.Euler(0,0,45),Oil);
            }
            for(int side=-1;side<=1;side+=2){
                Vector3 Handle(int j)=>P(.167f*Cos(PI*j/8),-1.104f,side*(.058f+.086f*Sin(PI*j/8)));
                for(int j=0;j<8;j++)a.Rod(Handle(j),Handle(j+1),.025f,.025f,Gold,7);
            }
        }

        static void Planter(TideArt a,Quaternion q)
        {
            Vector3 F(float x,float y,float d)=>q*P(x,y,-R-d);
            a.Box(F(0,.786f,.263f),P(1.325f,.234f,.297f),Teal,q.eulerAngles.y);
            a.Box(F(0,.89f,.257f),P(1.37f,.041f,.34f),Maple,q.eulerAngles.y);
            for(int i=-6;i<=6;i++){
                float ang=i*7.91f;
                var foot=F(.092f*i,.916f,.287f);
                var head=F(.092f*i+.051f*Sin(ang),1.046f+.08f*Cos(ang),.31f+.078f*Sin(i));
                a.Rod(foot,head,.014f,.009f,Moss,4);
                for(int k=-1;k<=1;k+=2){
                    var tip=foot+q*P(.083f*k,.064f+.049f*Cos(ang),-.173f);
                    var mid=(foot+tip)*.5f+U(.058f);
                    a.Sail(foot,mid+q*P(.05f,0,0),tip,mid-q*P(.05f,0,0),i%3==0?Leaf:Moss,0,.016f,.022f,.016f);
                }
                if(i%3==1)continue;
                for(int j=0;j<5;j++){
                    var s=q*P(.059f*Cos(ang+j*PI*.4f),.059f*Sin(ang+j*PI*.4f),0);
                    var m=Vector3.Cross(s,q*Vector3.back)*.43f;
                    a.Sail(head,head+s*.63f+m,head+s,head+s*.63f-m,i%2==0?Cream:Red,.012f,.015f,.018f,.015f);
                }
                a.Ball(head+q*P(0,0,-.015f),P(.024f,.024f,.024f),Gold,6);
            }
        }
    }
}
