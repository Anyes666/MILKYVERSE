// The ridge is a radial fan, not a regular height field. Build a compact
// spatial index directly from the triangles uploaded to the high detail mesh.
// Positions use Babylon's -Z here. Queries are always in rule coordinates.
export class Surface {
  private bins=new Map<number,number[]>();
  private vertices:Float32Array[]=[];
  private faces:Uint32Array[]=[];
  add(positions:number[],indices:number[],kind?:number[]){
    const id=this.vertices.length;
    const p=Float32Array.from(positions);
    this.vertices.push(p);
    this.faces.push(Uint32Array.from(indices));
    for(let i=0;i<indices.length;i+=3){
      if(kind&&(kind[4*indices[i]+3]!==0||kind[4*indices[i+1]+3]!==0||kind[4*indices[i+2]+3]!==0))continue;
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
      const x0=Math.floor(Math.min(p[a],p[b],p[c])/4),x1=Math.floor(Math.max(p[a],p[b],p[c])/4);
      const z0=Math.floor(-Math.max(p[a+2],p[b+2],p[c+2])/4),z1=Math.floor(-Math.min(p[a+2],p[b+2],p[c+2])/4);
      if(x1< -111||x0>110||z1< -68||z0>167)continue;
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const key=x+512*z;
        let bin=this.bins.get(key);
        if(!bin)this.bins.set(key,bin=[]);
        bin.push(id,i);
      }
    }
  }
  height(x:number,z:number,top=false,maxGrade=Infinity){
    const bin=this.bins.get(Math.floor(x/4)+512*Math.floor(z/4));
    let y=-Infinity;
    if(!bin)return y;
    for(let k=0;k<bin.length;k+=2){
      const id=bin[k],i=bin[k+1],f=this.faces[id],p=this.vertices[id];
      const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
      const u=x-p[a],v=-z-p[a+2],dx=p[b]-p[a],dz=p[b+2]-p[a+2];
      const tx=p[c]-p[a],tz=p[c+2]-p[a+2],det=dx*tz-dz*tx;
      if(Math.abs(det)<1e-8)continue; // vertical skirts
      const s=(tz*u-tx*v)/det,t=(dx*v-dz*u)/det;
      if(s< -1e-6||t< -1e-6||s+t>1.000001)continue;
      if(maxGrade!==Infinity){
        const dy=p[b+1]-p[a+1],ty=p[c+1]-p[a+1];
        if((tz*dy-dz*ty)**2+(dx*ty-tx*dy)**2>(maxGrade*det)**2)continue;
      }
      const h=p[a+1]*(1-s-t)+p[b+1]*s+p[c+1]*t;
      if(!top)return h;
      y=Math.max(y,h);
    }
    return y;
  }
}
