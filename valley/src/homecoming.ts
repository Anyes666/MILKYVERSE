import type {CharacterId} from './characters.ts';

// Coordinates and timing shared by collisions, animation, chimes and the camera.
export const bellWait={x:2.1,z:421.9};
export const littleDrummer={x:5.86,z:420.24};
export const dinnerHost={x:6.05,z:-36.32};
export const rollCall={start:.38,step:.66,answer:3.6,end:7.4};
export const tableTime={step:3.8,dance:19,end:23.4};
export const placesAtTable: Record<CharacterId,{x:number,z:number,yaw:number}>={
  // Characters face across the circle, leaving the camera side open.
  mouse:{x:3.41,z:-37.43,yaw:.79},
  egg:{x:7.97,z:-37.82,yaw:-.72},
  frog:{x:3.08,z:-39.38,yaw:1.21},
  // The extended family gathers along the outside arc behind the four place settings.
  ember:{x:1.75,z:-38.22,yaw:1.14},
  brook:{x:10.57,z:-38.09,yaw:-1.14},
  gale:{x:2.57,z:-34.13,yaw:.76},
  moss:{x:9.04,z:-36.77,yaw:-.87},
  volt:{x:4.42,z:-41.23,yaw:2.09},
  frost:{x:7.63,z:-41.12,yaw:-2.04},
  dune:{x:1.03,z:-35.37,yaw:.94},
  luna:{x:10.78,z:-40.04,yaw:-1.42},
  aban:{x:8.93,z:-39.32,yaw:-1.23},
  // Leave the cook's route clear while seating the guests from the star-rain chapter.
  sunny:{x:4.31,z:-34.83,yaw:2.73},
  eve:{x:7.23,z:-32.36,yaw:-2.97},
  verna:{x:8.73,z:-34.4,yaw:-2.62},
  peach:{x:-.35,z:-37.35,yaw:1.81},
  aster:{x:11.1,z:-34.7,yaw:-2.28},
  shiori:{x:-.5,z:-33.1,yaw:2.3},
  mio:{x:12.9,z:-36.5,yaw:-1.92},
  milu:{x:6.12,z:-42.36,yaw:0},
  serenna:{x:3.48,z:-31.8,yaw:2.79}
};
