import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {atlasRelief, bleed} from '../src/atlasPaint.ts';
import {bounds, Z} from '../src/space.ts';
import {channel} from '../src/ridgeTerrain.ts';
import {riverX, Valley, type Point} from '../src/world.ts';

const world = new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {grid} = world.data;
const project = (p: Point) => ({
  x: (p.x-grid.x)*660/((grid.nx-1)*grid.step),
  y: 600-(p.z-grid.z)*600/((grid.nz-1)*grid.step)
});
const {tones,w,h,pitch} = atlasRelief(world,project,660,600);
function sample(x: number, z: number) {
  const p = project({x,z});
  const i = Math.floor((p.x+bleed)/pitch), j = Math.floor((p.y+bleed)/pitch);
  assert.ok(i>=0 && j>=0 && i<w && j<h);
  const k = 4*(j*w+i);
  return {red:tones[k], green:tones[k+1], blue:tones[k+2], alpha:tones[k+3]};
}

test('纸质地图按实测河床上色，河心、干岸、上游和谷外南湾分别取样', () => {
  const water = (x: number, z: number) => {
    const {blue,red} = sample(x,z);
    return blue-red > 65;
  };
  let channels = 0;
  for (let z=grid.z+4; z<Z(32); z+=5) {
    const x = riverX(z);
    if (!world.deep(x,z)) continue;
    assert.ok(water(x,z), '河心 Z='+z);
    for (const side of [-1,1]) assert.equal(water(x+side*10,z),false,'河岸 Z='+z);
    channels++;
  }
  assert.ok(channels>40);
  assert.equal(water(riverX(Z(40)),Z(40)),false);
  for (const offset of [4,15,24,32]) assert.ok(water(channel(offset),grid.z-offset));
});

test('小地图在可行走边界和望雪台四周有连续底色', () => {
  const places: Point[] = [world.places.get('snow')!,world.places.get('inlet')!];
  for (const x of [bounds.x0,bounds.x1]) for (const z of [bounds.z0,bounds.z1]) {
    places.push({x,z});
  }
  for (const place of places) {
    const {x,y}=project(place);
    assert.ok(x+bleed>=50 && y+bleed>=50);
    assert.ok(x+bleed+50<=w*pitch && y+bleed+50<=h*pitch);
  }
  for (let k=3; k<tones.length; k+=4) assert.equal(tones[k],255);
});
