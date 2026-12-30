using System;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Weighted A* on the authored metre grid. Other shores sample the actual
    // walk layers lazily, keeping the street above the canal separate from it.
    sealed class TideNavigation
    {
        const int Blocked=255,Unknown=254;
        readonly int width,depth,plane,layers;
        readonly bool village;
        readonly Vector3 corner;
        readonly byte[] floor;
        readonly int[] cost;
        readonly sbyte[] back;
        readonly List<(int cell,int cost,int score)> heap=new List<(int,int,int)>();
        readonly RaycastHit[] hits=new RaycastHit[16];
        readonly List<Vector3> reverse=new List<Vector3>();
        static readonly int[] DX={1,0,-1,0,1,-1,-1,1},DZ={0,1,0,-1,1,1,-1,-1};

        readonly bool lake,raised;
        public TideNavigation(byte[] atlas,bool village=false,bool north=false,bool southLane=false)
        {
            this.village=village; lake=north;raised=southLane;
            bool old=atlas!=null;
            width=old?1024:lake?140:352;depth=old?920:lake?132:352;
            plane=width*depth;layers=old?1:2;
            corner=old?HomeValley.Offset+new Vector3(-430,-12,-254):lake?HomeValley.Offset+new Vector3(-65,-12,459):new Vector3(-176,-15,-140);
            floor=atlas??new byte[plane*layers];
            if(!old)Array.Fill(floor,(byte)Unknown);
            cost=new int[floor.Length];back=new sbyte[floor.Length];
        }

        // The old single-layer grid cannot represent the stream bed and
        // deck at once. Keep a walkable centre lane and leave the exposed
        // edges and the rails out of automatic routes. Manual travel is unchanged.
        public void DeckLane(Vector3 start,Vector3 end,int shoulder)
        {
            var a=start-corner;var b=end-corner;
            int z=RoundToInt(a.z),x0=RoundToInt(a.x),x1=RoundToInt(b.x),y=RoundToInt(a.y*4);
            if(layers!=1||x0<0||x1>=width||x0>x1||shoulder<0||z<shoulder||z>=depth-shoulder||
               z!=RoundToInt(b.z)||y<0||y>=Unknown||y!=RoundToInt(b.y*4))
                throw new ArgumentOutOfRangeException(nameof(start),"Deck outside the valley grid");
            int row=z*width;
            for(int i=row+x0;i<=row+x1;i++){
                floor[i]=(byte)y;
                for(int side=1;side<=shoulder;side++)
                    floor[i-side*width]=floor[i+side*width]=Blocked;
            }
        }

        // Only the in-memory copy of the old metre atlas is edited. The
        // boardwalk has its own graph. Route cross traffic around the foot
        // and leave the low ground open once there is headroom underneath.
        public void ReserveRamp(Vector3 start,Vector3 end,float halfWidth)
        {
            var a=start-corner;var b=end-corner;
            if(layers!=1||b.z<=a.z||a.x!=b.x)throw new ArgumentException("Ramp must run north");
            for(int z=Max(1,CeilToInt(a.z-1.5f));z<=Min(depth-2,FloorToInt(b.z+1));z++){
                float deck=Lerp(a.y,b.y,(z-a.z)/(b.z-a.z));
                for(int x=Max(1,CeilToInt(a.x-halfWidth-1.4f));x<=Min(width-2,FloorToInt(a.x+halfWidth+1.4f));x++){
                    int i=z*width+x;
                    if(floor[i]!=Blocked&&deck-floor[i]*.25f<3.2f)floor[i]=Blocked;
                }
            }
        }

        int Height(int index)
        {
            if(layers==1||floor[index]!=Unknown)return floor[index];
            int k=index%plane;
            Vector3 start=corner+new Vector3(k%width,63,k/width);
            // Treat the threshold and the line of posts as a single
            // obstacle when planning. A target in front of a gate must
            // never be approached through the gate from behind.
            if(village)foreach(var g in TideLayout.Gates){
                if(Abs(start.z-g.z)>1||Abs(start.x-g.x)>4)continue;
                floor[k]=floor[k+plane]=Blocked;
                return Blocked;
            }
            int n=Physics.RaycastNonAlloc(start,Vector3.down,hits,64,1<<8,QueryTriggerInteraction.Ignore);
            int lo=Blocked,hi=-1;
            for(int j=0;j<n;j++){
                var h=hits[j];
                if(h.normal.y<.62f)continue;
                var p=h.point;
                if(lake&&(h.collider is MeshCollider||!FrostLanding.Here(p)))continue;
                // Allow for walls between metre samples, e.g. the 32 cm
                // workshop wall whose centre lies exactly on a half metre.
                float clearance=village||lake ? .43f : .30f;
                if(Physics.CheckCapsule(p+Vector3.up*.34f,p+Vector3.up*1.27f,clearance,1<<9,QueryTriggerInteraction.Ignore))continue;
                int y=Clamp(RoundToInt((p.y-corner.y)*4),0,253);
                lo=Min(lo,y);hi=Max(hi,y);
            }
            if(village&&hi>=0&&PierGarden.OnDeckGrid(start))lo=hi;
            // The stone steps and two abutments sit directly on a foundation.
            // A low step is the usable surface even before its rise exceeds
            // the 75 cm threshold for a second independent passage.
            if(raised&&hi>=0&&RoseDistrict.Raised(start))lo=hi;
            floor[k]=(byte)lo;floor[k+plane]=(byte)(hi-lo>3?hi:Blocked);
            return floor[index];
        }

        Vector3 Position(int i)=>corner+new Vector3(i%width,floor[i]*.25f,(i%plane)/width);
        int Closest(Vector3 point)
        {
            var p=point-corner;
            int x=RoundToInt(p.x),z=RoundToInt(p.z),best=-1;
            float error=float.PositiveInfinity;
            for(int r=0;r<=7;r++){
                for(int j=z-r;j<=z+r;j++)for(int i=x-r;i<=x+r;i++){
                    if(i<1||j<1||i>=width-1||j>=depth-1||Max(Abs(i-x),Abs(j-z))!=r)continue;
                    for(int l=0;l<layers;l++){
                        int k=j*width+i+l*plane;
                        if(Height(k)==Blocked)continue;
                        var diff=Position(k)-point;
                        float score=diff.sqrMagnitude+diff.y*diff.y*1.4f;
                        if(score<error){error=score;best=k;}
                    }
                }
                if(error<(r+.48f)*(r+.48f))break;
            }
            return best;
        }
        void Push(int cell,int g,int score)
        {
            int i=heap.Count;heap.Add(default);
            while(i>0){
                int parent=(i-1)/2;
                if(heap[parent].score<=score)break;
                heap[i]=heap[parent];i=parent;
            }
            heap[i]=(cell,g,score);
        }
        int Pop()
        {
            var first=heap[0];int n=heap.Count-1;
            var tail=heap[n];heap.RemoveAt(n);
            if(n>0){
                int i=0;
                while(i*2+1<n){
                    int c=i*2+1;
                    if(c+1<n&&heap[c+1].score<heap[c].score)c++;
                    if(heap[c].score>=tail.score)break;
                    heap[i]=heap[c];i=c;
                }
                heap[i]=tail;
            }
            return cost[first.cell]==first.cost?first.cell:-1;
        }
        bool StepAt(int k,int y)
        {
            for(int l=0;l<layers;l++){
                int h=Height(k+l*plane);
                if(h!=Blocked&&Abs(h-y)<=3)return true;
            }
            return false;
        }
        public bool Plan(Vector3 start,Vector3 goal,List<Vector3> output)
        {
            int from=Closest(start),to=Closest(goal);
            if(from<0||to<0)return false;
            Array.Clear(cost,0,cost.Length);heap.Clear();
            int gx=to%width,gz=(to%plane)/width;
            cost[from]=1;Push(from,1,1);
            while(heap.Count>0){
                int a=Pop();if(a<0)continue;
                if(a==to){
                    reverse.Clear();
                    for(int i=a;i!=from;){
                        reverse.Add(Position(i));
                        int dir=back[i]&7;
                        i=i%plane-DX[dir]-DZ[dir]*width+(back[i]>>3)*plane;
                    }
                    for(int i=reverse.Count-1;i>=0;i--)output.Add(reverse[i]);
                    return true;
                }
                int baseCell=a%plane,x=a%width,z=baseCell/width,h=floor[a],g=cost[a];
                cost[a]=-1;
                for(int d=0;d<8;d++){
                    int u=x+DX[d],v=z+DZ[d];
                    if(u<=0||u>=width-1||v<=0||v>=depth-1)continue;
                    if(d>=4&&(!StepAt(baseCell+DX[d],h)||!StepAt(baseCell+DZ[d]*width,h)))continue;
                    for(int l=0;l<layers;l++){
                        int b=v*width+u+l*plane;
                        if(cost[b]<0)continue;
                        int y=Height(b),rise=Abs(h-y);
                        if(y==Blocked||rise>(d<4?3:4))continue;
                        int next=g+(d<4?10:14)+rise;
                        if(cost[b]>0&&next>=cost[b])continue;
                        cost[b]=next;back[b]=(sbyte)(d+8*(a/plane));
                        int dx=Abs(u-gx),dz=Abs(v-gz);
                        Push(b,next,next+12*Max(dx,dz)+5*Min(dx,dz));
                    }
                }
            }
            return false;
        }
    }

    public sealed partial class TideGame
    {
        TideLayout guideArea;
        TideNavigation valleyGrid,localGrid;
        readonly List<Vector3> guideLine=new List<Vector3>();
        int guideIndex;
        bool guideReady,guideValid;
        Vector3 guideGoal,guideStart;
        float guideRetry;
        bool GuideLeg(Vector3 a,Vector3 b,bool original)
        {
            if(original){
                if(valleyGrid==null){
                    var file=Resources.Load<TextAsset>("OldValley/routes");
                    if(!file)return false;
                    valleyGrid=new TideNavigation(file.bytes);Resources.UnloadAsset(file);
                    var creek=HomeValley.Offset+new Vector3(-2.6f,3.71f,233);
                    valleyGrid.DeckLane(creek-Vector3.right*8.4f,creek+Vector3.right*8.6f,1);
                    valleyGrid.DeckLane(OnBridge(-15),OnBridge(-2),3);
                    if(Area.frost!=null){
                        valleyGrid.ReserveRamp(FrostLanding.South,FrostLanding.Front[1],2.06f);
                        valleyGrid.ReserveRamp(FrostLanding.Landing,FrostLanding.Back[1],FrostLanding.EastHalf);
                    }
                }
                return Area.frost!=null?LakePath(a,b):valleyGrid.Plan(a,b,guideLine);
            }
            if(Area.valley&&GateStreet(a,b))return true;
            if(localGrid==null)localGrid=new TideNavigation(null,Area.valley,false,Area.rose!=null);
            // Join the open apron instead of aiming through a flank post
            // or stopping behind the portal where walking forward misses it.
            if(Area.valley)foreach(var portal in TideLayout.Gates){
                if(b!=portal-Vector3.forward*1.45f&&b!=portal)continue;
                if(Abs(a.x-b.x)<1.7f&&a.z>=9&&a.z<15)break;
                var front=portal-Vector3.forward*6;
                return localGrid.Plan(a,front,guideLine)&&localGrid.Plan(front,b,guideLine);
            }
            return localGrid.Plan(a,b,guideLine);
        }
        // Walk the actual front paths, rather than cutting across the posts
        // or arriving behind a door. The centre span is the village bridge.
        bool GateStreet(Vector3 a,Vector3 b)
        {
            int lane=RoundToInt(a.x/23f),to=RoundToInt(b.x/23f);
            // The reverse trip from a gate uses the same open street before
            // joining the planks. A diagonal across the race rail is blocked.
            bool westbound=b==Area.valley.coast[Area.valley.coast.Length-1];
            if(Abs(lane)>1||Abs(to)>1||Abs(a.x-23*lane)>1.9f||Abs(b.x-to*23)>1f||
               (!westbound&&b.z<13)||b.z>15.1f||a.z>14||a.z<(lane==0?-26:4))return false;
            void Piece(Vector3 dest){
                float length=Vector3.Distance(a,dest);
                int count=CeilToInt(length);
                for(int n=1;n<=count;n++)guideLine.Add(Vector3.Lerp(a,dest,(float)n/count));
                a=dest;
            }
            if(lane!=to){
                var street=new[]{new Vector3(-23,0,5),Area.walk[29],Area.walk[30],Area.walk[3],
                    Area.walk[4],Area.walk[5],Area.walk[6],Area.walk[7],Area.walk[8],Area.walk[9],new Vector3(22,0,4)};
                int index=lane<0?0:lane==0?3:10,last=to<0?0:to==0?3:10;
                int inc=last>index?1:-1;
                for(int n=index;n!=last+inc;n+=inc)Piece(street[n]);
            }
            Piece(b);return true;
        }
        static int CoastAnchor(Vector3 p,Vector3[] coast)
        {
            if(p.x<=coast[0].x+.2f)return -1;
            if(p.x>=-50&&p.z>=-37)return coast.Length;
            int best=0;
            for(int i=1;i<coast.Length;i++)
                if((p-coast[i]).sqrMagnitude<(p-coast[best]).sqrMagnitude)best=i;
            return best;
        }
        bool PlanGuide(Vector3 goal)
        {
            if(!Area.valley)return GuideLeg(pos,goal,false);
            if(RidgeGuide(goal,out bool ridgePlanned))return ridgePlanned;
            var coast=Area.valley.coast;
            int a=CoastAnchor(pos,coast),b=CoastAnchor(goal,coast);
            if(a==b){if(a>=0&&a<coast.Length){guideLine.Add(goal);return true;}return GuideLeg(pos,goal,a<0);}
            int direction=b>a?1:-1;
            if(a<0||a>=coast.Length){
                if(!GuideLeg(pos,coast[a+direction],a<0))return false;
                a+=direction;
            }
            if(a>=0&&a<coast.Length&&a+direction>=0&&a+direction<coast.Length){
                // A replanned crossing starts on the current plank, never a
                // dozen metres behind the player at the previous lantern.
                var v=coast[a+direction]-coast[a];
                var t=Clamp01(Vector3.Dot(pos-coast[a],v)/v.sqrMagnitude);
                if(t>0)guideLine.Add(coast[a]+v*t);
            }
            for(int i=a;i!=b;i+=direction){
                if(i+direction<0||i+direction>=coast.Length)break;
                var p=coast[i];var q=coast[i+direction];
                if(i==a&&guideLine.Count>0&&Vector3.Distance(guideLine[guideLine.Count-1],p)>.35f)p=guideLine[guideLine.Count-1];
                else guideLine.Add(p);
                int steps=CeilToInt(Vector3.Distance(p,q));
                for(int j=1;j<=steps;j++)guideLine.Add(Vector3.Lerp(p,q,(float)j/steps));
            }
            if(b<0||b>=coast.Length)return GuideLeg(coast[b-direction],goal,b<0);
            guideLine.Add(coast[b]);return true;
        }
        Vector3 followSample;
        float followTime;
        void HaltGuide(string reason)
        {
            autoRun=false;wish=Vector3.zero;followTime=0;Note(reason);
        }
        // Distance alone also includes the pillars and the back of the gate.
        // Leave room to face the entrance and deliberately cross the threshold.
        bool AcrossApron(Vector3 gate)=>Abs(pos.x-gate.x)<1.36f&&pos.z<gate.z-1.25f;
        bool AtMarkedPoint()
        {
            if(!tracked||(mark-pos).sqrMagnitude>=2.1f*2.1f)return false;
            if(Area.frost!=null&&FrostLanding.Here(mark)){
                for(int i=0;i<FrostLanding.At.Length;i++)if(mark==FrostLanding.At[i])
                    return (mark-pos).sqrMagnitude<.775f*.775f;
            }
            if(Area.market!=null&&mark.z< -72){
                for(int i=0;i<HillMarket.At.Length;i++){
                    if(mark!=HillMarket.At[i])continue;
                    return (pos-mark).sqrMagnitude<1.17f*1.17f&&MarketStop()==i;
                }
            }
            if(Area.rose!=null&&mark.z< -22){
                for(int i=0;i<RoseDistrict.At.Length;i++)if(mark==RoseDistrict.At[i])
                    return (mark-pos).sqrMagnitude<.78f*.78f&&RoseStop()==i;
            }
            if(Area.petals!=null){
                for(int i=0;i<CityPetals.At.Length;i++){
                    if(mark!=CityPetals.At[i])continue;
                    return (mark-pos).sqrMagnitude<.84f*.84f&&PetalStop()==i;
                }
            }
            if(Area.press!=null){
                for(int i=0;i<WindPress.Spots.Length;i++)if(mark==WindPress.Spots[i])
                    return (mark-pos).sqrMagnitude<.81f*.81f&&CloudStop()==i;
            }
            if(Area.keel!=null&&mark==KeelGauge.At)
                return (mark-pos).sqrMagnitude<.76f*.76f&&CloudStop()==4;
            if(!Inside)foreach(var gate in TideLayout.Gates)
                if(mark==gate-Vector3.forward*1.45f||mark==gate)return AcrossApron(gate);
            return true;
        }
        void FollowTrail(float dt)
        {
            if(InBattle||act>=0||tapDash||tapJump||tapUse||move.sqrMagnitude>.04f){autoRun=false;return;}
            var target=GuideStep(mark);
            if(!guideValid){HaltGuide("前方需要自己寻找落脚点");return;}
            if(!Inside)foreach(var gatePos in TideLayout.Gates)
                if(AcrossApron(gatePos)&&Range(pos,gatePos)<3.1f&&Range(mark,gatePos)<4f){
                    HaltGuide("请亲自走进门内");return;
                }
            // The last opponent can still be bowing when the follow button
            // reappears. Let that close obstruction finish before measuring
            // progress. Manual input and actual walls retain their normal rules.
            if(Zone==2)foreach(var a in field.foes){
                if(!a.westPack||!a.bowing||Abs(a.Feet.y-pos.y)>1.85f)continue;
                var across=Flat(a.Feet-pos);
                if(Vector3.Dot(across,Flat(target-pos))>0&&across.magnitude<=a.hull+.2f){
                    followTime=0;break;
                }
            }
            if(followTime==0)followSample=pos;
            followTime+=dt;
            if(followTime>.78f){
                followTime=0;
                // Count elevation too: the motor still advances on steep switchbacks.
                if(Vector3.Distance(pos,followSample)<.42f){HaltGuide("前方有障碍，请手动绕行");return;}
            }
            var delta=Flat(target-pos);
            wish=delta.normalized;
            // On a tight bend a grazing contact can reduce a step to a few
            // micrometres. Steer toward the clear shoulder, only when one
            // side is safe. The motor still applies its normal slide and cost.
            if(Area.valley&&pos.x<HomeValley.Pass.x&&grounded&&pace<.18f&&velocity.sqrMagnitude>.001f){
                var side=Vector3.Cross(Up,wish);
                var probe=pos+wish*.12f;
                bool left=!Occupied(probe-side*.2f),right=!Occupied(probe+side*.2f);
                if(left!=right&&Ground(probe+side*(right?.2f:-.2f),.25f,.32f,out _))
                    wish=(wish+side*(right?.7f:-.7f)).normalized;
            }
            if(cameraIdle>.6f)cameraYaw=LerpAngle(cameraYaw,Heading(wish),Ease(4.4f,dt));
        }
        Vector3 GuideStep(Vector3 destination)
        {
            if(field==null)return destination;
            bool changed=guideArea!=Area;
            if(changed){localGrid=null;frostGrid=null;}
            if(changed||!guideReady||guideGoal!=destination||
                (worldTime>=guideRetry&&(pos-guideStart).sqrMagnitude>6.25f&&
                (!guideValid||guideIndex>=guideLine.Count||(pos-guideLine[guideIndex]).sqrMagnitude>20))){
                guideArea=Area;guideGoal=destination;guideStart=pos;guideIndex=0;
                guideLine.Clear();guideReady=true;
                guideValid=PlanGuide(destination);
                if(!guideValid)guideLine.Clear();
                guideRetry=worldTime+.7f;
            }
            if(!guideValid)return destination;
            while(guideIndex<guideLine.Count&&(guideLine[guideIndex]-pos).sqrMagnitude<1.34f*1.34f)guideIndex++;
            if(guideIndex>=guideLine.Count)return destination;
            int next=guideIndex;
            var heading=Flat(guideLine[next]-pos).normalized;
            while(next+1<guideLine.Count&&(guideLine[next+1]-pos).sqrMagnitude<=64&&
                Vector3.Dot(Flat(guideLine[next+1]-guideLine[next]).normalized,heading)>.98f)next++;
            return guideLine[next];
        }
    }
}
