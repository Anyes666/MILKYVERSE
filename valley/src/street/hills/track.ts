const {sin,cos}=Math;
export const span=8.6;
export const pier0=-3.85;
export const tide=-.56;
export const level=(x:number)=>3.42+.32*sin(.129*x-.72)-.13*cos(.205*x);
export const track=(x:number)=>-10.94+1.4*sin(.133*x+.61)+.48*sin(.227*x);
