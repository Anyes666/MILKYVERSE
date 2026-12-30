import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {partyOrder} from '../src/characters.ts';
import {Valley,solidAt} from '../src/world.ts';
import {frame} from '../src/voyage/dialogueCast.ts';
import {layOut} from '../src/field/survey.ts';
import {guestLens,guestMark,guestScale} from '../src/field/guestLens.ts';
import type {FieldContext} from '../src/field/live.ts';

test('现场近景在横屏、窄屏和竖屏给头饰与对白留空，取景方向与演员朝向一致',()=>{
  const p={x:47,y:2,z:-35,yaw:1.3};
  for(const id of [...partyOrder,'moomoo','stone','echo'] as const)for(const ratio of [866/308,16/9,4/3,9/16]){
    const {eye,target,fov,hideHero}=guestLens(p,id,ratio);
    const [sight,depth,top]=frame[id],size=guestScale(id);
    assert.equal(hideHero,true);
    assert.ok(Math.abs(Math.atan2(eye.x-target.x,eye.z-target.z)-p.yaw)<1e-6);
    const range=Math.hypot(eye.x-p.x,eye.z+p.z);
    const tilt=Math.atan2(eye.y-target.y,range-depth*size);
    const row=(y:number,d:number)=>.5-Math.tan(tilt+Math.atan2(p.y+y*size-eye.y,range-d*size))/(2*Math.tan(fov/2));
    assert.ok(row(top,depth)>.09,id);
    assert.ok(row(sight,depth)>.25&&row(sight,depth)<.45,id);
    assert.ok(row(sight-.13,depth)<.72,id);
  }
});

test('从四侧接近各剧情地点，访客落脚点与机位避开地形和实体障碍',()=>{
  const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const sites=layOut(world).filter(s=>['story','lamp','rain','bond','mist','meet'].includes(s.category));
  assert.ok(sites.length>=100);
  for(const site of sites)for(const direction of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const hero={x:site.x+Math.sin(direction)*1.4,z:site.z-Math.cos(direction)*1.4};
    const sim={hero,places:world.data.items,visitors:[],save:{groveBridge:false,rift:false},party:{state:{unlocked:['frog']}}};
    const mark=guestMark({site,ui:{sim,view:{world}}} as unknown as FieldContext);
    assert.ok(mark,site.id);
    assert.equal(world.floor(mark.x,mark.z,site.y,false),mark.y);
    for(let i=0;i<10;i++){
      const x=mark.x+Math.sin(mark.yaw)*i*.4,z=mark.z-Math.cos(mark.yaw)*i*.4;
      assert.ok(world.ground(x,z)<mark.y+.72,site.id);
      for(const p of world.nearby(x,z))if(solidAt(p,mark.y+(i?.64:0)))
        assert.ok(Math.hypot(x-p.x,z-p.z)>=p.c+.5,site.id);
    }
  }
});
