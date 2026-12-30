using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    public enum Shore { Pier, Isles, City, Sea }
    public enum Site { Resident, Wildlife, Enemy, Boss, Gadget, Boat, Whale, Scenic, Practice, Current, Ride }
    public sealed class Spot
    {
        public int id;
        public string name;
        public Site type;
        public Vector3 pos;
        public float yaw,scale;
        public string action;
        public Vector3 target;
        public float span;
    }

    // Authored metres. Unity local +Z is forward, +X is camera-right. Every place
    // has one entrance, one shared walk surface and its own decorative meshes.
    public sealed class TideLayout
    {
        public readonly Shore zone;
        public readonly Transform root;
        public readonly List<Spot> spots = new List<Spot>();
        public readonly List<Vector3> walk = new List<Vector3>();
#if UNITY_EDITOR
        internal readonly List<(Vector3 lip,Vector3 facing,float width)> landings=new List<(Vector3,Vector3,float)>();
#endif
        public readonly List<LabelPoint> labels = new List<LabelPoint>();
        public readonly List<VistaPoint> views = new List<VistaPoint>();
        internal HomeValley valley;
        internal CityPetals petals;
        internal RoseDistrict rose;
        internal WindPress press;
        internal KeelGauge keel;
        internal HillMarket market;
        internal FrostLanding frost;
        internal Dictionary<int,TideCast.Costume> parked;
        public Vector3 spawn = Vector3.zero;
        public float yaw;
        public float voidY = -8;
        public Color sun = new Color(1f,.94f,.82f), sky = new Color(.38f,.74f,.92f),
            mist = new Color(.82f,.92f,.98f), ambient = new Color(.72f,.78f,.87f);
        public float fogStart=52, fogEnd=175;
        public int seed => 90591 + 281 * (int)zone;
        public static readonly Vector3[] Gates = {new Vector3(0,0,15),new Vector3(-23,0,15),new Vector3(23,0,15)};
        public TideLayout(Shore where, Transform owner){zone=where;root=owner;}
        public Spot At(int id, Site site, string name, Vector3 p, float yaw=180f, float scale=1f, string action="", Vector3 target=default, float span=0)
        {
            var spot=new Spot{id=id, type=site, name=name, pos=p, yaw=yaw, scale=scale, action=action, target=target, span=span};
            spots.Add(spot);
            return spot;
        }
        public void Trail(params Vector3[] points){walk.AddRange(points);}
        public void Label(string name, Vector3 p){labels.Add(new LabelPoint{name=name,pos=p});}
        public void Vista(int id, Vector3 center, float width, float yaw=0){views.Add(new VistaPoint{id=id,pos=center,width=width,yaw=yaw});}
        [Serializable] public struct LabelPoint {public string name;public Vector3 pos;}
        [Serializable] public struct VistaPoint {public int id; public Vector3 pos;public float width,yaw;}
    }
}
