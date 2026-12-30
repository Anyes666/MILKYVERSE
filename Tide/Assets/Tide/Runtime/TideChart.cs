using UnityEngine;
using System.Collections;
using Unity.Collections;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    // Project exactly the same top surfaces as the movement controller. Both
    // the camera and the map keep north fixed. One texture per visited area.
    sealed class TideChart
    {
        int N=512;
        public Texture2D paper { get; private set; }
        Vector3 mid,home;
        Texture2D settlement,lanes;
        float span;
        public Vector3 focus;
        public float zoom=1;
        public float Span=>span/zoom;

        public void Reset(){focus=home;zoom=1;}
        public void Move(Vector2 delta,float width)
        {
            focus+=new Vector3(-delta.x,0,delta.y)*(Span/width);
            float reach=(span-Span)*.5f;
            focus.x=Clamp(focus.x,home.x-reach,home.x+reach);
            focus.z=Clamp(focus.z,home.z-reach,home.z+reach);
        }
        public void Zoom(float factor,Vector3 anchor)
        {
            zoom=Clamp(zoom*factor,1,settlement?24:6);
            focus=anchor;Move(default,1);
        }
        public void Paint(Rect screen,TideHudBatch batch)
        {
            void Layer(Texture2D tex,Vector3 center,float w,float h)
            {
                Vector2 c=Place(center,screen);
                float sw=w*screen.width/Span,sh=h*screen.height/Span;
                float x=c.x-sw*.5f,y=c.y-sh*.5f;
                var dst=Rect.MinMaxRect(Max(x,screen.x),Max(y,screen.y),
                    Min(x+sw,screen.xMax),Min(y+sh,screen.yMax));
                if(dst.width<=0||dst.height<=0)return;
                var uv=new Rect((dst.x-x)/sw,1-(dst.yMax-y)/sh,dst.width/sw,dst.height/sh);
                if(batch!=null)batch.Region(dst,tex,uv);
                else GUI.DrawTextureWithTexCoords(dst,tex,uv);
            }
            if(settlement){
                var center=HomeValley.Offset+new Vector3(0,0,214);
                Layer(paper,center,1040,1060);
                Layer(lanes,center,1040,1060);
                Layer(settlement,mid,1/unit,1/unit);
            }else Layer(paper,mid,1/unit,1/unit);
        }
        static Texture2D Roads(TideLayout area)
        {
            const int size=1024;
            using var data=new NativeArray<Color32>(size*size,Allocator.Temp,NativeArrayOptions.ClearMemory);
            var roads=data;
            foreach(var lane in area.valley.data.lanes){
                var points=lane.points;
                for(int i=1;i<points.Length;i++){
                    var a=points[i-1];var b=points[i];
                    int steps=Max(1,CeilToInt((a-b).magnitude*1.6f));
                    for(int j=0;j<=steps;j++){
                        var p=Vector3.Lerp(a,b,j/(float)steps);
                        int u=FloorToInt((p.x+520)*size/1040),v=FloorToInt((p.z+316)*size/1060);
                        if(u<1||v<1||u>=size-1||v>=size-1)continue;
                        for(int x=-1;x<=1;x++)for(int z=-1;z<=1;z++){
                            int k=(u+x)+(v+z)*size;
                            if(x==0&&z==0)roads[k]=new Color32(255,224,149,232);
                            else if(roads[k].a==0)roads[k]=new Color32(76,53,40,91);
                        }
                    }
                }
            }
            var tex=new Texture2D(size,size,TextureFormat.RGBA32,true){name="回响谷 · 路网",wrapMode=TextureWrapMode.Clamp};
            tex.SetPixelData(roads,0);tex.Apply(true,true);
            area.root.GetComponent<TideArtLease>().Keep(tex);
            return tex;
        }
        float unit;
        readonly Color32[] ink=new Color32[12];

        public Vector2 Place(Vector3 v, Rect r)
            =>new Vector2(r.center.x+(v.x-focus.x)/Span*r.width,r.center.y-(v.z-focus.z)/Span*r.height);
        Vector2 Pixel(Vector3 v)=>new Vector2((.5f+(v.x-mid.x)*unit)*N,(.5f+(v.z-mid.z)*unit)*N);

        // Built once per fixed shoreline, before a practice bridge or other
        // transient collider can change the chart. The hub owns its artwork.
        public IEnumerator Build(TideLayout area,TideArtLease lease)
        {
            const double budget=.0035;
            double slice=Time.realtimeSinceStartupAsDouble;
            Vector3 min=area.spawn,max=min;
            void Fit(Vector3 p){min=Vector3.Min(min,p);max=Vector3.Max(max,p);}
            foreach(var p in area.walk)Fit(p);
            foreach(var s in area.spots)Fit(s.pos);
            foreach(var e in area.labels)Fit(e.pos);
            var colliders=area.root.GetComponentsInChildren<Collider>();
            foreach(var c in colliders){
                if(c.gameObject.layer!=8)continue;
                Fit(c.bounds.min);Fit(c.bounds.max);
            }
            // Include both hillside loops and maintain at least the original
            // 3.44 texels/metre in the harbour. The old atlas never moves.
            if(area.valley){N=640;min=new Vector3(-106,0,-108);max=new Vector3(59,0,66);}
            mid=(min+max)*.5f;
            unit=(area.valley?.956f:.848f)/Max(max.x-min.x,max.z-min.z,10);
            span=area.valley?1140:1/unit;
            home=area.valley?HomeValley.Offset+new Vector3(46,0,206):mid;
            Reset();
            var shades=new byte[N*N];
            foreach(var col in colliders){
                if(Time.realtimeSinceStartupAsDouble-slice>budget){
                    yield return null;
                    slice=Time.realtimeSinceStartupAsDouble;
                }
                int layer=col.gameObject.layer;
                if(layer!=8&&layer!=9)continue;
                if(area.valley&&col.bounds.max.x< -112)continue;
                Transform t=col.transform;
                if(col is BoxCollider b){
                    Vector3 r=t.right*(b.size.x*.5f),f=t.forward*(b.size.z*.5f);
                    Vector3 p=t.TransformPoint(b.center)+t.up*(b.size.y*.5f);
                    byte tone=layer==9?(byte)10:layer==8&&Min(b.size.x,b.size.z)<5.3f?(byte)9:Level(p.y);
                    var a=Pixel(p-r-f);var d=Pixel(p+r+f);
                    Draw(shades,a,Pixel(p-r+f),d,tone);
                    Draw(shades,d,Pixel(p+r-f),a,tone);
                }else if(layer==8&&col is MeshCollider m&&m.sharedMesh&&m.sharedMesh.isReadable){
                    var v=m.sharedMesh.vertices;var faces=m.sharedMesh.triangles;
                    for(int j=0;j<v.Length;j++)v[j]=t.TransformPoint(v[j]);
                    for(int j=0;j<faces.Length;j+=3){
                        Vector3 a=v[faces[j]],next=v[faces[j+1]],c=v[faces[j+2]];
                        Draw(shades,Pixel(a),Pixel(next),Pixel(c),Level((a.y+next.y+c.y)/3));
                    }
                }
            }
            byte Level(float y)=>(byte)(Clamp(3+FloorToInt((y-area.spawn.y)*(area.zone==Shore.Pier?.14f:.57f)+1),2,8));
            Color land=area.zone switch{
                Shore.Pier=>TideArt.C("468373"),Shore.Isles=>TideArt.C("51918b"),
                Shore.City=>TideArt.C("947386"),_=>TideArt.C("9a7865")
            };
            ink[0]=TideArt.C("173c51");ink[1]=TideArt.C("245a70");
            for(int k=2;k<=8;k++)ink[k]=Color.Lerp(land*.69f,land*1.19f,(k-2)/6f);
            ink[9]=Color.Lerp(land,TideArt.C("e3ba83"),.49f);
            ink[10]=Color.Lerp(land,TideArt.C("102d3d"),.67f);
            ink[11]=Color.Lerp(land,TideArt.C("b8efe3"),.72f);
            paper=new Texture2D(N,N,TextureFormat.RGBA32,false){name="潮游 · "+area.zone,wrapMode=TextureWrapMode.Clamp};
            // Write the final colours straight to mip 0. Do not retain a
            // transient NativeArray view across a yielded frame.
            area.root.GetComponent<TideArtLease>().Keep(paper);
            for(int z=0;z<N;z++){
                if((z&31)==0&&Time.realtimeSinceStartupAsDouble-slice>budget){
                    yield return null;
                    slice=Time.realtimeSinceStartupAsDouble;
                }
                var art=paper.GetPixelData<Color32>(0);
                for(int x=0;x<N;x++){
                    int i=x+z*N;byte s=shades[i];Color32 c=ink[s];
                    if(s>=2&&s<10&&x>0&&x<N-1&&z>0&&z<N-1&&
                        (shades[i-1]<2||shades[i+1]<2||shades[i-N]<2||shades[i+N]<2))c=ink[11];
                    if(s<2&&z%13==0&&(x+z*23)%47<7)c=ink[1];
                    c.a=area.valley&&s<2?(byte)0:(byte)255;art[i]=c;
                }
            }
            paper.Apply(false,true);
            var owner=area.root.GetComponent<TideArtLease>();
            if(lease!=owner)owner.Give(paper,lease);
            if(area.valley){
                settlement=paper;
                paper=Resources.Load<Texture2D>("OldValley/TideNavigation");
                lanes=Roads(area);
            }
        }

        void Draw(byte[] dst,Vector2 a,Vector2 b,Vector2 c,byte s)
        {
            int x0=Max(0,FloorToInt(Min(a.x,Min(b.x,c.x)))), x1=Min(N-1,CeilToInt(Max(a.x,Max(b.x,c.x))));
            int z0=Max(0,FloorToInt(Min(a.y,Min(b.y,c.y)))), z1=Min(N-1,CeilToInt(Max(a.y,Max(b.y,c.y))));
            Vector2 u=b-a,v=c-a;
            float area=u.x*v.y-u.y*v.x;
            if(Abs(area)<.001f)return;
            float scale=1/area;
            for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){
                float dx=x+.5f-a.x,dz=z+.5f-a.y;
                float p=(dx*v.y-dz*v.x)*scale,q=(u.x*dz-u.y*dx)*scale;
                int i=z*N+x;
                if(p>=-.0001f&&q>=-.0001f&&p+q<=1.0001f&&s>dst[i])dst[i]=s;
            }
        }
    }
}
