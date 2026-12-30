#if UNITY_EDITOR
using System.Collections;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        // A kinematic test independent of the camp. The live feet use the usual
        // layer-8 raycasts. Audit the outsole probes against a separate analytic
        // height function, not the sampled ankle rays used by the IK solver.
        IEnumerator MotionSurfaces(string folder)
        {
            const float baseY=80,run=.68f,rise=.072f;
            float slope=Tan(11*Deg2Rad);
            var pad=new GameObject("QA sole fixtures");
            void Slab(Vector3 center,Vector3 size,float pitch=0)
            {
                var obj=Child("QA contact",pad.transform);
                obj.layer=8;
                obj.transform.SetPositionAndRotation(center,Quaternion.Euler(pitch,0,0));
                obj.AddComponent<BoxCollider>().size=size;
            }
            float Height(int track,float z)=>baseY+(track is 1 or 3?z*slope:track is 2 or 4?Floor(z/run)*rise:0);
            Slab(new Vector3(0,baseY-.1f,0),new Vector3(4,.2f,28));
            Slab(new Vector3(8,baseY-.1f/Cos(11*Deg2Rad),0),new Vector3(4,.2f,28),-11);
            for(int i=-4;i<19;i++)
                Slab(new Vector3(16,baseY+i*rise-.1f,(i+.5f)*run),new Vector3(4,.2f,run));
            Physics.SyncTransforms();
            using var summary=new StreamWriter(Path.Combine(folder,"surfaces.csv"));
            summary.WriteLine("id,track,hz,samples,ankleDriftMm,minSoleMm,peakHeadDeltaMm");
            try
            {
                for(int hero=12;hero<=24;hero++)
                {
                    var card=roster.cards[hero];
                    var target=Instantiate(Resources.Load<GameObject>("Actors/"+card.id),pad.transform,false);
                    target.transform.localScale=Vector3.one*card.scale;
                    var nodes=MotionNodes(target);
                    var rig=new TidePose(target,card.id);
                    var spec=PoseProfile.Find(card.id);
                    var foot=new[]{nodes["Foot.L"],nodes["Foot.R"]};
                    var head=nodes["Head"];
                    try
                    {
                        for(int track=0;track<5;track++)
                        foreach(int hz in new[]{30,60,120})
                        {
                            var locked=new bool[2];
                            var anchor=new Vector3[2];
                            float direction=track>2?-1:1;
                            float x=(track>2?track-2:track)*8;
                            target.transform.rotation=Quaternion.Euler(0,track>2?180:0,0);
                            float dz=track>2?10.655f:.03f;
                            float dt=1f/hz;
                            target.transform.position=new Vector3(x,Height(track,dz),dz);
                            rig.Snap();
                            float drift=0,clearance=float.MaxValue,jump=0,previous=head.position.y;
                            int contacts=0,gear=-1;
                            for(int tick=0;tick<hz*4;tick++)
                            {
                                float t=tick*dt;
                                float speed=t<1.45f?1.6f:t<2.4f?3.23f:t<3.1f?6.38f:0;
                                dz+=direction*speed*dt;
                                target.transform.position=new Vector3(x,Height(track,dz),dz);
                                rig.Tick(dt,Vector3.forward*(speed*direction),0,true,false,"",0,0);
                                if(tick>1)jump=Max(jump,Abs(head.position.y-previous));
                                previous=head.position.y;
                                bool steady=(t>.2f&&t<1.45f)||(t>1.65f&&t<2.4f)||(t>2.6f&&t<3.1f);
                                if(!steady||rig.GearQA<0){locked[0]=locked[1]=false;continue;}
                                var step=spec.steps[rig.GearQA];
                                for(int side=0;side<2;side++)
                                {
                                    float window=Repeat(rig.PhaseQA-(side==0?step.left:step.right)+.5f,1)-.5f;
                                    if(Abs(window)>step.half){locked[side]=false;continue;}
                                    var point=foot[side].position;
                                    if(!locked[side]||gear!=rig.GearQA)anchor[side]=point;
                                    drift=Max(drift,Range(point,anchor[side]));
                                    locked[side]=true;contacts++;
                                    foreach(var local in side==0?spec.left:spec.right)
                                    {
                                        var p=foot[side].TransformPoint(local);
                                        clearance=Min(clearance,p.y-Height(track,p.z));
                                    }
                                }
                                gear=rig.GearQA;
                            }
                            Verify(contacts>10&&jump<.45f&&drift<.02f&&clearance>=-.01f,"surface motion "+card.id+"/"+track+"/"+hz);
                            summary.WriteLine(System.FormattableString.Invariant($"{card.id},{track},{hz},{contacts},{drift*1000:F3},{clearance*1000:F3},{jump*1000:F3}"));
                        }
                    }
                    finally{target.SetActive(false);Destroy(target);}
                    yield return null;
                }
            }
            finally{pad.SetActive(false);Destroy(pad);}
        }
    }
}
#endif
