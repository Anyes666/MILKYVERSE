// Stable names are keyed by spawn id, so crossing a save boundary cannot rename a friend.
export const herd:Readonly<Record<string,string>>=Object.freeze({
  creek:'小瀑',warden:'栗子',grove1:'松果',ridge:'扁桃',trail0:'团团',trail1:'石榴',
  trail3:'麦粒',trail4:'白露',trail6:'蘑菇',trail7:'山楂',trail9:'云豆'
});
export const herdMember=(id:string)=>Object.hasOwn(herd,id);
export function knownFriends(value:unknown,fallen:string[]){
  return Array.isArray(value)?Array.from(new Set<string>(value.filter(id=>typeof id==='string'&&herdMember(id)&&fallen.includes(id)))):[];
}
