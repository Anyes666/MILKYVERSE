#if UNITY_EDITOR
using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void VerifyBossSpacing(Foe foe)
        {
            // Reproduce a head-on rush at close quarters. Invulnerability here
            // isolates physical separation from knockback. Damage and ordinary
            // fights are tested separately by VerifyChallenge.
            string name="boss-"+foe.id;
            CombatSetup(foe,23,2.36f);
            immune=3;
            foe.pattern=foe.id==1930?3:0;
            Telegraph(foe);
            Verify(foe.shape==2&&InShape(foe,pos),name+" line warning");
            TickQA(CeilToInt(foe.duration/Step-.0001f));
            Verify(foe.mind==Mind.Strike&&!foe.connected,name+" locked for twelve steps");
            Picture(name+"-tell");
            Vector3 forward=foe.dir;
            float gap=Range(pos,foe.Feet),least=gap;
            for(int k=0;k<57;k++){
                TickQA(1);
                least=Min(least,Vector3.Dot(Flat(pos-foe.Feet),forward));
            }
            Picture(name+"-rush");
            Debug.Log($"TIDE QA {name} rush initial={gap:F3} closest={least:F3} final={Range(pos,foe.Feet):F3}");
            Verify(least>=foe.radius+Radius-.001f,name+" charge cannot pass through player");
            TickQA(32,Vector2.up);
            Verify(Range(pos,foe.Feet)>=foe.radius+Radius-.001f,name+" no walk-through");
            TickQA(20);
            var hero=cam.WorldToViewportPoint(pos+Up*1.45f);
            var top=cam.WorldToViewportPoint(foe.Feet+Up*(foe.id==1930?4.24f:2.38f));
            var bottom=cam.WorldToViewportPoint(pos);
            Debug.Log($"TIDE QA {name} camera player={hero} top={top} feet={bottom}");
            Verify(hero.z>0&&top.z>0&&bottom.y>.08f&&hero.y<.8f&&top.y<.87f,name+" boss clear of health bar");
            Fall(foe);TickQA(129);
            Picture(name+"-clear");
            top=cam.WorldToViewportPoint(foe.Feet+Up*(foe.id==1930?4.24f:2.38f));
            Verify(top.y<.87f&&cam.WorldToViewportPoint(pos).y>.08f,name+" rematch framing");
            Verify(nearFoe==foe&&Range(pos,foe.Feet)>foe.radius+Radius-.001f,name+" clear after fight");
        }
    }
}
#endif
