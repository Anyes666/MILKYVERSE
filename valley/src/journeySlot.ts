/** Keep the original database name intact. A test slot can never select a player's database. */
export function journeySlot(q:URLSearchParams){
  const raw=q.get('journey');
  return raw==='2'||raw==='3'?Number(raw):1;
}
export function journalName(q:URLSearchParams){
  if(q.get('trial')==='play')return 'milkwa.echo-valley.qa.'+((q.get('slot')||'play').replace(/[^a-z0-9-]/gi,'').slice(0,48)||'play');
  const slot=journeySlot(q);
  return 'milkwa.echo-valley.v1'+(slot===1?'':'.journey'+slot);
}
export function returnToGame(path:string,q:URLSearchParams){
  const slot=journeySlot(q);
  return path+(slot===1?'':'?journey='+slot);
}
export function markerFor(id:string|null,known:ReadonlyMap<string,unknown>){
  return id&&(known.has(id)||id==='bridge'||id==='secrets'||id==='beasts')?id:null;
}
