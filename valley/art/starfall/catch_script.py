"""Extract the approved scene text, preserving identifiers across story revisions."""
import json,re
from pathlib import Path

ART=Path(__file__).resolve().parent
HOME=ART.parents[2]
SOURCE=HOME/'docs/echo-3/夜渡/一碗两响.md'
TARGET=ART/'catch-script.json'
roles=('sunny','eve','verna','peach','aster','shiori','mio','milu','serenna')
partners=('shiori','brook','mio','aster','mouse','sunny','milu','serenna','sunny')
ids=dict(zip(('晴铃','伊芙琳','薇尔娜','桃绒','星柚','雾岛栞','月见里澪','米露','瑟琳娜','泠汐','阿鼠'),(*roles,'brook','mouse')))

def compile_book():
    src=SOURCE.read_text(encoding='utf8')
    scenes=re.split(r'\n## \d\d　',src)
    assert len(scenes)==10
    shop=re.search(r'「([^」]+)」',scenes[0])[1]
    cases={}
    for i,(id,partner,s) in enumerate(zip(roles,partners,scenes[1:])):
        title=s.split('\n',1)[0]
        line=[dict(who=w,text=t) for w,t in re.findall(r'^- ([^　\n]+)　([^\n]+)$',s,re.M)]
        split=3 if id=='milu' else 2
        assert 6<=len(line)<=7 and {ids[m['who']] for m in line}=={id,partner}
        assert ids[line[split]['who']]==(id if split==2 else partner)
        cases[id]=dict(num=i+1,title=title,partner=partner,opening=line[:split],catch=line[split],home=line[split+1:])
    return dict(shop=dict(who='阿鼠',text=shop),cases=cases)
if __name__=='__main__':
    book=compile_book()
    TARGET.write_text(json.dumps(book,ensure_ascii=False,indent=1)+'\n',encoding='utf8',newline='\n')
    print(TARGET,len(book['cases']))
