import type {LanternId} from './characters.ts';

export const bellInvitation='还有一只空碗吗？';
// The commission seen alongside each portrait and the corresponding recording share a line.
export const requests:Record<LanternId,string>={
  ember:'请把正门和屋顶都拍进晚霞里。面包出炉的时候，我想知道回家的人从路上会看见什么。',
  brook:'去营地正南的河口，朝水面开阔的地方看。能把那条有红白帆的邮船，连船舷一起拍给我吗？',
  gale:'在取景时点「追鲸」，从上方拍下它背上的星点。我想给眼神不太好的老邮差画一张夜路图。',
  moss:'苔林双铃后面有棵白里透粉的树。请从南边把树冠和挂铃的枝杈一起拍下来。贴近树干时，先退几步。',
  volt:'从风琴驿石路往上看，框住驿门和最上面的风轮。猜猜我会把风轮的影子写成几个音？',
  frost:'请在星夜拍下月相台的圆顶和正门。路过的人看见这扇门，就知道再晚也能进来躲风。',
  dune:'请沿着蓝白地砖退几步，把窑门和发亮的蓝瓦一起拍给我。下次开窑，我想照着这张照片配釉。',
  luna:'打开「观星」，点亮属于我的那颗星，再按快门。我还没到家时，也可以选中它给我留个位子。',
};
