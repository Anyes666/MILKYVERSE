import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {archVisibility,atWestEnd,crossesEast,eastRoadReady,eastSeam} from '../src/tide/eastRoad.ts';

const revision='0123456789abcdef';
test('东岭到达镜头穿过木坊时不挡人，回头仍能看见门牌',()=>{
  const {x,z}=eastSeam,hero=atWestEnd.x;
  assert.equal(archVisibility(x+2,z,hero,z),0);
  assert.equal(archVisibility(hero-6,z,hero,z),1);
  assert.equal(archVisibility(x+2,z+9,hero,z+9),1);
  const steps=Array.from({length:41},(_,i)=>archVisibility(x-3+i*.1,z,hero,z));
  assert.ok(steps.every((v,i)=>v>=0&&v<=1&&(!i||steps[i-1]>=v&&steps[i-1]-v<.11)));
});
test('东岭只启用与已装配 Unity 构建一致的路标',async()=>{
  const marker={format:1,revision};
  async function check(road:Response,build:Response,expected:boolean,callsExpected=2){
    const paths:string[]=[];
    const fetchMarker:typeof fetch=async(path,options)=>{
      paths.push(String(path));
      assert.equal(options?.cache,'no-store');
      return paths.length===1?road:build;
    };
    assert.equal(await eastRoadReady(fetchMarker),expected);
    assert.deepEqual(paths,['tide/road.json','tide/Build/manifest.json'].slice(0,callsExpected));
  }
  await check(Response.json(marker),Response.json(marker),true);
  await check(Response.json(marker),Response.json({...marker,revision:'1123456789abcdef'}),false);
  await check(Response.json(marker),new Response(null,{status:404}),false);
  await check(new Response('<html>伪装成 200 的目录</html>'),Response.json(marker),false,1);
  await check(Response.json({format:1,revision:'../outside'}),Response.json(marker),false,1);
  await check(new Response(null,{status:404}),Response.json(marker),false,1);
});

test('东岭只响应宽度内朝东的一次主动走过',()=>{
  const {x,z,halfWidth}=eastSeam;
  assert.equal(crossesEast(x-.05,x+.05,z,true),true);
  assert.equal(crossesEast(x+.05,x-.05,z,true),false);
  assert.equal(crossesEast(x-.05,x+.05,z,false),false);
  assert.equal(crossesEast(x-.05,x+.05,z+halfWidth+.001,true),false);
  assert.equal(crossesEast(x-.2,x+.05,z,true),false);
});

test('WebGL 只记旅程编号，移除旧跳转和测试参数',()=>{
  const source=readFileSync(new URL('../../Tide/Assets/Plugins/WebGL/TideRoad.jslib',import.meta.url),'utf8');
  const bridge:Record<string,(n?:number)=>void>={};
  const url=new URL('http://127.0.0.1:8765/game/tide/?journey=3&road=west&hold=%2b#pier');
  let destination='',rewritten='';
  const remembered=new Map<string,string>();
  vm.runInNewContext(source,{
    URL,URLSearchParams,LibraryManager:{library:bridge},mergeInto:Object.assign,
    window:{location:{href:url.href,replace:(target:string)=>{destination=target;}},
      history:{state:null,replaceState:(_:unknown,__:unknown,next:string)=>{rewritten=next;}},
      localStorage:{setItem:(key:string,value:string)=>remembered.set(key,value)}},
  });
  assert.deepEqual(Object.keys(bridge),['TideRememberJourney']);
  bridge.TideRememberJourney(3);bridge.TideRememberJourney(4);
  assert.equal(destination,'');
  assert.equal(rewritten,'/game/tide/?journey=3');
  assert.equal(remembered.get('echo-valley.journey'),'3');
});

test('Unity 浏览器无明确槽时沿用最近旅程，明确指定的槽不受其影响',()=>{
  const source=readFileSync(new URL('../../Tide/Tools/Desktop/launch.js',import.meta.url),'utf8');
  for(const [query,last,expected] of [
    ['', '3', '?journey=3'],
    ['?journey=2&road=west&hold=%2b', '3', '?journey=2'],
    ['?journey=02', '3', '?journey=3'],
    ['?journey=2&journey=3', '3', '?journey=2'],
    ['?journey=%32', '3', '?journey=2'],
    ['', '4', '?journey=1'],
  ]){
    const url=new URL('http://127.0.0.1:8765/game/tide/'+query+'#pier');
    let final=url;
    const reads:string[]=[];
    vm.runInNewContext(source,{
      URL,URLSearchParams,location:url,
      fetch:(path:string)=>{reads.push(path);return new Promise(()=>{});},
      document:{getElementById:()=>({isConnected:true,addEventListener(){},focus(){}})},
      navigator:{locks:{request:(_name:string,_options:object,granted:(lease:object)=>Promise<void>)=>granted({})}},
      window:{addEventListener(){}},
      history:{state:null,replaceState:(_:unknown,__:unknown,next:string)=>{final=new URL(next,url);}},
      localStorage:{getItem:()=>last},
    });
    assert.deepEqual(reads,['Build/manifest.json']);
    assert.equal(final.search,expected);
    assert.equal(final.hash,'');
  }
});

test('Unity 桌面入口与加载页使用风起千屿',()=>{
  const desktop=readFileSync(new URL('../../Tide/Tools/Desktop/index.html',import.meta.url),'utf8');
  assert.match(desktop,/<title>风起千屿<\/title>/);
  assert.match(desktop,/<h1 id="game-title">风起千屿<\/h1>/);
  assert.match(desktop,/aria-label="风起千屿游戏画布"/);
});

test('历史静态入口只保留旅程编号，直接打开本地文件不运行旧游戏',()=>{
  const template=readFileSync(new URL('../src/mainEntry.html',import.meta.url),'utf8').replaceAll('\r\n','\n');
  for(const name of ['index.html','adventure.html']){
    const html=readFileSync(new URL('../../game/'+name,import.meta.url),'utf8').replaceAll('\r\n','\n');
    assert.equal(html,template);
    assert.doesNotMatch(html,/journeyMenu|valley\.js|<canvas|<a\s/i);
    const script=html.match(/<script>([^]*?)<\/script>/)![1];
    for(const [scheme,query,expected] of [
      ['https:','?event=rain&journey=2&legacy=1#test','https://host/game/tide/?journey=2'],
      ['http:','?journey=4&trial=play','http://host/game/tide/'],
      ['file:','?journey=1','']
    ]){
      let result='';
      vm.runInNewContext(script,{URL,location:{protocol:scheme,href:scheme+'//host/game/'+name+query,replace:(url:string)=>{result=url;}}});
      assert.equal(result,expected);
    }
  }
});
