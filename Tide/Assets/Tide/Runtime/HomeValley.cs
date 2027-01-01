using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Milk.Tide.TideArt;

namespace Milk.Tide
{
    // Original map-space never changes in the journal. The port and its race
    // retain their own authored transform, including all return anchors.
    public sealed class HomeValley:MonoBehaviour
    {
        public static readonly Vector3 Offset=new Vector3(-500,-28,-268);
        public static Vector3 Point(float x,float z)=>Offset+new Vector3(x,ValleyGround.Height(x,z),z);
        public static Vector3 Pass=>Point(391,268);
        [Serializable] public sealed class Address {
            public string id,name,kind,region;public int number;
            public float x,y,z;
            public Vector3 Point=>Offset+new Vector3(x,y,z);
        }
        [Serializable] public class Plot {
            public int index;public float x,y,z,angle,scale,drop;public bool open;public string name;
            public Vector3 Point=>Offset+new Vector3(x,y,z);
        }
        [Serializable] public class Lane { public Vector3[] points; }
        [Serializable] public class Catalogue { public Address[] sites;public Plot[] plots;public Lane[] lanes; }
        public Catalogue data;
        internal Transform sash;
        public Vector3[] coast;
        public readonly List<Address> distinct=new List<Address>();
        sealed class House {
            public Plot plot;public MeshFilter filter;public Mesh[] models=new Mesh[2];
            public int current=-1;
        }
        readonly List<House> houses=new List<House>();
        TideArtLease lease;
        Camera eye;
        internal void BindView(Camera camera,Transform actor){
            eye=camera;
            foreach(var scenery in GetComponents<ValleyProps>())scenery.BindView(camera,actor);
        }
        Vector3 prev=new Vector3(999,0,0);
        public static void Build(TideLayout w,TideArt a)
        {
            foreach(var step in BuildSteps(w,a)){}
        }

        internal static System.Collections.IEnumerable BuildSteps(TideLayout w,TideArt a){
            var world=w.root.gameObject.AddComponent<HomeValley>();w.valley=world;
            world.lease=w.root.GetComponent<TideArtLease>();
            // LateUpdate must not select camera LODs while spawn LODs are being built.
            world.enabled=false;
            foreach(var step in ValleyGround.PrepareHeights())yield return step;
            w.spawn=Point(3,-44);w.voidY=-54;w.yaw=0;
            w.fogStart=40;w.fogEnd=177;
            world.data=JsonUtility.FromJson<Catalogue>(Resources.Load<TextAsset>("OldValley/Journey").text);
            TideJournal.Extend(world.data);
            var seen=new HashSet<Vector2>();
            foreach(var s in world.data.sites){
                if(seen.Add(new Vector2(s.x,s.z)))world.distinct.Add(s);
            }
            var shoes=new TideArt(w,a);
            foreach(var p in world.data.plots){
                var child=new GameObject(p.name);
                var tr=child.transform;
                tr.SetParent(w.root,false);
                tr.SetPositionAndRotation(p.Point,Quaternion.Euler(0,p.angle*Rad2Deg,0));tr.localScale=Vector3.one*p.scale;
                var filter=child.AddComponent<MeshFilter>();
                var draw=child.AddComponent<MeshRenderer>();draw.sharedMaterial=a.ValleyPaint;
                draw.lightProbeUsage=UnityEngine.Rendering.LightProbeUsage.Off;
                draw.reflectionProbeUsage=UnityEngine.Rendering.ReflectionProbeUsage.Off;
                world.houses.Add(new House{plot=p,filter=filter});
                if(p.index==31||p.index==32)StiltShoes(shoes,tr,p.scale);
                var height=p.scale*(p.drop+3.1f);
                foreach(float column in p.open?new[]{-1.87f,1.87f}:new[]{0f})
                    a.Block(tr.TransformPoint(column,1.55f-p.drop*.5f,0),new Vector3(p.open?1:4.48f,height/p.scale,2.32f)*p.scale,p.angle*Rad2Deg);
            }
            shoes.Finish();
            world.East(w,a);
            yield return "HomeValley.east";
            ValleyCraft.Build(w,a);
            yield return "HomeValley.craft";
            ValleyGrove.Build(w,a);
            ValleySpindrift.Build(w,a);
            ValleyShelf.Build(w,a);
            // One specimen of the original golden species over the southeast
            // flower bed. Keep the trail, table and the old bond address clear.
            ValleyProps.Tree(w,Point(10.43f,-42.55f),3,1.11f,162f);
            // The milk seller and fruit thief accompany the original camp
            // without duplicating their registry entries in the new port.
            foreach(var s in w.spots){
                if(s.id==2006){s.pos=Point(8.43f,-39.55f);s.yaw=244;s.action="尝热奶";}
                if(s.id==1893){s.pos=Point(1.19f,-35.47f);s.yaw=151;}
            }
            world.Refresh(w.spawn);
            world.enabled=true;
            yield return "HomeValley.finish";
        }

