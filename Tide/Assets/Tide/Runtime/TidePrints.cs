using UnityEngine;
using static UnityEngine.Mathf;
namespace Milk.Tide
{
    public sealed partial class TideGame
    {
        int printIndex=-1,printPage;
        // Twelve hand-drawn, resolution-independent seals. Each pair of
        // two-digit coordinates is one point on a 20 x 20 engraving grid.
        static readonly int[][] PrintInk={
            new[]{210,1803,1217,909,210,-1,909,1803,-1,512,309,-1,314,715},
            new[]{213,508,913,716,213,-1,1108,1504,1810,1512,1108,-1,706,503,-1,1415,1617},
            new[]{217,918,1809,909,217,-1,909,906,1403,1510,-1,508,504,-1,1206,1202},
            new[]{604,1404,1708,1514,513,308,604,-1,1001,1004,-1,1006,1210,1012,810,1006,-1,716,1316,-1,1016,1019},
            new[]{1002,1406,1810,1414,1018,614,210,606,1002,-1,606,1414,-1,614,1406,-1,1006,1410,1014,610,1006},
            new[]{406,816,1206,1616,-1,416,806,1216,1606,-1,403,1603,-1,418,1618},
            new[]{201,404,416,1516,1813,1809,1506,1006,709,712,1014,1313,1410,1110,-1,704,404,203,-1,405,105},
            new[]{404,1604,1616,416,404,-1,1004,1016,-1,410,1610,-1,702,1408,-1,713,1319},
            new[]{210,512,1512,1810,1516,516,210,-1,1012,1002,407,1008,-1,1305,1608,-1,218,718,1217,1718},
            new[]{408,1608,1616,416,408,-1,811,812,-1,1209,1214,-1,209,206,1002,1806,1809,-1,618,1017,1618},
            new[]{1002,1207,1808,1312,1518,1014,518,712,208,807,1002,-1,1008,1110,1012,910,1008},
            new[]{204,1804,-1,404,611,1411,1604,-1,511,615,1415,1511,-1,1005,1008,-1,1009,1110,1011,910,1009,-1,817,1217}
        };
        static readonly string[] PrintCare={
            "只动真线，邮包不落地","双灯全程不熄","排水时别让砖面浸水","三对绳一次配准",
            "不让灯架挨撞","布不落架，信件不回流","让车轮平稳通过","只转一次窗，叠好两层",
            "护航灯全程不灭","让正确水路一直连通","不落下任何标记","水箱不补水，稳放过秤"
        };
        int PrintCount{
            get{
                int n=0;
                for(int i=0;i<12;i++)if(book.trials?.Find(TrialCode[i],false)?.clears>0)n++;
                return n;
            }
        }
        void SelectPrint(int index)
        {
            if(page!=Page.Memo)return;
            if(index==12){
                index=Inside?gate*4:0;
                for(int n=0;n<12;n++){
                    var row=book.trials?.Find(TrialCode[n],false);
                    if(row!=null&&(row.clears>0||row.checkpoint>0)&&(!Inside||n/4==gate)){index=n;break;}
                }
            }
            printIndex=Clamp(index,-1,11);printPage=0;
        }
        void PrintPage(int delta)
        {
            if(page!=Page.Memo||printIndex<0)return;
            int pages=book.trials?.Find(TrialCode[printIndex],false)?.best?.Count??0;
            if(pages>0)printPage=Rotate(printPage+delta,pages);
        }
        void FindPrintGate()
        {
            if(page!=Page.Memo||printIndex<0||Inside||raceOn||TrialActive||field!=hub)return;
            int id=10+printIndex/4;
            Panel(Page.Map);
            if(page!=Page.Map)return;
            for(int i=0;i<pins.Count;i++)if(pins[i].id==id){Track(i);break;}
        }
        void PrintSeal(int n,float x,float y,Color tint,bool filled,bool routes,bool safe)
        {
            var ink=filled?tint:Alpha(Mist,.47f);
            ColorRect(Mid(x,y,74,74),Alpha(ink,filled?.12f:.045f),37);
            var prev=Vector2.zero;
            foreach(int point in PrintInk[n]){
                if(point<0){prev=Vector2.zero;continue;}
                var p=new Vector2(x+(point/100-10)*2.78f,y+(point%100-10)*2.78f);
                if(prev!=Vector2.zero)Line(prev,p,filled?3.7f:2.7f,ink);
                prev=p;
            }
            if(!filled)return;
            for(int k=0;k<2;k++){
                bool lit=k==0?routes:safe;
                float a=PI*(k+.045f);
                var p=new Vector2(x+38*Cos(a),y+38*Sin(a));
                for(int step=1;step<=18;step++){
                    a=PI*(k+.045f+.91f*step/18);
                    var q=new Vector2(x+38*Cos(a),y+38*Sin(a));
                    Line(p,q,lit?3.6f:1.5f,lit?(k==0?Aqua:Honey):Alpha(Mist,.32f));p=q;
                }
            }
        }
        void PrintHud()
        {
            Cover(Dark(.945f));Top("行记  /  副本拓印");
            Button(Mid(W-242,54,235,56),"星贝与挂饰",Key.Prints,-1,"album",false,19);
            float left=W*.5f-595,top=H*.5f-246;
            Left(left,top-16,"旅程 "+journey+"     已拓印  "+PrintCount+" / 12",24,Honey);
            Left(left+337,top-16,"首通留印，重玩补全两道印边",18,Mist);
            for(int group=0;group<3;group++){
                Color tint=group==0?Honey:group==1?Salmon:Aqua;
                float line=top+102+group*165;
                Glyph(left+30,line-18,46,Icons[group+1],tint);
                Center(left+30,line+28,Portal[group],19,tint);
                for(int j=0;j<4;j++){
                    int n=4*group+j;
                    var entry=book.trials?.Find(TrialCode[n],false);
                    bool filled=entry?.clears>0,select=n==printIndex;
                    float cx=left+156+j*167;
                    var tile=Mid(cx,line,155,151);
                    if(select)ColorRect(Wide(tile,2),tint,19);
                    ColorRect(tile,select?Ink:IsOver(Key.Prints,n)?Alpha(tint,.23f):Alpha(Milk,filled?.092f:.045f),17);
                    PrintSeal(n,cx,line-17,tint,filled,filled&&entry.paths==3,filled&&entry.intact);
                    Center(cx,line+49,TrialName[n],19,select||filled?Milk:Mist);
                    if(entry?.checkpoint>0)Glyph(tile.xMax-18,tile.y+19,21,"flag",Honey);
                    Hot(tile,Key.Prints,n);
                }
            }
            int id=printIndex,gateNo=id/4;
            var row=book.trials?.Find(TrialCode[id],false);
            bool has=row!=null&&row.clears>0;
            int first=TrialFirst[id],rooms=TrialFirst[id+1]-first;
            int progress=Clamp(row?.checkpoint??0,0,rooms-1);
            int pad=System.Array.IndexOf(TrialPlace[gateNo],id%4);
            string side=pad==0?"最左":pad==1?"左中":pad==2?"右中":"最右";
            float x=left+801,y=top-6;
            Plate(Box(x-25,y-31,425,563),Dark(.9f),23);
            Left(x,y+11,TrialCode[id]+"    "+TrialName[id],27,has?Honey:Milk);
            Left(x,y+53,Portal[gateNo]+"内  ·  "+side+"练习牌  ·  "+rooms+" 关",19,Mist);
            Left(x,y+92,progress>0?"可续练第 "+(progress+1)+" 关   "+TrialStage[first+progress]:
                (has?"已通关 "+row.clears+" 次":"从「"+TrialStage[first]+"」开始"),20,progress>0?Honey:Milk);
            Line(new Vector2(x,y+125),new Vector2(x+372,y+125),1.5f,Alpha(Mist,.29f));
            Left(x,y+155,"路线印边",19,Aqua);
            Left(x+107,y+155,has&&row.paths==3?"两路已齐":has&&row.paths!=0?"已记一路":"待探索",18,Milk);
            Left(x,y+188,TrialPaths[id],18,Mist);
            Left(x,y+232,"保全印边",19,Honey);
            Left(x+107,y+232,has&&row.intact?"已点亮":"单次完成",18,Milk);
            Left(x,y+265,PrintCare[id],18,Mist);
            Line(new Vector2(x,y+297),new Vector2(x+372,y+297),1.5f,Alpha(Mist,.29f));
            int pages=row?.best?.Count??0;
            if(has&&pages>0){
                printPage=Clamp(printPage,0,pages-1);
                var best=row.best[printPage];
                string aid=TideTrialRecord.RunLabel(best.assistance);
                if((best.assistance&1)!=0)aid+=id==11?"补水":"手摇";
                Left(x,y+333,(best.layout==0?"原向":"换向")+"  ·  "+aid+"  "+(printPage+1)+" / "+pages,aid.Length>4?16:18,Honey);
                if(pages>1){
                    Button(Mid(x+277,y+333,66,49),"上页",Key.PrintScore,-1,"",false,17);
                    Button(Mid(x+350,y+333,66,49),"下页",Key.PrintScore,1,"",false,17);
                }
                Left(x,y+379,"保全 "+best.preserved+"    纠错 "+best.corrections+"    "+(best.ticks*Step).ToString("0.0")+" 秒",19,Milk);
                Left(x,y+416,"同起点、同布置和同辅助条件的个人纪录",16,Mist);
            }else{
                Left(x,y+339,"整本通关后，拓印会留在这一页",19,Milk);
                Left(x,y+381,"重玩不会再发首通奖励",17,Mist);
                Left(x,y+414,"续练点在栈桥上方的左手边",17,Mist);
            }
            if(!Inside&&!raceOn){
                Button(Mid(x+184,y+478,362,60),"在地图上标记"+Portal[gateNo],Key.PrintRoute,0,"map",true,20);
            }else Left(x,y+478,Inside?(TrialActive?"退回门外后可再挑战":"回到入口，走到对应练习牌"):"结束巡游后可以标记路线",18,Aqua);
        }
    }
}
