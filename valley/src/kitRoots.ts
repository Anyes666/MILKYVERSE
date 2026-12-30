export type KitGraph={nodes:{name:string}[],scenes:{nodes:number[]}[]};

// Both the asset compiler and the loader can consume the original, full kit.
// Keep this expression in one place. A change to a root name affects both.
export function filterBackdrop(kit:KitGraph){
  for(const scene of kit.scenes)
    scene.nodes=scene.nodes.filter(id=>!/^(?:Tree|Spire|Butterfly$|Wing$|Chime$|Vine$|Rune$|Seal$|Crate$|Meadow[012]$|Rock[0-5]$|Shrub[13]$|Fruit$)/.test(kit.nodes[id].name));
}
