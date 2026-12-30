#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections;
using UnityEngine;

namespace Milk.Tide
{
    public sealed partial class TideSound
    {
        // There is no separate player slider for alert vs action. Solo these
        // AFTER real voice allocation and mix, retaining side-chain decisions.
        internal void EarSolo(string mode)
        {
            foreach(var v in voices)
                v.source.mute=(mode=="alert" && v.priority!=Priority.Alert)||
                              (mode=="action" && v.priority==Priority.Alert);
        }
        internal string EarRoles()
        {
            float action=0,alert=0;
            foreach(var v in voices) {
                if(v.source.mute||!v.source.isPlaying)continue;
                if(v.priority==Priority.Alert)alert+=v.source.volume;else action+=v.source.volume;
            }
            var a=shores[0].source;var b=shores[1].source;
            float Gain(AudioSource s)=>s.isPlaying&&!s.mute?s.volume:0;
            return FormattableString.Invariant($"{a.clip?.name}:{Gain(a):F5}\t{b.clip?.name}:{Gain(b):F5}\t{Gain(battleLead):F5}\t{Gain(battlePulse):F5}\t{Gain(bossLead):F5}\t{Gain(beds[0].source)+Gain(beds[1].source):F5}\t{Gain(callSource):F5}\t{action:F5}\t{alert:F5}\t{musicMix:F5}");
        }
    }
    public sealed partial class TideGame
    {
        // Audio only. The player, world, fights and mixer still tick in PlayFrame.
        // Each yield is ONE Unity capture frame, including asynchronous load time.
        IEnumerator EarProof()
        {
            Verify(Checking&&page==Page.Title&&field==hub&&!loading&&qaShelf==null,"ear fixture");
            const int hz=15;
            bool shortRun=Environment.GetEnvironmentVariable("TIDE_EAR")=="smoke";
            string folder=Path.Combine(Proof,(shortRun?"EarSmoke-":"EarFull-")+DateTime.UtcNow.ToString("yyyyMMdd-HHmmss"));
            Directory.CreateDirectory(folder);
            Debug.Log("TIDE EAR path="+folder);
            int prior=Time.captureFramerate;
            bool camera=cam.enabled;
            Time.captureFramerate=hz;
            cam.enabled=false;
            var sources=sound.GetComponents<AudioSource>();
            try{
                using var mix=new FilmMix(folder);
                using var table=new StreamWriter(Path.Combine(folder,"frames.tsv"));
                table.WriteLine("begin\tend\tsegment\tregion\tx\ty\tz\tfight\tchampion\thits\tclip\tlength\trate\thead\tgain\ta\tb\tbattle\tpulse\tboss\tambience\tcall\taction\talert\tmix");
                yield return null;
                mix.Capture(false);
                Begin();
                AudioSource Track(string name) {
                    foreach(var s in sources)if(s.isPlaying&&s.clip&&s.clip.name==name)return s;
                    return null;
                }
                string part="",solo="";
                AudioSource watch=null;
                void Mark(string label,AudioSource src=null) {
                    part=label;watch=src;
                    Debug.Log($"TIDE EAR {part} sample={mix.Cursor} zone={Zone} district={district} pos={pos}");
                }
                void Frame() {
                    PlayFrame(1f/hz,false);
                    sound.EarSolo(solo);
                }
                void Record() {
                    long start=mix.Cursor;
                    mix.Capture(true);
                    if(mix.Cursor<=start)throw new InvalidOperationException("No Unity PCM. Check AudioRenderer.Start and audio settings.");
                    var c=watch?watch.clip:null;
                    string area=loading?"loading":LocalName;
                    table.WriteLine(FormattableString.Invariant($"{start}\t{mix.Cursor}\t{part}\t{area}\t{pos.x:F3}\t{pos.y:F3}\t{pos.z:F3}\t{(InBattle||TrainingBattle||TrialCombat?1:0)}\t{(HasBossEncounter()?1:0)}\t{contactsLanded}\t{c?.name}\t{c?.samples}\t{c?.frequency}\t{(c?watch.timeSamples:0)}\t{(c?watch.volume:0):F5}\t{sound.EarRoles()}"));
                }
                IEnumerable Span(string name,int seconds,Action<int> before=null,AudioSource track=null) {
                    Mark(name,track);
                    for(int j=0;j<seconds*hz;j++) {
                        before?.Invoke(j);
                        Frame();yield return null;Record();
                    }
                }
                IEnumerable Loop(string name,Action<int> before=null) {
                    foreach(var tick in Span("into-"+name,8,before))yield return tick;
                    var src=Track(name);
                    Verify(src&&src.loop&&src.volume>.12f&&src.clip.loadState==AudioDataLoadState.Loaded,"active score "+name);
                    int duration=shortRun?2:Mathf.CeilToInt(2f*src.clip.samples/src.clip.frequency)+4;
                    long start=mix.Cursor;
                    foreach(var tick in Span("hold-"+name,duration,before,src)) {
                        Verify(page==Page.Play&&src.isPlaying&&src.clip.name==name&&src.volume>.1f,"sustained score "+name);
                        yield return tick;
                    }
                    Verify(shortRun||(mix.Cursor-start)/(double)AudioSettings.outputSampleRate>=2.0*src.clip.samples/src.clip.frequency,"two lengths "+name);
                    table.Flush();
                }
                void Place(Vector3 p) {
                    Guard();Calm();ResetTrail();ResetPlace(p,0);ScanValley();
                }
                void Valley(string place) {
                    foreach(var site in Area.valley.data.sites) {
                        if(site.region!=place)continue;
                        for(int r=1;r<=5;r++)for(int n=0;n<12;n++) {
                            var p=site.Point+Ahead(n*30)*(r*1.25f);
                            if(!Landing(HomeValley.Point(p.x-HomeValley.Offset.x,p.z-HomeValley.Offset.z),out var safe))continue;
                            Place(safe);
                            if(district==place)return;
                        }
                    }
                    throw new InvalidOperationException("No verified valley footing for "+place);
                }
                void Fight(int id) {
                    var target=field.foes.Find(f=>f.id==id);
                    Verify(target!=null,"encounter "+id);
                    CombatSetup(target,22,target.boss?1.98f:1.42f);
                }
                void Hold(int j) {
                    // Hold an actual encounter for music, without endless attacks.
                    immune=1;
                    foreach(var f in field.foes)f.cool=5;
                }
                IEnumerable Levels() {
                    foreach(var id in new[]{"normal","music","ambience","call","fx","action","alert","mute"}) {
                        bool full=id=="normal";
                        solo=id;
                        sound.Volumes(full||id=="music"?music:0,
                            full||id=="fx"||id=="action"||id=="alert"?volume:0,
                            full||id=="ambience"?ambience:0,full||id=="call"?calls:0);
                        Fight(1924);
                        int hits=contactsLanded;
                        foreach(var tick in Span("bus-"+id,5,j=>{
                            immune=1;
                            if(j==hz/3)AskMove(0);
                            if(j==2*hz)AskMove(4);
                        }))yield return tick;
                        Verify(contactsLanded>hits,"audition contact "+id);
                    }
                    solo="";sound.EarSolo("");sound.Volumes(music,volume,ambience,calls);
                }
                foreach(var tick in Loop("loop_pier"))yield return tick;
                foreach(var route in new[]{("奶花苔林","loop_forest"),("水车磨坊","loop_river"),("东岭环线","loop_ridge")}) {
                    Valley(route.Item1);
                    foreach(var tick in Loop(route.Item2))yield return tick;
                }
                Place(new Vector3(0,0,-14));
                Verify(district=="晾潮埠"&&Landing(pos,out _),"harbor");
                foreach(var tick in Loop("tide"))yield return tick;
                for(int door=0;door<3;door++) {
                    string name=new[]{"loop_isles","loop_city","loop_sea"}[door];
                    var stand=GateLanding(door);
                    Place(stand);
                    foreach(var tick in Span("preview-"+name,2))yield return tick;
                    var hint=Track(name);
                    Verify(hint&&hint.volume>.015f,"audible preview "+name);
                    Mark("cross-"+name);
                    for(int j=0;j<3*hz&&!Inside;j++){
                        move=Vector2.up;Frame();yield return null;Record();
                    }
                    Verify(Inside&&gate==door,"crossing "+name);
                    move=Vector2.zero;
                    while(loading){yield return null;Record();}
                    Verify(Zone==door+1&&Track(name)==hint,"carry preview "+name);
                    foreach(var tick in Loop(name))yield return tick;
                    if(door==1) {
                        Fight(1924);
                        foreach(var tick in Loop("loop_battle",Hold))yield return tick;
                        Fight(1910);
                        foreach(var tick in Loop("loop_boss",Hold))yield return tick;
                        Fight(1924);
                        foreach(var tick in Span("back-battle",8,Hold))yield return tick;
                        Place(Area.spawn);
                        foreach(var tick in Span("back-city",10))yield return tick;
                        foreach(var tick in Levels())yield return tick;
                        Place(Area.spawn);
                        foreach(var tick in Span("restore",10))yield return tick;
                    }
                    ReturnHome();
                    Place(new Vector3(0,0,-14));
                    foreach(var tick in Span("return-"+name,7))yield return tick;
                }
                Debug.Log("TIDE EAR capture complete smoke="+shortRun);
            }finally{
                sound.EarSolo("");sound.Volumes(music,volume,ambience,calls);
                cam.enabled=camera;Time.captureFramerate=prior;
            }
        }
    }
}
#endif
