import type {CharacterId} from './characters.ts';

// Coordinates and timing shared by collisions, animation, chimes and the camera.
export const bellWait={x:2.1,z:421.9};
export const littleDrummer={x:5.86,z:420.24};
export const dinnerHost={x:6.05,z:-36.32};
export const rollCall={start:.38,step:.66,answer:3.6,end:7.4};
export const tableTime={step:3.8,dance:19,end:23.4};
export const placesAtTable: Record<CharacterId,{x:number,z:number,yaw:number}>={
  // Characters face across the circle, leaving the camera side open.
  mouse:{x:3.98,z:-37.12,yaw:.79},
  egg:{x:8.23,z:-37.16,yaw:-.72},
  frog:{x:3.19,z:-39.32,yaw:1.21},
  aban:{x:8.93,z:-39.32,yaw:-1.23}
};
