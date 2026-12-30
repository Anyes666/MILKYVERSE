#if UNITY_EDITOR
using System.IO;
using UnityEngine;
namespace Milk.Tide
{
    public sealed partial class TideArt
    {
        static string SurveyTag()
        {
            string label=System.Environment.GetEnvironmentVariable("TIDE_SUN_EXPORT");
            if(!Application.isBatchMode||string.IsNullOrEmpty(label))return null;
            if(!System.Text.RegularExpressions.Regex.IsMatch(label,"^[a-zA-Z0-9_-]{2,40}$"))
                throw new System.ArgumentException("Invalid export name");
            return label;
        }
        void RecordBank(Color32[] pixels)
        {
            if(string.IsNullOrEmpty(LightStudy))return;
            var tag=SurveyTag();
            if(string.IsNullOrEmpty(tag))return;
            string file=System.IO.Path.Combine("Builds","PlayCheck","SunStudy",tag,LightStudy+".bank");
            if(File.Exists(file))return;
            using(var w=new BinaryWriter(new BufferedStream(File.Open(file,FileMode.CreateNew),131072))){
                w.Write(0x314B424D);w.Write(Field);w.Write(waters.Count);w.Write(stamps.Count);
                w.Write(Atlas.x);w.Write(Atlas.y);w.Write(Atlas.z);w.Write(Atlas.w);
                foreach(var p in pixels){w.Write(p.r);w.Write(p.g);w.Write(p.b);w.Write(p.a);}
            }
            Debug.Log($"TIDE SUN bank={LightStudy} pixels={pixels.Length} waters={waters.Count} stamps={stamps.Count}");
        }
        void RecordSurvey()
        {
            if(string.IsNullOrEmpty(LightStudy))return;
            var tag=SurveyTag();
            if(string.IsNullOrEmpty(tag))return;
            string d=System.IO.Path.Combine("Builds","PlayCheck","SunStudy",tag);
            Directory.CreateDirectory(d);
            string f=System.IO.Path.Combine(d,LightStudy+".mesh");
            if(File.Exists(f))return;
            int points=0,tri=0;
            using(var w=new BinaryWriter(new BufferedStream(File.Open(f,FileMode.CreateNew),131072))){
                w.Write(0x314F5356);
                w.Write(batches.Count);
                foreach(var b in batches){
                    w.Write((int)b.kind);w.Write(b.points.Count);w.Write(b.indices.Count);
                    foreach(var p in b.points){w.Write(p.x);w.Write(p.y);w.Write(p.z);}
                    foreach(var n in b.normals){w.Write(n.x);w.Write(n.y);w.Write(n.z);}
                    foreach(var c in b.colors){w.Write(c.r);w.Write(c.g);w.Write(c.b);w.Write(c.a);}
                    foreach(var t in b.indices)w.Write(t);
                    if(b.kind==Kind.Solid){points+=b.points.Count;tri+=b.indices.Count/3;}
                }
            }
            Debug.Log($"TIDE SUN saved={LightStudy} vertices={points} triangles={tri} batches={batches.Count}");
        }
    }
}
#endif