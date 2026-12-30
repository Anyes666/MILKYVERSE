using System;
using System.Collections.Generic;
using UnityEngine;

namespace Milk.Tide
{
    // One save per local journey. Never repurpose an old journey's balances, quest or checkpoint.
    [Serializable] public sealed partial class TideBook
    {
        public int format=2;
        public int[] party={22,21,23,24};
        public int active, charm;
        // This is a per-journey reference, never a roster to write back.
        // Only the local four combat seats and their switch state are mutable.
        public int[] originalOrder,trialOrder;
        public int originalLeader,trialLeader;
        public bool usingOriginal;
        public int[] shells=new int[4], trails=new int[4],bestTime=new int[4];
        public List<int> met=new List<int>(), victories=new List<int>(), vistas=new List<int>();
        public bool taught;
        public bool inValley,guide;
        public Vector3 safeSpot,destination;
        public string waypoint;
        public int Total { get { int n=0; foreach (var b in shells)n+=Bits(b); return n; }}
        public static int Bits(int flags)
        {
            int n=0;
            for(uint b=(uint)flags;b!=0;b&=b-1)n++;
            return n;
        }
    }

#pragma warning disable 0649
    [Serializable] public sealed class TideRoster
    {
        public Card[] cards;
        public View[] views;
        [Serializable] public sealed class View { public int id,zone;public string title; }
        [Serializable] public sealed class Card
        {
            public string id,name,display,role,attack,description,skill,burst,dance;
            public int colorRgb;
            public bool early;
            public float scale,height,faceX,faceY,hp,defense,attackPower,cooldown,burstCooldown,cost;
            public Beat light,follow,finish,cast,ultimate;
            public Beat Move(int code) => code==0?light:code==1?follow:code==4?cast:code==5?ultimate:finish;
            public Color Tint => new Color32((byte)(colorRgb>>16),(byte)(colorRgb>>8),(byte)colorRgb,255);
        }
        [Serializable] public sealed class Beat
        {
            public string clip;
            public float frames,hit,damage,reach,arc,push;
        }
        public static TideRoster Read()
        {
            var book=JsonUtility.FromJson<TideRoster>(Resources.Load<TextAsset>("TideRoster").text);
            if(book.cards.Length!=25||book.views.Length!=97)throw new ArgumentException("Invalid TideRoster");
            // Never reinterpret an old integer seat if the asset generator
            // changes its order. The route bridge uses the matching strings.
            string[] expected={"frog","mouse","egg","aban","ember","brook","gale","moss","volt","frost",
                "dune","luna","sunny","eve","verna","peach","aster","shiori","mio","milu","serenna",
                "tide_hammer","tide_swift","tide_petal","tide_reel"};
            for(int n=0;n<expected.Length;n++)if(book.cards[n].id!=expected[n])
                throw new ArgumentException("Changed TideRoster seat "+n);
            return book;
        }
    }
#pragma warning restore 0649
}
