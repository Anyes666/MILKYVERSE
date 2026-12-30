// Read-only buffer audit for Chrome/ANGLE regressions. Never shipped in the game.
(()=>{
 const audit=window.qagl={frames:0,draws:0,instanced:0,invalid:[],calls:[],defs:{},issues:[],begin:performance.now()};
 const watched=new WeakSet();
 const wrap=(C,k,hook)=>{
   if(!C?.prototype[k])return;
   const prev=C.prototype[k];
   C.prototype[k]=function(...args){const result=prev.apply(this,args);try{hook(this,args,result);}catch(e){if(audit.issues.length<3)audit.issues.push(String(e))}return result;};
 };
 const ctx=new WeakMap();
 let id=0;
 function state(gl){
   if(!ctx.has(gl))ctx.set(gl,{vaos:new Map(),sizes:new WeakMap(),numbers:new WeakMap(),programs:new WeakMap(),drawIdx:new WeakMap(),ranges:new WeakMap(),vao:null,frame:0,totals:{},vertexCount:0,instanceCount:0,types:{}});
   return ctx.get(gl)
 }
 function number(s,obj){
   if(!obj)return null;
   if(!s.numbers.has(obj))s.numbers.set(obj,++id);
   return s.numbers.get(obj)
 }
 function vao(s){
   if(!s.vaos.has(s.vao))s.vaos.set(s.vao,{slots:[],index:null})
   return s.vaos.get(s.vao);
 }
 function attr(s,n){return vao(s).slots[n]??={enabled:false,div:0}}
 const bytes=t=>t===5120||t===5121?1:t===5122||t===5123||t===5131?2:4;
 function onData(gl,[target,raw,b,offset=0,len]){
   const s=state(gl),v=vao(s),ab=target===gl.ARRAY_BUFFER,ib=target===gl.ELEMENT_ARRAY_BUFFER;
   if(!ab&&!ib)return;
   const binding=ab?s.buf:v.index;
   if(!binding)return;
   const n=typeof raw==='number'?raw:len?len*(raw.BYTES_PER_ELEMENT||1):raw.byteLength-offset*(raw.BYTES_PER_ELEMENT||1);
   s.sizes.set(binding,n);
   if(ib&&ArrayBuffer.isView(raw))s.ranges.set(binding,{src:raw,offset:offset*(raw.BYTES_PER_ELEMENT||1),cache:{}});
 }
 function range(s,buf,offset,type,n){
   const r=s.ranges.get(buf);
   if(!r)return -1;
   const key=offset+'/'+type+'/'+n;
   if(r.cache[key]!==undefined)return r.cache[key];
   const Type=type===5121?Uint8Array:type===5123?Uint16Array:Uint32Array;
   let max=0;
   const arr=new Type(r.src.buffer,r.src.byteOffset+r.offset+offset,n);
   for(let i=0;i<arr.length;i++)if(arr[i]>max)max=arr[i];
   return r.cache[key]=max
 }
 function meta(gl,s){
   const p=s.program;
   if(!p)return {};
   if(s.programs.has(p))return s.programs.get(p);
   const m={};
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
     const a=gl.getActiveAttrib(p,i);if(!a)continue;
     m[gl.getAttribLocation(p,a.name)]=a.name;
   }
   s.programs.set(p,m);return m;
 }
 function call(gl,[mode,n,type,offset,count=1]){
   const s=state(gl),v=vao(s);
   audit.draws++;s.vertexCount+=n*count;s.instanceCount+=count;
   if(count>1)audit.instanced++;
   if(!count||!n)return;
   const max=range(s,v.index,offset,type,n),attrs=[];
   let bad=false;
   for(const [i,a] of v.slots.entries()){
     if(!a?.enabled||!a.buf)continue;
     const step=a.stride||a.size*bytes(a.type);
     const need=(a.div?Math.floor((count-1)/a.div):max)*step+a.offset+a.size*bytes(a.type);
     const actual=s.sizes.get(a.buf);
     if(need>actual){
       bad=true;attrs.push({i,buf:number(s,a.buf),attr:meta(gl,s)[i],need,actual,divisor:a.div,stride:step,size:a.size,offset:a.offset})
     }
   }
   const key=[n,count,max,number(s,s.program),number(s,s.vao)];
   if(bad&&audit.invalid.length<12&&!watched.has(v)){
     watched.add(v);
     audit.invalid.push({draw:audit.draws,at:performance.now(),key,attrs,program:meta(gl,s)});
   }
   const label=[n,max,number(s,s.program),number(s,s.vao)].join('/');
   let row=audit.defs[label];
   if(!row)audit.defs[label]=row={n,max,draws:0,count:0,instances:0};
   row.count=Math.max(count,row.count);row.instances+=count;row.draws++;
 }
 const C=WebGL2RenderingContext;
 wrap(C,'bindBuffer',(g,[k,b])=>{const s=state(g);if(k===g.ARRAY_BUFFER)s.buf=b;if(k===g.ELEMENT_ARRAY_BUFFER)vao(s).index=b});
 wrap(C,'bufferData',onData);
 wrap(C,'bindVertexArray',(g,[v])=>{state(g).vao=v});
 wrap(C,'deleteVertexArray',(g,[v])=>{state(g).vaos.delete(v)});
 wrap(C,'useProgram',(g,[p])=>{state(g).program=p});
 for(const k of ['vertexAttribIPointer','vertexAttribPointer'])wrap(C,k,(g,args)=>{
   const s=state(g),[i,size,type]=args,[stride,offset]=args.slice(-2);
   Object.assign(attr(s,i),{size,type,stride,offset,buf:s.buf})
 });
 wrap(C,'vertexAttribDivisor',(g,[i,d])=>{attr(state(g),i).div=d});
 wrap(C,'enableVertexAttribArray',(g,[i])=>{attr(state(g),i).enabled=true});
 wrap(C,'disableVertexAttribArray',(g,[i])=>{attr(state(g),i).enabled=false});
 wrap(C,'drawElementsInstanced',call);wrap(C,'drawElements',call);
 let last=0;
 const frame=()=>{
   const d=audit.draws-last;last=audit.draws;
   if(d>0){audit.frames++;audit.calls.push(d)}
   requestAnimationFrame(frame);
 };requestAnimationFrame(frame)
})()