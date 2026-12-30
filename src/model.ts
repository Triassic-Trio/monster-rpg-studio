import { inferPalette, type PaletteMetadata } from './palette.ts';
export const TILE = 16;
export const MIN_SIZE = 8, MAX_SIZE = 128;
export type TileDef = {id:number; properties:{name:string;value:unknown}[]; animation?:{tileid:number;duration:number}[]};
export type Sheet = {name:string; tilewidth:number;tileheight:number;columns:number;tilecount:number;imagewidth:number;imageheight:number;tiles:TileDef[];imageData:string};
export type Pack = {format:'triassic-asset-pack-v1';id:string;name:string;sheets:Sheet[];palette?:Record<string,PaletteMetadata>};
export type Frame = {sheet:Sheet;id:number;width:number;height:number};
export type Asset = {key:string;label:string;group:string;biome:string;kind:'ground'|'object';frame:Frame;connected?:'path'|'water';style?:string;groundCover?:boolean};
export type Catalogue = {pack:Pack;assets:Map<string,Asset>;paths:Map<number,Frame>;water:Map<string,Frame>};
export type Placed = {asset:string;x:number;y:number};
export type Layout = {format:'triassic-layout-v1';packId:string;name:string;width:number;height:number;tileSize:16;anchor:'bottom-left-cell';ground:string[];objects:Placed[]};
const IS_INT = (n:unknown):n is number => typeof n==='number'&&Number.isInteger(n);
const obj = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const fail = (s:string):never => {throw new Error(s);};
const label = (s:string) => s.replace(/-/g,' ').replace(/^./,v=>v.toUpperCase());
export const prop=(tile:TileDef,k:string)=>tile.properties.find(p=>p.name===k)?.value;
export function dimensions(w:unknown,h:unknown):boolean{return IS_INT(w)&&IS_INT(h)&&w>=MIN_SIZE&&h>=MIN_SIZE&&w<=MAX_SIZE&&h<=MAX_SIZE;}
export function parsePack(value:unknown):Pack {
  if(!obj(value)||value.format!=='triassic-asset-pack-v1'||typeof value.id!=='string'||!value.id||typeof value.name!=='string'||!Array.isArray(value.sheets)||value.sheets.length<5||value.sheets.length>24)fail('Invalid Willowbrook asset pack.');
  const p=value as Pack;
  const expected=['Terrain','Water','Vegetation','Architecture','Environment'];
  if(new Set(p.sheets.map(s=>s?.name)).size!==p.sheets.length||!expected.every(n=>p.sheets.some(s=>s?.name===n)))fail('Pack must contain the five base tilesets and unique sheet names.');
  for(const s of p.sheets){
    if(typeof s.name!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(s.name))fail('Invalid sheet name.');
    const sizes=[s.tilewidth,s.tileheight,s.columns,s.tilecount,s.imagewidth,s.imageheight];
    if(!sizes.every(n=>IS_INT(n)&&n>0&&n<=4096)||s.imagewidth!==s.columns*s.tilewidth||s.tilecount!==s.columns*(s.imageheight/s.tileheight)||s.imageheight%s.tileheight!==0)fail('Invalid atlas dimensions: '+s.name);
    if(typeof s.imageData!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.imageData)||s.imageData.length>5_000_000)fail('Pack images must be embedded PNG files.');
    if(!Array.isArray(s.tiles)||s.tiles.length>4096)fail('Missing tile definitions: '+s.name);
    const ids=new Set<number>();
    for(const t of s.tiles){
      if(!obj(t)||!IS_INT(t.id)||t.id<0||t.id>=s.tilecount||ids.has(t.id)||!Array.isArray(t.properties)||!t.properties.every(p=>obj(p)&&typeof p.name==='string'))fail('Invalid tile metadata: '+s.name);
      ids.add(t.id);
    }
  }
  if(p.palette!==undefined){
    const validLabel=(s:unknown):s is string=>typeof s==='string'&&s.length>0&&s.length<=64&&s===s.trim()&&!/[\x00-\x1f\x7f]/.test(s);
    if(!obj(p.palette)||Object.keys(p.palette).length>100000)fail('Invalid palette metadata.');
    for(const [key,meta] of Object.entries(p.palette)){
      if(!key||!obj(meta)||!validLabel(meta.category)||!validLabel(meta.biome))fail('Invalid palette metadata: '+key);
    }
  }
  return p;
}
export function frame(sheet:Sheet,id:number,width=sheet.tilewidth,height=sheet.tileheight):Frame {
  if(!IS_INT(id)||id<0||id>=sheet.tilecount||!IS_INT(width)||!IS_INT(height)||width<1||height<1||width>sheet.tilewidth||height>sheet.tileheight||width%16||height%16)fail('Invalid native frame size: '+sheet.name);
  return {sheet,id,width,height};
}
export function frameRect(f:Frame){return {sx:(f.id%f.sheet.columns)*f.sheet.tilewidth,sy:Math.floor(f.id/f.sheet.columns)*f.sheet.tileheight+f.sheet.tileheight-f.height,sw:f.width,sh:f.height};}
export function catalogue(pack:Pack):Catalogue {
  const assets=new Map<string,Asset>(),paths=new Map<number,Frame>(),water=new Map<string,Frame>();
  const add=(a:Omit<Asset,'biome'>)=>{
    if(assets.has(a.key))fail('Duplicate asset: '+a.key);
    const meta=pack.palette&&Object.hasOwn(pack.palette,a.key)?pack.palette[a.key]:inferPalette(a);
    assets.set(a.key,{...a,group:meta.category,biome:meta.biome});
  };
  for(const s of pack.sheets){
    for(const t of s.tiles){
      if(s.name==='Terrain'){
        if(prop(t,'kind')==='grass')add({key:'terrain:grass-'+t.id,label:t.id===0?'Grass':'Grass '+t.id,group:'Terrain',kind:'ground',frame:frame(s,t.id)});
        else if(prop(t,'kind')==='path'){
          const mask=prop(t,'path-mask');if(!IS_INT(mask)||mask<0||mask>255)fail('Invalid path mask');paths.set(mask as number,frame(s,t.id));
        }
      }else if(s.name==='Water'){
        const mask=prop(t,'neighborMask'),style=prop(t,'shoreline');if(!IS_INT(mask)||mask<0||mask>255||(style!=='grass'&&style!=='rock'))fail('Invalid water mask');
        water.set(style+':'+mask,frame(s,t.id));
      }else if(prop(t,'studioKind')==='ground'){
        const n=prop(t,'asset');
        if(typeof n!=='string'||!n||s.tilewidth!==16||s.tileheight!==16)fail('Invalid extension ground asset.');
        add({key:s.name.toLowerCase()+':'+n,label:label(n as string),group:'Terrain',kind:'ground',frame:frame(s,t.id)});
      }else{
        const n=prop(t,s.name==='Environment'?'kind':'asset');
        if(typeof n!=='string'||!n)fail('Missing asset name: '+s.name);
        // Use the newer animated flower/tall grass artwork, static preview frame only.
        if(s.name==='Vegetation'&&prop(t,'groundCover')===true)continue;
        const w=s.name==='Environment'?16:prop(t,'artWidth'),h=s.name==='Environment'?16:prop(t,'artHeight');
        if(!IS_INT(w)||!IS_INT(h))fail('Missing artwork dimensions: '+n);
        add({key:s.name.toLowerCase()+':'+n,label:label(n as string),group:s.name==='Architecture'?'Buildings & props':s.name==='Vegetation'?'Vegetation':s.name==='Environment'?'Details':'Geography',kind:'object',frame:frame(s,t.id,w as number,h as number),groundCover:prop(t,'groundCover')===true});
      }
    }
  }
  const valid=new Set(Array.from({length:256},(_,i)=>normalizeMask(i)));
  for(const mask of valid)if(!paths.has(mask)||!water.has('grass:'+mask)||!water.has('rock:'+mask))fail('Incomplete terrain or shoreline definitions.');
  if(!assets.has('terrain:grass-0'))fail('Missing base grass.');
  add({key:'terrain:path',label:'Sand path',group:'Terrain',kind:'ground',connected:'path',frame:paths.get(255)!});
  for(const style of ['grass','rock'])add({key:'water:'+style,label:style==='grass'?'Water · grassy bank':'Water · rocky bank',group:'Terrain',kind:'ground',connected:'water',style,frame:water.get(style+':255')!});
  for(const key of Object.keys(pack.palette??{}))if(!assets.has(key))fail('Palette references unknown asset: '+key);
  return {pack,assets,paths,water};
}
export function normalizeMask(m:number){for(const [a,b,d] of [[1,2,16],[2,4,32],[4,8,64],[8,1,128]])if(!(m&a)||!(m&b))m&=~d;return m;}
export function neighborMask(x:number,y:number,match:(x:number,y:number)=>boolean){
  const dirs=[[0,-1,1],[1,0,2],[0,1,4],[-1,0,8],[1,-1,16],[1,1,32],[-1,1,64],[-1,-1,128]];
  return normalizeMask(dirs.reduce((s,[dx,dy,b])=>s+(match(x+dx,y+dy)?b:0),0));
}
export function inBounds(l:Layout,x:number,y:number){return x>=0&&y>=0&&x<l.width&&y<l.height;}
export function groundFrame(l:Layout,c:Catalogue,x:number,y:number):Frame {
  const a=c.assets.get(l.ground[y*l.width+x])!;
  if(!a.connected)return a.frame;
  const mask=neighborMask(x,y,(nx,ny)=>inBounds(l,nx,ny)&&c.assets.get(l.ground[ny*l.width+nx])?.connected===a.connected);
  return (a.connected==='path'?c.paths.get(mask):c.water.get(a.style+':'+mask))??a.frame;
}
export function newLayout(packId:string,name:string,w:number,h:number):Layout{
  if(!dimensions(w,h))fail('Map width and height must be 8–128 tiles.');
  return {format:'triassic-layout-v1',packId,name:name.trim().slice(0,80)||'Untitled map',width:w,height:h,tileSize:16,anchor:'bottom-left-cell',ground:Array(w*h).fill('terrain:grass-0'),objects:[]};
}
export function objectFits(l:Layout,a:Asset,x:number,y:number){return IS_INT(x)&&IS_INT(y)&&inBounds(l,x,y)&&x+a.frame.width/TILE<=l.width&&y+1-a.frame.height/TILE>=0;}
export function parseLayout(value:unknown,c:Catalogue):Layout {
  if(!obj(value)||value.format!=='triassic-layout-v1'||value.tileSize!==16||value.anchor!=='bottom-left-cell'||value.packId!==c.pack.id||typeof value.name!=='string'||!dimensions(value.width,value.height)||!Array.isArray(value.ground)||!Array.isArray(value.objects))fail('Invalid layout or a different asset pack is required.');
  const l=value as Layout;
  if(l.ground.length!==l.width*l.height||l.ground.some(k=>typeof k!=='string'||c.assets.get(k)?.kind!=='ground'))fail('Layout contains unknown ground assets.');
  if(l.objects.length>l.width*l.height*4)fail('Too many objects.');
  for(const o of l.objects){
    if(!obj(o)||typeof o.asset!=='string')fail('Invalid object.');
    const a=c.assets.get(o.asset);
    if(!a||a.kind!=='object'||!objectFits(l,a,o.x,o.y))fail('Unknown or out-of-bounds object: '+o.asset);
  }
  return structuredClone(l);
}
export function sortedObjects(l:Layout,c:Catalogue){return l.objects.map((o,index)=>({o,index,a:c.assets.get(o.asset)!})).sort((a,b)=>Number(!a.a.groundCover)-Number(!b.a.groundCover)||a.o.y-b.o.y||a.index-b.index);}
export function eraseAt(l:Layout,c:Catalogue,x:number,y:number):boolean{
  const hit=sortedObjects(l,c).reverse().find(({o,a})=>x>=o.x&&x<o.x+a.frame.width/TILE&&y<=o.y&&y>o.y-a.frame.height/TILE);
  if(hit){l.objects.splice(hit.index,1);return true;}
  const i=y*l.width+x;if(l.ground[i]!=='terrain:grass-0'){l.ground[i]='terrain:grass-0';return true;}return false;
}
export function place(l:Layout,a:Asset,x:number,y:number):boolean{
  if(!inBounds(l,x,y))return false;
  if(a.kind==='ground'){const i=y*l.width+x;if(l.ground[i]===a.key)return false;l.ground[i]=a.key;return true;}
  if(!objectFits(l,a,x,y)||l.objects.some(o=>o.asset===a.key&&o.x===x&&o.y===y))return false;
  l.objects.push({asset:a.key,x,y});return true;
}
export function lineCells(x0:number,y0:number,x1:number,y1:number){
  const out:{x:number;y:number}[]=[];const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let err=dx+dy;
  while(true){out.push({x:x0,y:y0});if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
  return out;
}
export class History {
  private entries:Layout[]=[];private future:Layout[]=[];
  get canUndo(){return this.entries.length>0;}get canRedo(){return this.future.length>0;}
  commit(before:Layout){this.entries.push(structuredClone(before));if(this.entries.length>30)this.entries.shift();this.future=[];}
  undo(current:Layout){const previous=this.entries.pop();if(!previous)return current;this.future.push(structuredClone(current));return previous;}
  redo(current:Layout){const next=this.future.pop();if(!next)return current;this.entries.push(structuredClone(current));return next;}
  clear(){this.entries=[];this.future=[];}
}