        // The two stilt houses already penetrate the slope. Seat
        // exposed posts on bevelled, earth-stained stone without changing
        // the imported mesh, its LOD selection or any blocking volume.
        static void StiltShoes(TideArt art, Transform tr, float scale)
        {
            var earth=C("393840");var rock=C("82766a");var edge=C("b6aa89");
            var corner=new[]{new Vector3(-1,0,-1),new Vector3(-1,0,1),
                             new Vector3(1,0,1),new Vector3(1,0,-1)};
            var cap=new Vector3[4];
            foreach(float x in new[]{-2f,-.7f,.7f,2f})
            for(int z=-1;z<=1;z+=2){
                var axis=new Vector3(x,0,z);
                float low=float.PositiveInfinity,high=float.NegativeInfinity;
                foreach(var k in corner){
                    var v=tr.TransformPoint(axis+k*.31f)-Offset;
                    float h=(ValleyGround.Height(v.x,v.z)-v.y)/scale;
                    low=Min(low,h);high=Max(high,h);
                }
                float top=Min(-.645f,high+.19f);
                if(top-high<.09f)continue; // uphill, the brass band is already at grade
                var bottom=axis+Vector3.up*(low-.17f);
                var shoulder=axis+Vector3.up*(top-.075f);
                var lid=axis+Vector3.up*top;
                for(int i=0;i<4;i++)cap[i]=tr.TransformPoint(lid+corner[i]*.245f);
                for(int i=0;i<4;i++){
                    int j=(i+1)%4;
                    var u=tr.TransformPoint(shoulder+corner[i]*.31f);
                    var v=tr.TransformPoint(shoulder+corner[j]*.31f);
                    art.WashQuad(tr.TransformPoint(bottom+corner[i]*.31f),
                        tr.TransformPoint(bottom+corner[j]*.31f),v,u,earth,earth,rock,rock);
                    art.WashQuad(u,v,cap[j],cap[i],rock,rock,edge,edge);
                }
                art.Quad(cap[0],cap[1],cap[2],cap[3],edge);
            }
        }

