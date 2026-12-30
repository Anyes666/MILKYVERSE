import {Vector3,type Quaternion} from '@babylonjs/core/Maths/math.vector';

// Support distances in 0.1 mm model units every 2.5 degrees, including
// the gold trim. Project the bind vertices used by footwork.shell on
// (0,cos(a),-sin(a)) about the same 0.71 m centre and negate the minimum.
const radius=[
  4863,4889,4917,4940,4962,4976,4987,4992,4991,4985,4971,4954,4930,4899,4865,4826,4781,4732,
  4681,4626,4570,4512,4453,4434,4426,4408,4383,4349,4307,4257,4258,4294,4327,4351,4367,4377,
  4382,4379,4373,4359,4338,4314,4284,4252,4213,4166,4119,4064,4056,4123,4182,4245,4314,4384,
  4452,4522,4588,4652,4713,4772,4827,4878,4925,4967,5006,5039,5069,5093,5111,5125,5134,5138,
  5137,5131,5120,5104,5084,5058,5027,4991,4951,4906,4857,4804,4747,4686,4622,4555,4486,4415,
  4344,4272,4200,4130,4061,3997,3938,3972,4002,4025,4052,4096,4132,4176,4239,4293,4340,4378,
  4408,4430,4444,4449,4445,4433,4419,4403,4391,4393,4387,4398,4411,4416,4453,4512,4570,4626,
  4681,4732,4781,4826,4865,4899,4930,4954,4971,4985,4991,4992,4987,4976,4962,4940,4917,4889
];

function pivot(q:Quaternion,s:Vector3,out:Vector3){
  const {x,y,z,w}=q,n=radius.length;
  const yy=1-2*(x*x+z*z),yz=2*(y*z-w*x);
  const u=((Math.atan2(yy,yz)/(2*Math.PI)+1)%1)*n,i=Math.floor(u);
  const r=(radius[i]+(radius[(i+1)%n]-radius[i])*(u-i))*.0001;
  const h=(.71/1.46)*s.z;
  return out.set(2*(x*z+w*y)*h,yz*h-r*Math.hypot(yy*s.y,yz*s.z),(1-2*(x*x+y*y))*h);
}
type Pose={q:Quaternion,s:Vector3,p:Vector3};
export class ShellBlend {
  private a=Vector3.Zero();
  private b=Vector3.Zero();
  private current=Vector3.Zero();
  // Blending root positions would sweep the shell through the floor
  // halfway out of a roll. Blend the centre and ground clearance instead.
  correct(from:Pose,to:Pose,q:Quaternion,s:Vector3,p:Vector3,t:number){
    pivot(from.q,from.s,this.a);
    pivot(to.q,to.s,this.b);
    pivot(q,s,this.current);
    Vector3.LerpToRef(this.a,this.b,t,this.a);
    p.addInPlace(this.a).subtractInPlace(this.current);
  }
}
