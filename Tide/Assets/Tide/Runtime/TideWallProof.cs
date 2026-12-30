#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;
using System.Collections;
using System.IO;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // Repeatable body-coverage measurement. The player is hidden only for
        // the second, off-screen control frame. That frame is never published.
        IEnumerator WallProof(string tag)
        {
            Verify(System.Text.RegularExpressions.Regex.IsMatch(tag,@"^[a-zA-Z0-9_]+$"),"valid wall folder");
            string path=Path.Combine("Walls",tag);
            string folder=Path.Combine(Proof,path);
            Verify(!Directory.Exists(folder),"use a fresh wall run");
            Directory.CreateDirectory(folder);
            Guard();Calm();ResetTrail();walking=heldSprint=false;
            var a=new Vector3(-491.42f,-26.7f,-299.29f);
            var spots=new[]{a,ValleyCraft.Inner,ValleyCraft.At(-1.25f,-.395f),ValleyCraft.Book,
                ValleyCraft.At(.26f,2.25f),ValleyCraft.At(2.23f,.21f),ValleyCraft.At(-1.13f,-2.22f),ValleyCraft.At(-1.07f,2.05f)};
            int n=0,bad=0,collide=0;float peak=0;
            using var f=new StreamWriter(Path.Combine(folder,"rays.csv"));
            f.WriteLine("actor,site,azimuth,x,z,boom,arm,height,focusDepth,wall,cover,central");
            for(int slot=0;slot<2;slot++){
                Equip(slot,true);
                for(int i=0;i<spots.Length;i++){
                    var p=spots[i];
                    // Offset a rounded saved position only if its capsule touches
                    // the wall. The original screen meter has two decimals.
                    for(int j=0;j<15&&Occupied(p);j++)
                        p=Vector3.MoveTowards(p,ValleyCraft.At(0,0),.007f);
                    if(Occupied(p)){Debug.Log($"TIDE CLOSE omit site={i}");continue;}
                    for(int j=0;j<12;j++){
                        float angle=31.3f+j*30;
                        ResetPlace(p,angle-135);
                        cameraYaw=camYaw=angle;camPitch=cameraTilt=11.5f;cameraIdle=0;
                        TickQA(25);
                        var eye=cam.transform.position;
                        bool wall=Physics.CheckSphere(eye,.045f,Walls,QueryTriggerInteraction.Ignore);
                        var uv=cam.WorldToViewportPoint(pos+Up*1.13f);
                        const int w=384,h=216;
                        Color32[] fg=Picture(null,w,h,true),bg;
                        body.SetActive(false);
                        try{bg=Picture(null,w,h,true);}finally{body.SetActive(true);}
                        int changed=0,mid=0;
                        for(int k=0;k<fg.Length;k++)if(PixelDelta(fg[k],bg[k])>42){
                            changed++;
                            if(k%w>=w/4&&k%w<w*3/4&&k/w>=h/4&&k/w<h*3/4)mid++;
                        }
                        float score=changed/(float)fg.Length,central=mid*4f/fg.Length;
                        peak=Max(peak,score);n++;
                        if(score>.72f||central>.94f)bad++;
                        if(wall)collide++;
                        f.WriteLine(System.FormattableString.Invariant($"{current},{i},{angle:F1},{pos.x:F3},{pos.z:F3},{boom:F3},{Range(eye,pos):F3},{eye.y-pos.y:F3},{uv.z:F3},{(wall?1:0)},{score:F5},{central:F5}"));
                        if((i==0&&j<4)||(i==1&&j==1)||(i==4&&j==5)||((wall||score>.74f)&&bad<8))
                            Picture(Path.Combine(path,$"view-{current}-{i}-{j}"),960,540);
                    }
                    f.Flush();yield return null;
                }
            }
            int jumps=0,dragHits=0;float maxDy=0,maxTurn=0,maxStep=0;
            Equip(0,true);
            using var drag=new StreamWriter(Path.Combine(folder,"motion.csv"));
            drag.WriteLine("site,step,yaw,arm,height,dy,angle,distance,blocked");
            for(int i=0;i<spots.Length;i++){
                var p=spots[i];
                for(int j=0;j<15&&Occupied(p);j++)p=Vector3.MoveTowards(p,ValleyCraft.At(0,0),.007f);
                if(Occupied(p))continue;
                ResetPlace(p,180);cameraYaw=camYaw=0;TickQA(30);
                for(int j=0;j<126;j++){
                    var prior=cam.transform.position;var from=cam.transform.rotation;
                    cameraYaw+=3;cameraIdle=0;TickQA(1);
                    var eye=cam.transform.position;
                    float angle=Quaternion.Angle(from,cam.transform.rotation);
                    float d=Vector3.Distance(eye,prior),dy=eye.y-prior.y;
                    int block=Physics.CheckSphere(eye,.045f,Walls,QueryTriggerInteraction.Ignore)?1:0;
                    if(Abs(dy)>.24f||angle>12)jumps++;
                    dragHits+=block;
                    maxStep=Max(d,maxStep);maxDy=Max(Abs(dy),maxDy);maxTurn=Max(angle,maxTurn);
                    drag.WriteLine(System.FormattableString.Invariant($"{i},{j},{camYaw:F3},{Range(eye,pos):F3},{eye.y-pos.y:F3},{dy:F4},{angle:F3},{d:F3},{block}"));
                }
            }
            Debug.Log($"TIDE CLOSE drag jumps={jumps} worstRise={maxDy:F3} worstTurn={maxTurn:F3} worstStep={maxStep:F3}");
            Debug.Log($"TIDE CLOSE n={n} blocked={bad} wall={collide} peak={peak:F5}");
            Verify(n==192&&collide==0&&bad==0,"directed shoulder allowance");
            Verify(jumps==0&&dragHits==0&&maxStep<.36f,"drag view, roof and threshold");
        }
    }
}
#endif