        Mesh Load(Plot p,int lod){
            var asset=Resources.Load<TextAsset>("OldValley/ward"+p.index);
            using var reader=new BinaryReader(new MemoryStream(asset.bytes));
            if(lod==1){
                int n=reader.ReadInt32(),ix=reader.ReadInt32();
                reader.BaseStream.Position+=n*12+ix*2;
            }
            int count=reader.ReadInt32(),size=reader.ReadInt32();
            var xyz=new Vector3[count];var normals=new Vector3[count];var color=new Color32[count];var ids=new int[size];
            for(int i=0;i<count;i++){
                xyz[i]=new Vector3(reader.ReadInt16(),reader.ReadInt16(),-reader.ReadInt16())*.001f;
                normals[i]=new Vector3(reader.ReadSByte(),reader.ReadSByte(),-reader.ReadSByte())/127f;
                color[i]=new Color32(reader.ReadByte(),reader.ReadByte(),reader.ReadByte(),255);
            }
            for(int i=0;i<size;i+=3){
                ids[i]=reader.ReadUInt16();ids[i+2]=reader.ReadUInt16();ids[i+1]=reader.ReadUInt16();
            }
            var m=new Mesh{name=p.name+" "+lod};lease.Keep(m);
            m.vertices=xyz;m.normals=normals;m.colors32=color;m.triangles=ids;m.UploadMeshData(true);
            Resources.UnloadAsset(asset);
            return m;
        }
        void RefreshHouse(House h,Vector3 point){
            float d=(h.plot.Point-point).sqrMagnitude;
            float near=h.current==1?47:39;
            int next=d>175*175?-1:d<near*near?1:0;
            if(next==h.current)return;
            if(next>=0&&!h.models[next])h.models[next]=Load(h.plot,next);
            h.filter.sharedMesh=next<0?null:h.models[next];h.current=next;
        }
        void Refresh(Vector3 point){
            prev=point;
            foreach(var h in houses)RefreshHouse(h,point);
        }
        void LateUpdate(){
            if(!eye)eye=Camera.main;
            if(eye&&(eye.transform.position-prev).sqrMagnitude>4)Refresh(eye.transform.position);
        }
        void East(TideLayout w,TideArt a){
            coast=new[]{Pass,new Vector3(-101,-.7f,0),new Vector3(-88,0,0),new Vector3(-76,1,-8),
                new Vector3(-69,2,-26),new Vector3(-64,2,-40),new Vector3(-53,1,-51),new Vector3(-27,1,-56),
                new Vector3(-10,.6f,-53),new Vector3(0,0,-47),new Vector3(0,0,-39),new Vector3(0,0,-25)};
            var basewood=C("6b3931");var trim=C("df9a50");var ink=C("336875");var gold=C("ffe9a6");
            for(int i=1;i<coast.Length-1;i++){
                var p=coast[i-1];var q=coast[i];var delta=q-p;var len=delta.magnitude;
                var side=Vector3.Cross(Vector3.up,delta.normalized).normalized;
                a.Path(p,q,5.4f,.33f,basewood);
                a.Floor(q,new Vector2(5.35f,5.35f),.31f,basewood);
                int num=CeilToInt(len/.47f);
                for(int j=0;j<num;j++){
                    var v=Vector3.Lerp(p,q,(j+.5f)/num);
                    a.Cube(v+Vector3.up*.018f,new Vector3(5.29f,.057f,len/num-.014f),
                        Quaternion.LookRotation(delta),Color.Lerp(C("ac6445"),C("d3955d"),.49f+.29f*Sin(j*44+i*5)));
                }
                foreach(var sign in new[]{-1,1}){
                    if(TideGame.RidgeOpening(a,i,sign,p,q,side))continue;
                    Vector3 l=p+side*2.42f*sign,r=q+side*2.42f*sign;
                    a.Beam(l+Vector3.up,r+Vector3.up,.14f,.13f,ink);
                    a.Beam(l+Vector3.up*.61f,r+Vector3.up*.61f,.06f,.045f,trim);
                    a.Beam(l+Vector3.up*.12f,r+Vector3.up*.12f,.24f,.19f,basewood);
                    a.Block((l+r)*.5f+Vector3.up*.46f,new Vector3(.21f,1.27f,len),Atan2(delta.x,delta.z)*Rad2Deg);
                    for(int k=0;k<CeilToInt(len/3.2f);k++){
                        var t=Vector3.Lerp(l,r,k/(float)CeilToInt(len/3.2f));
                        a.Rod(t-Vector3.up*6,t+Vector3.up*1.2f,.16f,.112f,basewood,8);
                        a.Rod(t+Vector3.up*1.14f,t+Vector3.up*1.29f,.154f,.13f,trim,8);
                        if(k%3!=0)continue;
                        a.Ball(t+Vector3.up*1.44f,new Vector3(.144f,.234f,.144f),gold);
                        a.Glow(t+Vector3.up*1.44f,.37f,gold);
                        a.Ball(t+Vector3.up*1.65f,new Vector3(.17f,.07f,.17f),ink);
                    }
                    if(i>2&&i<9){
                        var knoll=(l+r)*.5f+side*(6.8f+i%3)*sign;
                        a.Ball(knoll-Vector3.up*8,new Vector3(8.4f,7.6f,9.4f),C("63846b"),11);
                        a.Ball(knoll-Vector3.up*3,new Vector3(6,2.84f,6),C("8eb861"),11);
                        ValleyProps.Tree(w,knoll-Vector3.up*.29f,i%6,.93f,i*97,false);
                    }
                }
            }
        }
    }
}
