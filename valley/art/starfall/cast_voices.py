"""Create *original* auditions. No private voices, performer embeddings or network inference."""
import os,sys,json,argparse,time
from voice_sources import WORK,BASE
os.environ.update(TRANSFORMERS_OFFLINE='1',HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',
                  TOKENIZERS_PARALLELISM='false',HF_HOME=str(WORK/'hf'))
sys.path.insert(0,str(WORK/'deps'))
from reference_meter import profile
import soundfile as sf
import torch
import numpy as np
from qwen_tts import Qwen3TTSModel

ROLES={
    'sunny':('S0202','元气冒险游戏的年轻女声。明亮清脆，笑意盈盈，气息充足，有透亮的高音，轻快而自然。像兴奋地拉着朋友去看一个惊喜，问句俏皮上扬，第二句带着笑。年轻、活泼、富有感染力，不要播音腔。',
             '来，跟我一起踩水呀！听见了吗？下雨的时候，每块石头都会唱歌！'),
    'eve':('S0657','优雅知性的年轻女性，清透柔和的中高音，有细细的气声，温润，语速从容。像夜晚在耳边轻声讲一个秘密，循循善诱，尾音很轻，微笑而不煽情。自然的游戏人物对白。',
           '悄悄告诉你，花钟今天又慢了一点。我想，多等你一会儿。'),
    'verna':('S0150','一位成熟威严的女王，成熟女性低沉丰厚的胸腔共鸣，华丽又克制，字音清晰端庄。说话从容笃定，带一点不容置疑的命令感。最后一句向下收住，沉稳可靠。专业游戏配音。',
             '抬起头来，看着我的眼睛。既然我答应了你，就一定会守到最后。'),
    'peach':('S0189','害羞内向的年轻女孩，声音细软甜润，柔和的偏高音，带一点轻轻的呼吸感，音量不大，有温暖的笑意。开头犹豫，随后鼓起勇气亲切地说话，轻声细语，句尾收得很软。自然说话，不要刻意装可爱。',
             '那个……我偷偷给你织了一条围巾。你愿意，试试看吗？'),
    'aster':('S0137','冷面行动指挥官，年轻的成年女性，干净利落的偏低女中音，冷冽、有轻微沙感。语气平直、冷静、带压迫力。短句，句尾斩钉截铁地收住，语速稍快，像在现场下达撤离指令。完全不撒娇，不拖长音。',
             '停止前进。前方有埋伏。所有人，立刻退到我身后。别让我说第二遍。'),
    'frog':('S0176','圆滚滚的拟人青蛙，清亮亲切的少年男声。好奇，稍有一点鼻音，尾音圆润，语速中等。对着很熟的朋友开个小玩笑，像在说悄悄话，字音清楚，不要主持腔。',
            '我刚煮好的汤，你要来一碗吗？不过先说好，最后一块饼干得留给我。'),
    'shiori':('S0513','日系奇幻游戏的年轻女声，清甜而清冷，一点点骄矜的鼻音，开始故意摆出不在意的态度，切字带小脾气，转折处短暂停顿，好奇和欢喜突然藏不住了，后半句轻声上扬。说得像真心在乎的人突然送了礼物，别念稿，保留自然呼吸和停顿。',
              '切，谁稀罕你的礼物了？不过……你怎么知道，我喜欢这个？'),
    'mio':('S0163','二十七岁成熟知性的大姐姐，都市女性沉静温暖、柔软有磁性的中低音。说话时略有笑意，像在熟人耳边轻轻逗趣，语速略慢，柔和、利落、每个字有温度。有起伏，有停顿，自然对白。',
           '好啦，你已经很努力了。剩下的事情，交给姐姐吧。'),
    'milu':('S0228','怯生生的卡通睡鼠女孩，清脆柔软的高音，圆润幼嫩的声线，紧张时会小声结巴、轻轻吸一口气，越问越小声，快哭了又强装勇敢。问句尾音上扬，情绪饱满，但不尖叫。游戏角色对白。',
            '那、那个……我可以躲在你身后施法吗？我保证，会好好保护你的！'),
    'serenna':('S0241','永冬之国的女王，二十五岁左右的成熟女声。低音清透，沉静冷冽，神圣克制，威严之中有很安静的温柔。每句话有分量，字音精细，语速舒缓从容，第一句清冷，最后几个字柔和下行。全程克制，留白不拖沓。',
               '风雪止于此处。你们身后的路，理应是温暖的。'),
    'mouse':('S0228','奶鼠快递员，少年男孩，纤细清脆的高声线，语速快，咬字灵活，活泼顽皮里带点着急，笑着压低声音，真实国语配音。','快，接一下！这盖子一落，里头那小娃娃能从中午哭到吃晚饭。'),
    'egg':('S0176','一颗胖乎乎会说话的蛋，憨厚可爱的少年男声，中音微低，圆、慢、暖。先一本正经地请朋友帮忙，结果说到后面自己都想笑，呆萌。','扶我一下，我想看我滚得有多直。可我找不着哪边是上头了。'),
    'aban':('S0137','爱吐槽的年轻男生，摄影师，冷静理性，有点酷酷的少年男声，吐字干净利落，低声说话，句尾有一丝幽默。','我查了半天。这位老爱抢镜的，跟我长着一样的斑点。'),
    'ember':('S0657','红狐灯笼师，俏皮狡黠的年轻女性，活泼伶俐，有微微的鼻音，声音亮丽，像在帐篷里给孩子变魔术。请神神秘秘地凑近耳语，再促狭地笑开。','小点声，别告诉外头的孩子。左边那条是纸的，右边那条我管不住。'),
    'brook':('S0215','活泼海港水手，十七八岁的少年男声，阳光爽朗，开阔清新。前半句响亮，后半句特别无奈，越说越好笑。','今早上游捎来的，往返六趟了，光上船不回家。船长有点晕鸭子。'),
    'gale':('S0202','小隼飞行员，飞快说话的女孩子，元气、大胆，轻巧的高音，发问先扬起来，下句有点窘迫，像刚从空中落到朋友身边。','糟糕！爷爷托我捎点家乡的风，我从栗子摊上头飞过去了！'),
    'moss':('S0513','松鼠小园丁，俏皮雀跃的邻家小姑娘，娇小稚气，质朴清澈，自然活泼爱笑，像正给伙伴看一个稀奇的南瓜，后半句乐了。','我就出门两天。你瞧！脑袋在外头，屁股还在里头。'),
    'volt':('S0176','猫耳主唱女青年，明朗自信、微微沙哑的中音，有节奏感和亲和力，像演出后台偷偷说笑，抑扬顿挫但绝对不唱歌。','我搬来练琴三天了。头一回遇上比我还爱练的。'),
    'frost':('S0189','冰雪小白兔，气质纯净、轻灵秀气的小女孩。高而柔，绵软安静，有童真，第一句快活，下一句笑着轻轻地问。','欢迎光临！小时候我在窗户这头开店，客人在那头画钱。你要买什么？'),
    'dune':('S0150','可靠热心的大姐姐，穿山甲石匠，很有力量的年轻女性，声音醇厚温暖，洒脱有活力。自然响亮笑着打招呼，尾音收得爽快。','别动，再往常坐的那边歪一点儿。嗯，这下知道该凿哪儿了。'),
    'luna':('S0163','夜晚打着瞌睡的月蛾占星师，朦朦胧胧的年轻女声，气声轻柔而慵懒，像刚睡醒，声音带一点害羞、疑惑、轻笑，尾音上扬。','我醒着呢。嗯……从哪颗开始，你没听见了？'),
    'moo':('S0150','守着厨房的阿姨，四十来岁，带着烟火气的温暖成熟女中音，语调有抑扬，有一点急切的心疼，像在叮嘱一群孩子。','当心，别烫着了。这一碗给你，锅底焦的那一块留给我吧。'),
    'drum':(135,'山谷里的大石头，憨直稳重的成年男低音，很有磁性，胸腔共鸣饱满，中慢语速，轻轻地对老朋友说实话，朴素又诚恳。','这只碗不用再空着了，以后拍饭桌，叫我一起摆碗。'),
    'fruit':('S0228','水果村的船夫，小姑娘，普通话清甜，有细小的尾音，惊喜、乐天、亲近自然，指着水面兴奋地招呼。','晚霞从桥下面流过去了！你看，明天也会再流回来。'),
    'wind':('S0176','住在山腰的飞行教练，年轻男性，语速轻快，风趣，像长辈温柔又有活力地叮嘱，重音在动词上。','信要飞上去！先贴着岩壁跳一下。对，就是这样，往上爬。'),
    'rice':(322,'一只藏在草里的小萤火虫，小女孩一般的细嫩童声，娇憨，靠近轻轻地偷笑。','别往这边看呀，我藏得可好啦。是肚子太亮了。'),
    'leaf':(296,'从叶子被窝钻出来的萤火虫小男孩，童声带一点小小的起床气和鼻音，声音细又软。','别抖被子！我才刚把梦晒暖。再给我一会儿嘛！'),
    'blink':(345,'精灵一般的小女孩，脆生生的高音，像在和朋友比试数数，得意又俏皮，有顽皮的笑意。','猜猜我看见了什么？你眨眼的时候，我偷偷眨了两下。'),
    'beast':(124,'巨大的卡通熊，低沉沙哑的沧桑大叔嗓音，浑厚、憨态可掬，像咕噜一声笑出来，下一句非常骄傲和开心。','呼噜！那是我拉过的第一满车笑声。以后你也上来坐坐。'),
    'radio':('S0215','充满好奇心的女叙述者，年轻成人，柔和低声，音质清透，自然富有感情。像一个朋友坐在身边讲亲眼见过的奇事，语调有细致起伏，别太夸张。','两只手伸向同一柄汤勺。只有一只接住了它。汤从另一只手心漏了下去。'),
    'kid':(302,'小男孩的稚嫩童声，声音自然，直率响亮，有一点着急，强调自己并没有偷拿东西。','我们没拿她的糖，是哨兵给的！喝完药才有。'),
    'gardener':(133,'在花园里工作了一辈子的老爷爷，年长的男性，气息略微沙哑，笑容温和，慢慢回忆那天的相遇，真诚自然。','有个矮矮的小家伙，围巾反着系。他说夜里反正没事，能替所有人上班。'),
    'cat':(398,'动画猫咪，可爱的小奶猫在说普通话，嗓子非常细，四五个极其可爱、轻快活泼的喵叫声，起伏大。','喵呜，喵！喵喵，喵呜。喵！'),
    'robin':(277,'知更鸟学着有点怕的小男孩说话，颤抖，声音轻柔微弱，清澈充满童真。带着一点点哽咽，像在请求亲人回来。','我怕。等我到了，你要再来接我一回。')
}
def main(a):
    torch.set_num_threads(5)
    print(torch.__version__,torch.cuda.mem_get_info(),flush=True)
    start=time.time()
    path=WORK/'takes'
    path.mkdir(exist_ok=True,parents=True)
    # Offload just the waveform codec to keep the talker on a laptop GPU.
    voice=Qwen3TTSModel.from_pretrained(str(BASE),device_map='cpu',dtype=torch.bfloat16,
        attn_implementation='sdpa',local_files_only=True)
    voice.model.to(a.device);voice.device=torch.device(a.device)
    print('Loaded',round(time.time()-start),torch.cuda.mem_get_info(),flush=True)
    metrics={v['id']:v for v in json.loads((WORK/'auditions/metrics.json').read_text(encoding='utf8'))}
    for trial in a.trials:
        for k in (a.keys or ROLES):
            filename=path/(k+'-'+str(trial)+'.wav')
            if filename.exists():continue
            sample,desc,sentence=ROLES[k]
            f0=[sample]*3 if isinstance(sample,int) else metrics[sample]['pitch']
            # Acoustic direction only. Never feed a recording of a person to the designer.
            style=desc+' 音调以每秒约'+str(f0[1])+'赫兹为中心，标准普通话。纯人声，干净录音，无环境声。'
            seed=2197+trial*39+list(ROLES).index(k)
            torch.manual_seed(seed)
            print('Start',k,seed,flush=True)
            begin=time.time()
            with torch.no_grad():
                wavs,sr=voice.generate_voice_design(text=sentence,language='Chinese',instruct=style,max_new_tokens=150,temperature=.82,subtalker_temperature=.84)
            x=wavs[0].astype(float)
            assert len(x)>0 and np.all(np.isfinite(x)) and np.max(np.abs(x))>.012
            x=x/np.max(np.abs(x))*.87
            sf.write(filename,x,sr)
            meta={**profile(x,sr),'text':sentence,'style':style,'seed':seed,'source':sample,'aim':f0}
            filename.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf8')
            print(filename.name,profile(x,sr),'wall',round(time.time()-begin,2),'s',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--device',default='cuda:0')
    parser.add_argument('--trials',type=int,nargs='+',default=[1,2])
    main(parser.parse_args())
