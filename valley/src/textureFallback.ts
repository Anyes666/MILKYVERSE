import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import type {Scene} from '@babylonjs/core/scene';

// WebGL checks every active sampler before a draw, even behind a dynamic
// early-out. Bind a complete 1px texture while a render target is disabled.
const empty=new WeakMap<Scene,RawTexture>();
export function neutralSampler(scene:Scene){
  let texture=empty.get(scene);
  if(!texture){
    texture=RawTexture.CreateRGBATexture(new Uint8Array([255,255,255,0]),1,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE);
    texture.name='柔光底色';
    empty.set(scene,texture);
  }
  return texture;
}
