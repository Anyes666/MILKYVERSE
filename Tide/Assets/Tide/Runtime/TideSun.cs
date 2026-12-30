using System;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        // Only the fixed architectural batches opt in. Moving lanterns, foliage, waves
        // and actors keep their own dynamic materials. Brush colour is the fallback.
        internal string LightStudy;
        sealed class SunPalette
        {
            TextAsset source;
            readonly string key;
            int head,unused,accepted,missed;
            int[] entries;
            bool stale;
            internal SunPalette(string name,int count)
            {
                key=name;
#if UNITY_EDITOR
                if(SurveyTag()!=null){stale=true;return;}
#endif
                source=Resources.Load<TextAsset>("ArtKit/TideSun"+key);
                if(!source||source.dataSize<16||source.dataSize%4!=0||!BitConverter.IsLittleEndian){Reject();return;}
                var words=source.GetData<int>();
                if(words[0]!=0x31415354 || words[3]!=4 || words[1]<1 || words[1]>65536 ||
                   words[2]<1 || words[2]>words.Length-4){Reject();return;}
                entries=new int[words[1]];
                int remaining=words[2];
                head=4;
                // The stream contains only solid batches. Validate the entire
                // directory before assigning colours to any one of them.
                while(remaining>0){
                    if(head>words.Length-20){Reject();return;}
                    int id=words[head],num=words[head+1];
                    if(id<0||id>=entries.Length||entries[id]!=0||num<=0||num>remaining||
                       num>words.Length-head-20||words[head+2]<=0){Reject();return;}
                    entries[id]=head;
                    unused++;
                    remaining-=num;
                    head+=20+num;
                }
                if(count!=entries.Length)
                    Debug.LogWarning($"TIDE SUN count {key} built={count} stored={entries.Length}");
            }
            void Reject(){stale=true;}
            internal bool Put(Mesh mesh,Batch b,int id)
            {
                if(stale)return false;
                var words=source.GetData<int>();
                var colour=source.GetData<Color32>();
                var xyz=source.GetData<float>();
                int num=b.points.Count;
                // Batch order can differ between player targets. A local
                // mismatch must not disable the lighting of other buildings.
                bool Matches(int at)
                {
                    if(at==0||words[at+1]!=num||words[at+2]!=b.indices.Count)return false;
                    int p=at+4;
                    for(int j=0;j<4;j++,p+=4){
                        int s=j==3?num-1:num*j/3;
                        var delta=b.points[s]-new Vector3(xyz[p],xyz[p+1],xyz[p+2]);
                        Color32 x=colour[p+3],y=b.colors[s];
                        if(!(delta.sqrMagnitude<.0004f)||Math.Abs(x.r-y.r)+Math.Abs(x.g-y.g)+Math.Abs(x.b-y.b)>5)return false;
                    }
                    return true;
                }
                int slot=id;
                int original=id<entries.Length?entries[id]:0;
                if(!Matches(original)){
                    slot=-1;
                    for(int i=0;i<entries.Length;i++)if(i!=id&&Matches(entries[i])){
                        if(slot!=-1){slot=-1;break;}
                        slot=i;
                    }
                }
                if(slot<0){
                    missed++;
                    if(missed<=8){
                        Debug.LogWarning($"TIDE SUN fallback {key} id={id} count={num}/{b.indices.Count} stored={(original>0?words[original+1]:0)}/{(original>0?words[original+2]:0)}");
                        if(original>0 && num==words[original+1]){
                            for(int j=0;j<4;j++){
                                int s=j==3?num-1:num*j/3,p=original+4+4*j;
                                var delta=b.points[s]-new Vector3(xyz[p],xyz[p+1],xyz[p+2]);
                                Color32 x=colour[p+3],y=b.colors[s];
                                if(!(delta.sqrMagnitude<.0004f)||Math.Abs(x.r-y.r)+Math.Abs(x.g-y.g)+Math.Abs(x.b-y.b)>5){
                                    Debug.LogWarning($"TIDE SUN sample {key} id={id} v={s} delta={delta:F4} got={y} expected={x}");
                                    break;
                                }
                            }
                        }
                    }
                    return false;
                }
                mesh.SetColors(colour,entries[slot]+20,num);
                entries[slot]=0;
                unused--;accepted++;
                return true;
            }
            internal Texture2D RestoreBank(TideArt art)
            {
                if(stale||unused!=0||missed!=0||!source||head*4==source.dataSize)return null;
                var words=source.GetData<int>();
                if(head+8+Field*Field!=words.Length||words[head]!=0x314B424D||
                   words[head+1]!=Field||words[head+2]!=art.waters.Count||words[head+3]!=art.stamps.Count){
                    Reject();return null;
                }
                var units=source.GetData<float>();
                for(int k=0;k<4;k++)if(units[head+4+k]!=art.Atlas[k]){Reject();return null;}
                head+=8;
                var bytes=source.GetData<Color32>();
#if UNITY_EDITOR
                if(System.Environment.GetEnvironmentVariable("TIDE_PIXEL_GUARD")=="1"){
                    var expected=new Color32[Field*Field];
                    foreach(var stamp in art.stamps)art.Shade(expected,stamp.p,stamp.r,stamp.strength);
                    int tested=0;
                    foreach(var water in art.waters)
                        foreach(var batch in art.batches)
                            if(batch.kind==Kind.Solid){
                                art.Coastline(expected,batch,water,0,batch.indices.Count);
                                tested+=batch.indices.Count/3;
                            }
                    int marked=0;
                    for(int j=0;j<expected.Length;j++){
                        Color32 a=expected[j],b=bytes[head+j];
                        if(a.r!=b.r||a.g!=b.g||a.b!=b.b||a.a!=b.a)
                            throw new InvalidOperationException("TIDE COAST MISMATCH "+key+" "+j);
                        if(a.r!=0||a.g!=0)marked++;
                    }
                    Debug.Log($"TIDE COAST exact pixels={expected.Length} marked={marked} waters={art.waters.Count} stamps={art.stamps.Count} kept={tested} skipped=0 region={key} source=palette");
                }
                Debug.Log($"TIDE SUN loaded bank={key} pixels={Field*Field}");
#endif
                var field=new Texture2D(Field,Field,TextureFormat.RGBA32,false,true){
                    name="Tide shore and contacts",filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp};
                art.Own(field);
                field.SetPixelData(bytes,0,head);
                field.Apply(false,true);
                head+=Field*Field;
                return field;
            }
            internal void End()
            {
                if(source){
                    if(missed==0&&unused==0&&head*4!=source.dataSize)Reject();
                    Resources.UnloadAsset(source);
                }
#if UNITY_EDITOR
                if(SurveyTag()!=null)return;
#endif
                if(stale||unused>0||missed>0)
                    Debug.LogWarning($"TIDE SUN partial {key} loaded={accepted} missing={missed} unused={unused} stale={stale}");
                else Debug.Log($"TIDE SUN applied={key} batches={entries.Length} bytes={head*4}");
            }
        }
    }
}
