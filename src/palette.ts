import type { Asset } from './model';

export type PaletteMetadata = { category:string; biome:string };
export type PaletteFilter = { category:string; biome:string; query:string };
export const ALL = '';
const categoryOrder=['Terrain','Vegetation','Architecture','Services','Geography','Water','Infrastructure','Agriculture','Decorations','Encounters'];
const biomeOrder=['General','Coastal','Woodland','Mountain','Desert','Snowy','Urban','Farming'];

// Legacy packs lack explicit palette metadata. Classify their original semantic names;
// any future pack can override this or introduce new categories/biomes in its metadata.
export function inferPalette(a:Pick<Asset,'key'|'kind'|'group'>):PaletteMetadata {
  const [sheet,n='']=a.key.split(':');
  const prefix=n.split('-')[0];
  const biomes:Record<string,string>={coastal:'Coastal',woodland:'Woodland',mountain:'Mountain',desert:'Desert',snowy:'Snowy',urban:'Urban',farm:'Farming',farming:'Farming'};
  const biome=Object.hasOwn(biomes,prefix)?biomes[prefix]:Object.hasOwn(biomes,sheet)?biomes[sheet]:n==='dry-encounter-grass'||n==='dry-earth'?'Desert':n==='reeds-encounter-grass'?'Coastal':n==='upland-turf'||n==='cave-floor'?'Mountain':'General';
  let category:string;
  if(sheet==='water'||n==='ripple'||/(?:shallow-sea|deep-sea|frozen-lake)$/.test(n))category='Water';
  else if(a.kind==='ground')category=/^farm-(?:loam|ploughed-furrows|harvest-field)$/.test(n)?'Agriculture':'Terrain';
  else if(/encounter|tall-grass|dune-grass/.test(n))category='Encounters';
  else if(/^service-/.test(n)||/fish-market|market-stall|research-laboratory/.test(n))category='Services';
  else if(/(?:fence|stairs|bridge|slope|pier|walkway|lighthouse|^transport-|sailboat|gatehouse|stone-wall)/.test(n))category='Infrastructure';
  else if(sheet==='farming'&&n!=='farm-farmhouse')category='Agriculture';
  else if(/(?:cliff|ledge|cave|rock|boulder|dark-ore|crystal|snowbank)/.test(n))category='Geography';
  else if(/(?:cottage|lodge|station|chalet|hall|home|caravanserai|sanctuary|inn|townhouse|apartment|library|tent|farmhouse)$/.test(n))category='Architecture';
  else if(/(?:sign|marker|beacon|lamp|shell|buoy|crate|well|snowman|fountain|streetlight|bench|mailbox|planter|barrel)/.test(n))category='Decorations';
  else if(/(?:tree|bush|flowers|palm|pine|willow|fallen-log|stump|mushroom|cactus|hedge)/.test(n))category='Vegetation';
  else category=sheet==='architecture'?'Architecture':sheet==='vegetation'?'Vegetation':sheet==='environment'?'Decorations':a.group;
  return {category,biome};
}
export function orderedValues(values:Iterable<string>,preferred:string[]):string[]{
  return [...new Set(values)].sort((a,b)=>{
    const rank=(s:string)=>preferred.includes(s)?preferred.indexOf(s):preferred.length;
    return rank(a)-rank(b)||a.localeCompare(b);
  });
}
export const paletteCategories=(assets:Iterable<Asset>)=>orderedValues(Array.from(assets,a=>a.group),categoryOrder);
export const paletteBiomes=(assets:Iterable<Asset>)=>orderedValues(Array.from(assets,a=>a.biome),biomeOrder);
const normal=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function filterAssets(assets:Iterable<Asset>,filter:PaletteFilter):Asset[]{
  const terms=normal(filter.query).split(' ').filter(Boolean);
  return Array.from(assets).filter(a=>
    (!filter.category||a.group===filter.category)&&(!filter.biome||a.biome===filter.biome)&&
    terms.every(term=>normal(a.label+' '+a.key).includes(term)));
}
// Fit any native-size frame, including 112×80 arena or 32×80 lighthouse.
export function thumbnailSize(width:number,height:number,maxW=96,maxH=64){
  const fit=Math.min(3,maxW/width,maxH/height);
  const scale=fit>=1?Math.floor(fit):fit;
  return {w:Math.max(1,Math.floor(width*scale)),h:Math.max(1,Math.floor(height*scale))};
}
