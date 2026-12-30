// The village smith bends a pair of bronze hoops around a strip of enamel.
// All gates share one piece of geometry, even the small bells on the mushrooms.
export function bellwork(){
  const positions:number[]=[],finish:number[]=[],indices:number[]=[];
  const {sin,cos,PI}=Math,tau=2*PI;
  const point=(a:number,r:number,z:number,kind:number,shine:number,speed=0)=>{
    positions.push(r*cos(a),r*sin(a),z);
    finish.push(kind,shine,speed);
    return positions.length/3-1;
  };
  function bridge(a:number,b:number,c:number,d:number){indices.push(a,b,c,b,d,c);}
  function band(r:number,w:number,k:number,z=0,depth=1,n=104){
    const t=6,base=positions.length/3;
    for(let i=0;i<n;i++){
      const a=tau*i/n,gloss=.81+.13*cos(2*a-.3)+.06*sin(7*a);
      for(let j=0;j<t;j++){
        const q=tau*j/t;
        point(a,r+w*cos(q),z+w*depth*sin(q),k,(.82+.36*sin(q-.43))*gloss);
        const v=base+t*i,u=base+t*((i+1)%n),next=(j+1)%t;
        bridge(v+j,v+next,u+j,u+next);
      }
    }
  }
  // Eight raised scallops with a tapered painted crest on either side.
  function leaf(start:number,length:number,r:number,delta:number,bend:number,width:number,z:number,k:number,n=7,speed=0){
    for(let i=0;i<=n;i++){
      const u=i/n,a=start+u*length,w=.04+.96*Math.sin(PI*u);
      const c=r+delta*u+bend*Math.sin(PI*u);
      const j=point(a,c-width*w,z,k,.69,speed);
      point(a,c,z+.52*w*width,k,1.24,speed);point(a,c+width*w,z,k,.9,speed);
      if(i){bridge(j-3,j-2,j,j+1);bridge(j-2,j-1,j+1,j+2);}
    }
  }
  // Cut stones on the seam. Two facets on the back keep the silhouette
  // legible from either end of the route.
  function opal(a:number,r:number,w:number,h:number,z:number,k:number,speed=0){
    const j=point(a,r+h,z,k,1.21,speed);
    point(a-w,r,z,k,1.03,speed);point(a,r-h,z,k,.67,speed);point(a+w,r,z,k,.51,speed);
    for(const side of [-1,1]){
      const q=point(a,r,z+h*side*.56,k,1.06,speed);
      for(let n=0;n<4;n++)indices.push(j+n,j+((n+1)%4),q);
    }
  }
  band(1,.018,0,0,.86);
  band(.978,.0064,1);band(1.022,.0064,1);
  band(1.041,.0033,2,.001,1,88);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    for(const s of [-1,1]){
      leaf(a+.006*s,.293*s,1.086,-.054,-.025,.013,0,1);
      leaf(a+.036*s,.104*s,1.073,-.015,.013,.012,.003,0);
      leaf(a+.01*s,.178*s,.974,-.003,-.021,.008,-.001,2);
      if(!(i%2)){
        leaf(a+.005*s,.108*s,1.175,-.1,-.014,.008,0,1);
        leaf(a+.022*s,.109*s,1.159,-.068,.006,.011,0,2);
      }
    }
    opal(a,1.039,.045,.068,.004,1);
    for(const s of [-1,1])opal(a,1.04,.031,.049,s*.024,0);
    if(i%2===0)opal(a,1.18,.015,.028,0,2);
    const b=a+.49*PI/4;
    opal(b,1.039,.016,.027,.002,1);
    // These thin ribbons travel around the hoop, leaving the centre clear.
    leaf(a,.156,.918,.014,.003,.005,.014,2,8,-.38);
    opal(a+.157,.934,.009,.016,.014,2,-.38);
  }
  return {positions,indices,finish};
}
