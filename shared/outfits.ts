export const OUTFITS = {
  indigo: { name:'Áo lam đi chùa', tunic:'#626b82', edging:'#485169', pants:'#4b5364', shoe:'#302f31' },
  brown: { name:'Áo nâu công quả', tunic:'#936f52', edging:'#624731', pants:'#514939', shoe:'#3e332d' },
  linen: { name:'Áo vải đi dạo', tunic:'#dcd4bd', edging:'#a69b81', pants:'#646e62', shoe:'#534a3a' }
} as const;
export type OutfitId=keyof typeof OUTFITS;
export const isOutfit=(v:unknown):v is OutfitId=>typeof v==='string'&&Object.hasOwn(OUTFITS,v);
export const readOutfit=(v:unknown):OutfitId=>isOutfit(v)?v:'indigo';
