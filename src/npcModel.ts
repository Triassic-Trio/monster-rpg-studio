// Private artwork is imported as indexed pixel layers. No art is bundled here.
export const FRAME_WIDTH=16,FRAME_HEIGHT=32,COLUMNS=3,ROWS=4;
export const SHEET_WIDTH=FRAME_WIDTH*COLUMNS,SHEET_HEIGHT=FRAME_HEIGHT*ROWS,PIXELS=SHEET_WIDTH*SHEET_HEIGHT;
export const DIRECTIONS=['down','left','right','up'] as const;
export type Direction=typeof DIRECTIONS[number];
export const APPEARANCE_KEYS=['body','skinTone','hair','hairColor','outfit','outfitColor','headwear','accessory'] as const;
export type AppearanceKey=typeof APPEARANCE_KEYS[number];
export type Appearance=Record<AppearanceKey,string>;
type Body={id:string;label:string;art:Uint8Array};
type Part={id:string;label:string;art:Map<string,Uint8Array>};
type Palette={id:string;label:string;colors:string[]};
type Choice={id:string;label:string};
export type NpcPack={id:string;name:string;fixedColors:string[];bodies:Body[];hair:Part[];outfits:Part[];headwear:Part[];accessories:Part[];skinTones:Palette[];hairColors:Palette[];outfitColors:Palette[]};
export type NpcDesign={format:'triassic-npc-v1';packId:string;id:string;name:string;occupation:string;personality:string;backstory:string;dialogue:string[];behaviour:'stationary'|'wandering';appearance:Appearance};
const obj=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==='object'&&!Array.isArray(o);
const fail=(s:string):never=>{throw new Error(s)};
const idValid=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(v);
const labelValid=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=100&&v.trim()===v;
const colorValid=(v:unknown):v is string=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
export function decodeRle(value:unknown,maxIndex:number):Uint8Array{
  if(typeof value!=='string'||value.length>PIXELS*4||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))return fail('Invalid encoded sprite layer.');
  const bytes=atob(value);if(bytes.length%2)return fail('Incomplete sprite run.');
  const out=new Uint8Array(PIXELS);let pos=0;
  for(let i=0;i<bytes.length;i+=2){const count=bytes.charCodeAt(i),index=bytes.charCodeAt(i+1);if(!count||index>maxIndex||pos+count>PIXELS)return fail('Invalid sprite run or colour index.');out.fill(index,pos,pos+count);pos+=count;}
  if(pos!==PIXELS)return fail('Sprite layer has incorrect dimensions.');
  return out;
}
export function parseNpcPack(value:unknown):NpcPack{
  if(!obj(value)||value.format!=='triassic-npc-pack-v1'||!idValid(value.id)||!labelValid(value.name)||value.frameWidth!==16||value.frameHeight!==32||value.columns!==3||value.rows!==4||value.encoding!=='rle-indexed-u8'||JSON.stringify(value.directions)!==JSON.stringify(DIRECTIONS))return fail('Invalid Triassic NPC asset pack or frame order.');
  if(!Array.isArray(value.fixedColors)||value.fixedColors.length<1||value.fixedColors.length>243||!value.fixedColors.every(colorValid))return fail('Invalid fixed palette.');
  const fixedColors=value.fixedColors as string[];const maxIndex=12+fixedColors.length;
  function list(v:unknown):Record<string,unknown>[]{
    if(!Array.isArray(v)||v.length<1||v.length>64||!v.every(x=>obj(x)&&idValid(x.id)&&labelValid(x.label)))return fail('Invalid NPC option list.');
    if(new Set(v.map(x=>x.id)).size!==v.length)return fail('Duplicate NPC option.');
    return v;
  }
  const choice=(v:Record<string,unknown>):Choice=>({id:v.id as string,label:v.label as string});
  const bodies=list(value.bodies).map(v=>({...choice(v),art:decodeRle(v.art,maxIndex)}));
  const parts=(v:unknown)=>list(v).map(v=>{
    const art=v.art;
    if(!obj(art)||Object.keys(art).length!==bodies.length||!bodies.every(b=>Object.hasOwn(art,b.id)))return fail('Missing body-specific artwork.');
    return {...choice(v),art:new Map(bodies.map(b=>[b.id,decodeRle(art[b.id],maxIndex)]))};
  });
  const palettes=(v:unknown)=>list(v).map(v=>{
    if(!Array.isArray(v.colors)||v.colors.length!==4||!v.colors.every(colorValid))return fail('Invalid NPC colour palette.');
    return {...choice(v),colors:v.colors as string[]};
  });
  return {id:value.id,name:value.name,fixedColors,bodies,hair:parts(value.hair),outfits:parts(value.outfits),headwear:parts(value.headwear),accessories:parts(value.accessories),skinTones:palettes(value.skinTones),hairColors:palettes(value.hairColors),outfitColors:palettes(value.outfitColors)};
}
export function options(pack:NpcPack,key:AppearanceKey):Choice[]{
  return {body:pack.bodies,skinTone:pack.skinTones,hair:pack.hair,hairColor:pack.hairColors,outfit:pack.outfits,outfitColor:pack.outfitColors,headwear:pack.headwear,accessory:pack.accessories}[key];
}
export function defaultAppearance(pack:NpcPack):Appearance{
  const preferred:Partial<Appearance>={hair:'side-part',skinTone:'light',outfit:'casual',outfitColor:'green'};
  return Object.fromEntries(APPEARANCE_KEYS.map(k=>[k,options(pack,k).find(x=>x.id===preferred[k])?.id??options(pack,k)[0].id])) as Appearance;
}
export function randomAppearance(pack:NpcPack,random=Math.random):Appearance{
  return Object.fromEntries(APPEARANCE_KEYS.map(k=>{const o=options(pack,k);return [k,o[Math.min(o.length-1,Math.max(0,Math.floor(random()*o.length)))].id]})) as Appearance;
}
export function makeDesign(pack:NpcPack,id:string):NpcDesign{
  if(!idValid(id))return fail('Invalid NPC identifier.');
  return {format:'triassic-npc-v1',packId:pack.id,id,name:'',occupation:'Villager',personality:'',backstory:'',dialogue:[],behaviour:'stationary',appearance:defaultAppearance(pack)};
}
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
export function parseNpcDesign(v:unknown,pack:NpcPack):NpcDesign{
  if(!obj(v)||v.format!=='triassic-npc-v1'||v.packId!==pack.id||!idValid(v.id)||!text(v.name,80)||!text(v.occupation,100)||!text(v.personality,1000)||!text(v.backstory,4000)||!Array.isArray(v.dialogue)||v.dialogue.length>50||!v.dialogue.every(x=>text(x,1000))||(v.behaviour!=='stationary'&&v.behaviour!=='wandering')||!obj(v.appearance))return fail('Invalid NPC design or different private pack required.');
  const appearance=v.appearance;
  for(const k of APPEARANCE_KEYS)if(!options(pack,k).some(x=>x.id===appearance[k]))return fail('Unknown appearance option: '+k);
  return {format:'triassic-npc-v1',packId:pack.id,id:v.id,name:v.name,occupation:v.occupation,personality:v.personality,backstory:v.backstory,dialogue:[...v.dialogue],behaviour:v.behaviour,appearance:Object.fromEntries(APPEARANCE_KEYS.map(k=>[k,appearance[k]])) as Appearance};
}
const get=<T extends Choice>(list:T[],id:string):T=>list.find(x=>x.id===id)??fail('Unknown option: '+id);
function rgb(c:string){return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];}
export function compose(pack:NpcPack,a:Appearance):Uint8ClampedArray{
  const colors=['#000000',...get(pack.skinTones,a.skinTone).colors,...get(pack.hairColors,a.hairColor).colors,...get(pack.outfitColors,a.outfitColor).colors,...pack.fixedColors].map(rgb);
  const layers=[get(pack.bodies,a.body).art,get(pack.outfits,a.outfit).art.get(a.body)!,get(pack.hair,a.hair).art.get(a.body)!,get(pack.headwear,a.headwear).art.get(a.body)!,get(pack.accessories,a.accessory).art.get(a.body)!];
  const out=new Uint8ClampedArray(PIXELS*4);
  for(const layer of layers)for(let i=0;i<PIXELS;i++){const index=layer[i];if(!index)continue;const c=colors[index];out.set([c[0],c[1],c[2],255],i*4);}
  return out;
}
export function frameRect(direction:Direction,column:number){
  if(!DIRECTIONS.includes(direction)||!Number.isInteger(column)||column<0||column>=COLUMNS)return fail('Invalid NPC frame.');
  return {sx:column*FRAME_WIDTH,sy:DIRECTIONS.indexOf(direction)*FRAME_HEIGHT,w:FRAME_WIDTH,h:FRAME_HEIGHT};
}
export function animationColumn(elapsed:number,walking:boolean){
  return walking?[1,0,1,2][Math.floor(Math.max(0,elapsed)/140)%4]:1;
}
export function fileStem(d:NpcDesign){const slug=d.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||'npc';return slug+'-'+d.id;}
export function exportNpc(d:NpcDesign){
  return {...d,sprite:{file:fileStem(d)+'.png',frameWidth:16,frameHeight:32,columns:3,rows:4,directions:[...DIRECTIONS],idleColumn:1,walkColumns:[0,1,2,1]}};
}
