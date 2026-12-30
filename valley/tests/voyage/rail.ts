import {rest,type Orders} from '../../src/voyage/base.ts';
import {ferryX,forkX,islandY,pointsX,trackY} from '../../src/voyage/rail/chart.ts';
import {aligned,inner,locked,proximity,type Dispatch} from '../../src/voyage/rail/rules.ts';

// Aim for one clear actuation a second before each arrival. This leaves the
// earlier car enough room to traverse any linked points on the opposite shore.
export function pilot(a:Dispatch):Orders{
  const order=rest();
  const car=a.urgent;
  if(locked(car)||proximity(car)>50||aligned(car,a.run))return order;
  order.tap={u:ferryX(car.side,inner(car)?pointsX:forkX),v:inner(car)?trackY[car.exit]:islandY[1]};
  return order;
}
