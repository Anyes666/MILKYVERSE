using UnityEngine;
using static UnityEngine.Mathf;

namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        void Top(string title)
        {
            float x=Inside?exitEdge+41:40;
            Left(x,52,title,30,Milk,true);
            RoundKey(W-57,54,58,"close",Key.Close);
        }
        void PartyHud()=>CompanyHud();
        void GlassHud()
        {
            if(photoClean){Hot(Box(0,0,W,H),Key.Idle);return;}
            var v=available[glass];
            FadeArea(Box(-20,H-.25f*H,W+40,H*.28f),shadeDown,Dark(.8f));
            Top(field.lensName+"  ·  "+Region[Zone]);
            Center(W*.5f,H-123,v.title,32,Milk,true);
            Center(W*.5f,H-65,(glass+1)+"  /  "+available.Count+"       拖动观景",19,Honey,true);
            RoundKey(90,H*.5f,67,"back",Key.Prev);
            RoundKey(W-90,H*.5f,67,"play",Key.Next);
            RoundKey(W-132,55,54,"eye",Key.Idle);
        }
        void PhotoHud()
        {
            if(photoClean){Hot(Box(0,0,W,H),Key.Idle);return;}
            FadeArea(Box(0,0,W,130),shadeUp,Dark(.67f));
            Top("留影");
            Button(Mid(W*.5f,H-70,292,61),"隐藏界面",Key.Idle,0,"eye",true);
            Center(W*.5f,H-129,thumb?"拖动调整视角，点屏幕恢复":"右键环顾  ·  滚轮远近  ·  隐藏后点击恢复",18,Milk,true);
        }
        readonly Vector2[] pinDots=new Vector2[6];
        int PinPositions(Rect square,Vector2 you)
        {
            int start=pinPage*6,count=Clamp(pins.Count-start,0,6);
            Rect inner=Wide(square,-25);
            for(int j=0;j<count;j++){
                Vector2 original=field.chart.Place(pins[start+j].pos,square);
                original.x=Clamp(original.x,inner.xMin+1,inner.xMax-1);
                original.y=Clamp(original.y,inner.yMin+1,inner.yMax-1);
                bool Free(Vector2 dot){
                    if(!inner.Contains(dot)||(dot-you).sqrMagnitude<46*46)return false;
                    if(dot.x>square.xMax-69&&dot.y<square.y+73)return false;
                    for(int i=0;i<j;i++){
                        Vector2 diff=dot-pinDots[i];
                        if(Abs(diff.x)<44&&Abs(diff.y)<44)return false;
                    }
                    return true;
                }
                bool found=false;
                for(int ring=0;ring<10&&!found;ring++)
                    for(int n=0;n<(ring==0?1:24);n++){
                        float angle=(n+j*3)*PI/12;
                        Vector2 dot=original+new Vector2(Cos(angle),Sin(angle))*(ring*18);
                        if(!Free(dot))continue;
                        pinDots[j]=dot;found=true;break;
                    }
                if(!found){
                    for(float x=inner.x+1;x<inner.xMax&&!found;x+=44)
                        for(float y=inner.y+1;y<inner.yMax;y+=44){
                            var dot=new Vector2(x,y);
                            if(!Free(dot))continue;
                            pinDots[j]=dot;found=true;break;
                        }
                }
            }
            return count;
        }
        void MapHud()
        {
            Cover(Night);
            Bleed(Box(0,0,W,H),shadeLeft,new Color(.07f,.32f,.36f,.47f));
            Top((Area.valley?"回响谷":Region[Zone])+"  /  路线");
            if(journalPin>=0){
                string goal=mapEntries[journalPin].title;
                var jump=Box(300,26,Min(479,W*.51f-200),51);
                Button(jump,"当前目标 · "+goal,Key.Track,-9,"flag",true,Min(18,(jump.width-66)/(goal.Length+7)));
            }
            float left=W*.337f,top=Inside?Max(102,exitY+exitHeight+12):102;
            float edge=Min(H-top-109,W*.55f),y=Max(H*.496f,top+edge*.5f);
            var square=Mid(left,y,edge,edge);
            ColorRect(Wide(square,5),Alpha(Milk,.24f),9);
            ColorRect(square,Night);
            var chart=field.chart;
            MapPan(square);
            chart.Paint(Px(square),drawing);
            Vector2 Place(Vector3 p)=>chart.Place(p,square);
            MapTrails(square,chart.Atlas);
            Glyph(square.xMax-38,square.y+30,25,"compass",Honey,-40);
            Center(square.xMax-38,square.y+53,"北",15,Honey,true);
            Vector2 you=Place(pos);
            int total=PinPositions(square,you);
            for(int i=0;i<pins.Count;i++){
                if(i/6==pinPage)continue;
                var info=pins[i];int id=info.id;
                var p=Place(info.pos);
                if(!Wide(square,-12).Contains(p))continue;
                if(id>=30&&id<38){Glyph(p.x,p.y,18,"star",Honey);continue;}
                bool portal=id>=10&&id<=12;
                if(!portal&&id!=14&&id!=15&&id!=LensId[Zone]&&id!=10000){
                    SpotDot(p,3.7f,Dark(.78f));SpotDot(p,2.2f,id>10000&&id<10100?Honey:Aqua);continue;
                }
                SpotDot(p,11,Dark(.88f));
                Glyph(p.x,p.y,portal?21:18,portal?Icons[id-9]:id==LensId[Zone]?"camera":id==10000?"home":"flag",Milk);
            }
            for(int n=0;n<total;n++){
                var exact=Place(pins[pinPage*6+n].pos);var dot=pinDots[n];
                if(!square.Contains(exact)||(dot-exact).sqrMagnitude<1)continue;
                MapPath(square,exact,dot,2,Honey);
                SpotDot(exact,4,Ink);SpotDot(exact,2,Honey);
            }
            for(int n=0;n<total;n++){
                var dot=pinDots[n];int i=pinPage*6+n;
                if(!square.Contains(Place(pins[i].pos)))continue;
                SpotDot(dot,18,Dark(.91f));SpotDot(dot,15,IsOver(Key.Track,i)?Milk:Honey);
                Center(dot.x,dot.y,(n+1).ToString(),17,Night);
                Hot(Mid(dot.x,dot.y,42,42),Key.Track,!samePlaceOnly&&mapSites.ContainsKey(pins[i].id)?-100-i:i);
            }
            if(Wide(square,-8).Contains(you)){
                SpotDot(you,16,Ink);Glyph(you.x,you.y,39,"compass",Aqua,yaw-40);
            }
            float bottom=square.yMax+20;
            Button(Box(left-272,bottom,60,49),"−",Key.Track,-2,size:25);
            Button(Box(left-201,bottom,60,49),"+",Key.Track,-1,size:25);
            Button(Box(left-130,bottom,105,49),"全图",Key.Track,-3);
            Button(Box(left-14,bottom,119,49),"我的位置",Key.Track,-8,size:18);
            Center(left+192,bottom+24,chart.zoom.ToString("0.0")+" ×   拖动平移",16,Mist);
            float x0=W*.623f,width=Min(480,W-x0-38);
            string hint=samePlaceOnly?"此处事项 · 清除返回全区":mapQuery+(mapSearching?Input.compositionString+"│":"");
            if(hint.Length>16)hint="…"+hint.Substring(hint.Length-15);
            Button(MapSearchBox(),hint.Length==0?"搜索地点、旧名、分区或站号":hint,Key.Track,-5,light:mapSearching,size:18);
            Button(Box(x0+width-80,88,80,51),"清除",Key.Track,-6,size:17);
            RoundKey(x0+24,174,44,"back",Key.Track,-7);
            RoundKey(x0+width-24,174,44,"play",Key.Track,-4);
            Center(x0+width*.5f,174,mapRegions[mapRegion]+"   ·   "+pins.Count+" 项   ·   水平直距",18,Honey);
            if(pins.Count==0)Center(x0+width*.5f,329,"没有匹配地点，试试清除筛选",18,Mist);
            for(int j=0;j<total;j++){
                int index=pinPage*6+j;
                var r=Box(x0,209+j*59,width,51);var item=pins[index];
                bool current=journalPin>=0&&item.id==mapEntries[journalPin].id;
                ColorRect(r,IsOver(Key.Track,index)?Ink:current?Alpha(Honey,.21f):Alpha(Mist,.11f),15);
                SpotDot(new Vector2(r.x+28,r.center.y),16,Honey);Center(r.x+28,r.center.y,(j+1).ToString(),17,Ink);
                string title=item.title;
                if(Area.zone==Shore.City)title=(item.pos.y>=4?"上街 · ":"下街 · ")+title;
                bool shared=!samePlaceOnly&&sharedPlaces.Contains(item.id);
                float room=width-(shared?212:155);
                float textSize=Min(19,room/Max(1,title.Length));
                bool hasNote=mapNotes.TryGetValue(item.id,out string note)&&!string.IsNullOrEmpty(note);
                Left(r.x+52,r.center.y-(hasNote?10:0),title,textSize,Milk);
                if(hasNote)Left(r.x+52,r.center.y+11,note,Min(16,room/note.Length),current?Honey:Aqua);
                Txt(Box(r.xMax-92-(shared?64:0),r.y,81,51),CeilToInt(Range(pos,item.pos))+" m",17,Mist,TextAnchor.MiddleRight);
                Hot(r,Key.Track,index);
                if(shared)Button(Box(r.xMax-65,r.y+3,61,45),"同址",Key.Track,-100-index,size:16);
            }
            if(pins.Count>0){
                RoundKey(x0+29,596,47,"back",Key.Prev);
                Center(x0+width*.5f,596,(pinPage+1)+"  /  "+((pins.Count+5)/6),19,Mist);
                RoundKey(x0+width-29,596,47,"play",Key.Next);
            }
            string status=TrialActive?"练习中可查本区，左上角可回门外":
                samePlaceOnly?"点列表中的一项开始引路，抵达后再交互":
                HasPoint?(guideValid?"橙线 · ":"方向 · ")+(raceOn?AimName:pin):
                Area.zone==Shore.City?"金线上街，青线下街。选择地点开始引路":
                Inside?"选择地点开始引路，左上角可随时回到门外":"选择地点开始引路，到晾潮埠后亲自穿门";
            Center(x0+width*.5f,646,status,17,Mist);
            if(raceOn)Button(Box(x0,676,width,54),"结束巡游计时",Key.CancelRace);
            else if(tracked)Button(Box(x0,676,width,54),"取消标记",Key.Clear);
        }
        void SettingsHud()
        {
            Cover(Dark(.79f));Top("旅行设置");
            float x=W*.5f-528,y=H*.5f-258;
            Plate(Box(x,y,604,543),Dark(.81f),27);
            Left(x+37,y+36,"声音与画面",24,Honey);
            for(int row=0;row<5;row++){
                float cy=y+82+row*49;
                Left(x+39,cy,row==0?"音乐":row==1?"音效":row==2?"环境音":row==3?"角色语音":"镜头速度",20,Milk);
                float amount=row==0?music:row==1?volume:row==2?ambience:row==3?calls:(lookSpeed-.5f)/1.5f;
                for(int n=0;n<6;n++){
                    Key cmd=row==0?Key.Music:row==1?Key.Sound:row==2?Key.Ambience:row==3?Key.Calls:Key.Speed;
                    var r=Mid(x+215+n*60,cy,46,26);
                    ColorRect(r,n<=RoundToInt(5*amount)?Aqua:Alpha(Mist,.32f),8);
                    if(n==0&&row<4){ColorRect(r,Ink,8);Glyph(r.center.x,r.center.y,22,"mute",Milk);}
                    Hot(Wide(r,10),cmd,n);
                }
            }
            Button(Box(x+33,y+307,256,59),reduced?"动态效果  ·  减弱":"动态效果  ·  标准",Key.Motion);
            Button(Box(x+314,y+307,255,59),smallEffects?"画质  ·  轻量":"画质  ·  精细",Key.Level);
            Button(Box(x+33,y+389,256,59),FrameLabel,Key.Frame);
            Button(Box(x+314,y+389,255,59),showStats?"关闭帧率显示":"显示帧率",Key.Stats);
            Button(Box(x+33,y+468,256,55),"自定义布局",Key.EditHud,0,"compass",true,20);
            Button(Box(x+314,y+468,255,55),runningMinute!=null?"自测中  ·  查看进度":minutes.Count>0?"60 秒自测  ·  查看":"60 秒自测",Key.OpenMeter,0,"",false,19);
            float c=x+850;
            Button(Mid(c,y+40,361,68),"继续游玩",Key.Close,0,"play",true,24);
            Button(Mid(c,y+128,361,64),"星贝手记  ·  副本拓印",Key.Album,0,"album");
            Button(Mid(c,y+214,361,64),"本区地图",Key.Map,0,"map");
            Button(Mid(c,y+300,361,64),"回到本区起点",Key.Recover,0,"reset");
            if(!Inside)Button(Mid(c,y+386,361,64),discardPrompt?"放弃未保存进度并返回":"返回标题",Key.BackTitle,0,"home");
            else Left(c-177,y+384,"从左上角退出，回到原门外。",18,Honey);
            Button(Mid(c,y+477,361,64),"查看操作",Key.Hint,0,"compass");
            if(showControls)HelpBar();
        }
        void MemoHud()
        {
            if(printIndex>=0){PrintHud();return;}
            Cover(Dark(.92f));Top("星贝手记");
            Button(Mid(W-261,54,276,57),"副本拓印    "+PrintCount+" / 12",Key.Prints,12,"",false,19);
            float x=W*.5f-528,y=H*.5f-245;
            Left(x,y,"沿岸拾贝    "+book.Total+" / 32",31,Honey);
            Left(x,y+56,"观景  "+book.vistas.Count+" / 97     胜场地点  "+book.victories.Count+" / 11",20,Mist);
            for(int j=0;j<4;j++){
                float top=y+111+j*101;
                Glyph(x+33,top+30,52,Icons[j],Aqua);Left(x+78,top+18,Region[j],24,Milk);
                Left(x+78,top+56,Races[j]+"    "+(book.bestTime[j]>0?(book.bestTime[j]*.01f).ToString("0.00")+" s":"尚未跑完"),18,Mist);
                for(int k=0;k<8;k++)Glyph(x+247+k*32,top+20,28,"star",(book.shells[j]&(1<<k))==0?Alpha(Mist,.22f):Honey);
            }
            float c=x+603;
            Left(c,y,"旅途挂饰",31,Honey);
            for(int j=0;j<4;j++){
                bool has=book.Total>=Need[j],active=book.charm==j;
                var r=Box(c,y+58+j*115,466,96);
                ColorRect(r,Alpha(active?Honey:Mist,active?.23f:.10f),17);
                Glyph(c+38,r.center.y,43,active?"check":has?"star":"lock",active?Honey:Mist);
                Left(c+78,r.y+27,Charms[j]+(has?"":"    ·    "+Need[j]+" 枚星贝"),22,active?Honey:Milk);
                Left(c+78,r.y+65,CharmBody[j],17,Mist);
                if(has)Hot(r,Key.Charm,j);
            }
        }
        void DownHud()
        {
            Cover(Dark(.72f));
            Center(W*.5f,H*.39f,"稍作休息",42,Milk);
            Center(W*.5f,H*.49f,"已经收集的星贝与手记都会保留",21,Mist);
            Button(Mid(W*.5f,H*.63f,314,72),"在本区重新出发",Key.Again,0,"reset",true,22);
        }
    }
}
