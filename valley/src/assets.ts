declare const __PARTY_ASSET_VERSIONS__:Record<string,string>;
export function localAsset(file:string){
  const hash=typeof __PARTY_ASSET_VERSIONS__==='undefined'?undefined:__PARTY_ASSET_VERSIONS__[file];
  return 'assets/'+file+(hash?'?v='+hash:'');
}
