import type {ValleyView} from '../src/render.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {rootSoilShader,soilEdges} from '../src/rootSoil.ts';

type Sector={mesh:Mesh,kind:string,far:boolean,original:Float32Array,middle:boolean};
// Test-only WebGL2 transform feedback. Feed the same decoded near and middle
// vertices, thin-instance matrices, packed texture and GLSL into a separate GL
// context. Read positions back. Expected surface is the independent rule grid.
export function rootFeedback(v:ValleyView){
  const w=v.world,g=w.data.grid;
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2')!;
  const vs=`#version 300 es
precision highp float;
precision highp sampler2D;
#define texture2D texture
layout(location=0) in vec3 point;
layout(location=1) in mat4 tree;
out vec4 transformed;
${rootSoilShader(g)}
void main(){
  vec4 p=tree*vec4(point,1.);vec3 N=normalize(vec3(.2,.91,.32));
  float before=p.y;
  plant(p,tree,point.y,N);
  transformed=vec4(p.xyz,before);
  gl_Position=vec4(0.,0.,0.,1.);
}`;
  const program=gl.createProgram()!;
  for(const [stage,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,
    '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}']] as const){
    const s=gl.createShader(stage)!;
    gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)!);
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.transformFeedbackVaryings(program,['transformed'],gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)!);
  gl.useProgram(program);
  const tex=gl.createTexture(),pixels=soilEdges(g);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,g.nx-1,g.nz,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
  gl.uniform1i(gl.getUniformLocation(program,'rootSoil'),0);
  gl.enable(gl.RASTERIZER_DISCARD);
  const feedback=gl.createTransformFeedback();
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);
  const rows=[];
  for(const {mesh,kind,far,original,middle} of v.sectors as unknown as Sector[]){
    if(far||!kind.startsWith('Tree'))continue;
    const geom=mesh.getVerticesData('position')!,roots=[];
    for(let i=0;i<geom.length;i+=3)if(geom[i+1]<=-.02)roots.push(geom[i],geom[i+1],geom[i+2]);
    const count=original.length/16,n=roots.length/3;
    if(!n)throw Error('缺少根须 '+kind);
    const pos=gl.createBuffer(),instances=gl.createBuffer(),out=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,pos);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(roots),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,original,gl.STATIC_DRAW);
    for(let i=1;i<5;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,(i-1)*16);gl.vertexAttribDivisor(i,1);
    }
    const data=new Float32Array(n*count*4);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,out);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.STREAM_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,out);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArraysInstanced(gl.POINTS,0,n,count);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data);
    if(gl.getError()!==gl.NO_ERROR)throw Error('树根顶点回读失败');
    for(const buf of [pos,instances,out])gl.deleteBuffer(buf);
    let ground=0,skipped=0,before=0,after=0,maxSink=-Infinity,maxGap=-Infinity,peak=-Infinity,changed=0,peakError=0;
    for(let t=0;t<count;t++){
      const k=t*16,cx=original[k+12],cz=-original[k+14],base=original[k+13];
      const check=Math.abs(w.ground(cx,cz)-base)<.01&&cx>=g.x&&cz>=g.z&&cx<=g.x+(g.nx-1)*g.step&&cz<=g.z+(g.nz-1)*g.step;
      if(check)ground++;else skipped++;
      for(let j=0;j<n;j++){
        const m=(t*n+j)*4,x=data[m],y=data[m+1],z=-data[m+2],old=data[m+3];
        if(!check){if(Math.abs(old-y)>.001)changed++;continue}
        const soil=w.ground(x,z);
        if(old-soil>.001)before++;if(y-soil>.001)after++;
        maxGap=Math.max(maxGap,y-soil);peak=Math.max(peak,old-soil);
        maxSink=Math.max(maxSink,soil-y);
        const expected=old+Math.min(soil-base,original[k+5]*.68);
        peakError=Math.max(peakError,Math.abs(y-expected));
      }
    }
    rows.push({kind,middle,ground,skipped,vertices:n*ground,before,after,maxSink,maxGap,peak,peakError,changed});
  }
  gl.disable(gl.RASTERIZER_DISCARD);
  gl.deleteTexture(tex);gl.deleteTransformFeedback(feedback);gl.deleteProgram(program);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {rows,textureBytes:pixels.byteLength};
}
