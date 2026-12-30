using UnityEngine;
using UnityEngine.Rendering;

namespace Milk.Tide
{
    // The valley glider is shared by the whole party. Only the motor determines
    // whether the character is actually gliding, burning stamina or landing.
    public sealed class TideWings : MonoBehaviour
    {
        static readonly int Flight=Shader.PropertyToID("_Flight");
        static readonly int Harness=Shader.PropertyToID("_Harness");
        Mesh mesh;
        MeshRenderer layer;
        Material cloth;
        GameObject wearer;
        Transform left,right;
        Vector3 seat;
        float spread,sail,bank;
        bool shoulderRig;
        internal bool Visible=>layer&&layer.enabled;
        internal float Span=>spread;
        internal float Glide=>sail;

        void Awake()
        {
            // Tide/Tools/Actors/breeze_wing.py emits two counts, interleaved
            // position/normal/paint and ushort indices. Upload once at spawn.
            var asset=Resources.Load<TextAsset>("ArtKit/BreezeWingMesh");
            var shader=Resources.Load<Shader>("ArtKit/BreezeWing");
            if(!shader||!shader.isSupported||!asset){Debug.LogError("Missing wind leaf assets");return;}
            var bytes=asset.GetData<byte>();
            var counts=asset.GetData<int>();
            int vertices=counts[0],indices=counts[1],offset=8+vertices*28;
            if(offset+indices*2!=bytes.Length){Debug.LogError("Invalid wind leaf mesh");return;}
            mesh=new Mesh{name="风叶翼"};
            mesh.SetVertexBufferParams(vertices,
                new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Normal,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4));
            mesh.SetVertexBufferData(bytes,8,0,vertices*28);
            mesh.SetIndexBufferParams(indices,IndexFormat.UInt16);
            mesh.SetIndexBufferData(asset.GetData<ushort>(),offset/2,0,indices);
            var bounds=new Bounds(new Vector3(0,.45f,.25f),new Vector3(5.4f,3.8f,3.4f));
            mesh.subMeshCount=1;
            mesh.SetSubMesh(0,new SubMeshDescriptor(0,indices){bounds=bounds,vertexCount=vertices},
                MeshUpdateFlags.DontRecalculateBounds);
            mesh.bounds=bounds;
            mesh.UploadMeshData(true);
            cloth=new Material(shader);
            gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
            layer=gameObject.AddComponent<MeshRenderer>();
            layer.enabled=false;
            layer.sharedMaterial=cloth;
            layer.shadowCastingMode=ShadowCastingMode.Off;
            layer.receiveShadows=false;
            layer.lightProbeUsage=LightProbeUsage.Off;
            layer.reflectionProbeUsage=ReflectionProbeUsage.Off;
        }

        void Fit(GameObject actor,string id)
        {
            wearer=actor;
            left=right=null;
            foreach(var bone in actor.GetComponentsInChildren<Transform>(true)){
                if(bone.name=="UpperArm.L")left=bone;
                if(bone.name=="UpperArm.R")right=bone;
                if(id=="egg"&&bone.name=="Head")left=right=bone;
            }
            // Back depth from the animated shoulder line, allowing for hair,
            // packs and the round shell. Pull the leather tips into the back.
            float depth=id switch {
                "frog"=>.57f,"mouse"=>.47f,"egg"=>.64f,"aban"=>.58f,"volt"=>.54f,
                "dune"=>.65f,"moss"=>.83f,"luna"=>.50f,
                "sunny"=>.36f,"eve"=>.25f,"verna"=>.40f,"peach"=>.43f,"aster"=>.40f,
                "shiori"=>.32f,"mio"=>.19f,"milu"=>.29f,"serenna"=>.40f,
                "tide_hammer"=>.37f,"tide_swift"=>.43f,"tide_petal"=>.42f,"tide_reel"=>.29f,
                _=>.46f
            };
            shoulderRig=TideMotionIntent.HasProfile(id);
            seat=new Vector3(0,id=="egg"?.17f:.115f,-depth);
            cloth.SetFloat(Harness,depth);
        }

        internal void Hide()
        {
            spread=sail=bank=0;
            transform.localRotation=Quaternion.identity;
            if(layer)layer.enabled=false;
        }

        internal void Present(GameObject actor,string id,float dt,float time,bool airborne,bool glide,bool riding,bool quiet)
        {
            if(!layer)return;
            if(riding){Hide();return;}
            if(!airborne&&spread==0)return;
            if(wearer!=actor)Fit(actor,id);
            if(!left||!right){Hide();return;}
            transform.localPosition=transform.parent.InverseTransformPoint((left.position+right.position)*.5f)+seat;
            if(airborne&&spread==0&&!shoulderRig)spread=.36f;
            spread=Mathf.MoveTowards(spread,airborne?1:0,dt*(airborne?(shoulderRig?6.7f:5.4f):6.5f));
            sail=Mathf.MoveTowards(sail,glide?1:0,dt*5);
            layer.enabled=spread>0;
            float opening=Mathf.SmoothStep(0,1,spread);
            // Let the spar roll with the shoulder line instead of the input yaw.
            // Fold to the harness gradually. The very first rendered jump step
            // reveals the small folded bundle before the tips spread.
            if(shoulderRig)
            {
                var line=transform.parent.InverseTransformVector(right.position-left.position);
                float tilt=Mathf.Atan2(line.y,Mathf.Max(.04f,line.x))*Mathf.Rad2Deg;
                bank=Mathf.Lerp(bank,Mathf.Clamp(tilt,-13,13),1-Mathf.Exp(-13*dt));
                transform.localRotation=Quaternion.Euler(-3.8f*sail,0,bank*.58f*opening);
                opening=Mathf.Lerp(opening,spread,.37f);
            }
            else transform.localRotation=Quaternion.identity;
            transform.localScale=Vector3.one*(opening*Mathf.Lerp(.87f,1,sail));
            cloth.SetVector(Flight,new Vector4(opening,Mathf.SmoothStep(0,1,sail),time,quiet?.12f:1));
        }

        void OnDestroy()
        {
            if(mesh)Destroy(mesh);
            if(cloth)Destroy(cloth);
        }
    }
}
