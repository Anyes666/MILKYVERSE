import type {Land,Theme} from './base.ts';
const palettes:[Land,string][]=[
  ['valley','315887 fbd5ab b2d6df 438eaa 86ad79 b0a398 79eedb ffd680 202a47 f8a88e'],
  ['rain',  '3e629e f3bfd6 b1cbe7 367aad 72aca1 919bb3 78dcff ffda6b 232b53 ff9aa1'],
  ['garden','748acb fce6c4 f3d7d7 538c9b 8eb574 c8b7a3 b4f794 ffc15a 45305c ffabbb'],
  ['keep',  '231948 a25b96 6e568d 473c82 635683 827490 d591ff ffc86f 1a1037 f781b3'],
  ['loft',  'ad70a0 ffd5ac eeb6bd 8a96bd 84a693 d6a796 ffe2ef ffb560 482541 f8759a'],
  ['port',  '101645 4863a6 3c4984 142e74 375a8b 6174a0 5edffc ffe579 101e48 849dff'],
  ['post',  '465593 f9a479 cc9a9d 405f8a 747e84 99808b ffaa77 ffdd8c 25274b ff8e70'],
  ['metro', '123448 6d998e 5e8991 24546d 366860 5f8189 75f1c8 fcd385 122233 e08262'],
  ['hollow','16273a 91a988 637e79 2d676d 688c5e 7c8884 b9f48e ffd96f 112e38 fff8bd'],
  ['snow',  '456eae fff7e4 cedff4 5389bb bbdaeb a2b6d8 abf5ff ffd783 1d305e ffffff'],
  ['deep',  '15123e 5155a4 49477c 213568 3e5677 59668f 74cbff ffc779 100f34 c189f6'],
  ['home',  '4e7bc7 ffe1ad f2d7b3 4f9caa 93b36b cda58c 77e5b1 ffc561 3e2b48 f8837c']
];
export function themeFor(chapter:number):Theme{
  const [land,palette]=palettes[chapter-1]??palettes[0];
  const [top,horizon,mist,water,grass,stone,accent,gold,ink,petal]=palette.split(' ').map(v=>'#'+v);
  return {land,top,horizon,mist,water,grass,stone,accent,gold,ink,petal};
}
