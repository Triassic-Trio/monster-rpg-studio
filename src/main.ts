import './style.css';
import { TILE, type Catalogue, type Layout, parsePack, catalogue, newLayout, parseLayout, place, eraseAt, objectFits, lineCells, inBounds, History, dimensions } from './model';
import { drawFrame, renderMap } from './render';
import { filterAssets, paletteCategories, paletteBiomes, thumbnailSize } from './palette';

const $ = <T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const btn=(id:string)=>$<HTMLButtonElement>(id);
const input=(id:string)=>$<HTMLInputElement>(id);
const canvas=$<HTMLCanvasElement>('map');
const ctx=canvas.getContext('2d')!;
const KEY_PACK='triassic.private-pack.v1',KEY_LAYOUT='triassic.saved-layout.v1';
let cat:Catalogue|undefined,layout:Layout|undefined,images=new Map<string,HTMLImageElement>();
let active='terrain:grass-0',tool:'paint'|'erase'='paint',hover:{x:number;y:number}|undefined;
let before:Layout|undefined,last:{x:number;y:number}|undefined,pointer:number|undefined,changed=false;
let busy=false,dirty=false;
const history=new History();
const status=(s:string,error=false)=>{$('status').textContent=s;$('status').classList.toggle('error',error);};
const error=(e:unknown)=>status(e instanceof Error?e.message:String(e),true);
function safeStorageSet(key:string,value:string){
  try{localStorage.setItem(key,value);return true;}catch{return false;}
}
function safeStorageGet(key:string){try{return localStorage.getItem(key);}catch{return null;}}
function updateControls(){
  const ready=!!cat&&!!layout&&!busy;
  for(const id of ['new-map','save','export-json','export-png','open','paint','erase','zoom','grid','search','category','biome','clear-filters','name','width','height'])($<HTMLButtonElement|HTMLInputElement|HTMLSelectElement>(id)).disabled=!ready;
  btn('restore').disabled=!ready||!safeStorageGet(KEY_LAYOUT);
  btn('undo').disabled=!ready||!history.canUndo;btn('redo').disabled=!ready||!history.canRedo;
  btn('import-pack').disabled=busy;btn('import-start').disabled=busy;
  btn('paint').setAttribute('aria-pressed',String(tool==='paint'));btn('erase').setAttribute('aria-pressed',String(tool==='erase'));
}
function syncFields(){
  if(!layout)return;
  input('name').value=layout.name;input('width').value=String(layout.width);input('height').value=String(layout.height);
  canvas.width=layout.width*TILE;canvas.height=layout.height*TILE;
  $('empty-stage').hidden=true;$('canvas-wrap').hidden=false;
  zoom();
}
function zoom(){const z=Number($<HTMLSelectElement>('zoom').value);canvas.style.width=canvas.width*z+'px';canvas.style.height=canvas.height*z+'px';}
function renderTo(context:CanvasRenderingContext2D,l:Layout,c:Catalogue,editor:boolean){
  renderMap(context,images,l,c);
  if(!editor)return;
  if(input('grid').checked){
    context.strokeStyle='rgba(22,42,31,.18)';context.lineWidth=1;context.beginPath();
    for(let x=1;x<l.width;x++){context.moveTo(x*TILE+.5,0);context.lineTo(x*TILE+.5,l.height*TILE);}
    for(let y=1;y<l.height;y++){context.moveTo(0,y*TILE+.5);context.lineTo(l.width*TILE,y*TILE+.5);}
    context.stroke();
  }
  if(hover&&inBounds(l,hover.x,hover.y)){
    const a=c.assets.get(active);const isObject=tool==='paint'&&a?.kind==='object';
    const w=isObject?a.frame.width:TILE,h=isObject?a.frame.height:TILE;
    const x=hover.x*TILE,y=(hover.y+1)*TILE-h;
    const fits=!isObject||objectFits(l,a,hover.x,hover.y);
    if(isObject&&fits){context.globalAlpha=.55;drawFrame(context,images,a.frame,x,y);context.globalAlpha=1;}
    context.strokeStyle=tool==='erase'||!fits?'#ff927a':'#f9f0c4';context.lineWidth=1;
    context.strokeRect(x+.5,y+.5,w-1,h-1);
  }
}
function render(){if(layout&&cat)renderTo(ctx,layout,cat,true);}
function resetPaletteFilters(){
  if(!cat)return;
  input('search').value='';
  const populate=(id:string,all:string,values:string[])=>{
    const select=$<HTMLSelectElement>(id);
    select.replaceChildren(new Option(all,''),...values.map(value=>new Option(value,value)));
    select.value='';
  };
  populate('category','All categories',paletteCategories(cat.assets.values()));
  populate('biome','All biomes',paletteBiomes(cat.assets.values()));
}
function drawPalette(){
  const root=$('palette');root.replaceChildren();if(!cat)return;
  const filtered=filterAssets(cat.assets.values(),{query:input('search').value,category:$<HTMLSelectElement>('category').value,biome:$<HTMLSelectElement>('biome').value});
  $('asset-count').textContent=filtered.length+' / '+cat.assets.size+' assets';
  const picked=cat.assets.get(active);
  $('selected-asset').textContent=tool==='erase'?'Tool: Erase':picked?'Selected: '+picked.label+(filtered.some(a=>a.key===active)?'':' (outside filters)'):'';
  for(const group of paletteCategories(filtered)){
    const items=filtered.filter(a=>a.group===group);
    if(!items.length)continue;
    const title=document.createElement('h3');title.textContent=group;root.append(title);
    const box=document.createElement('div');box.className='assets';root.append(box);
    for(const a of items){
      const b=document.createElement('button');b.className='asset'+(active===a.key&&tool==='paint'?' selected':'');
      b.type='button';b.dataset.key=a.key;b.title=a.label+' · '+a.biome+' · '+a.group;b.setAttribute('aria-pressed',String(active===a.key&&tool==='paint'));
      const thumb=document.createElement('canvas');thumb.width=96;thumb.height=64;
      const c=thumb.getContext('2d')!;c.imageSmoothingEnabled=false;c.fillStyle='#243c32';c.fillRect(0,0,96,64);
      const {w,h}=thumbnailSize(a.frame.width,a.frame.height);drawFrame(c,images,a.frame,Math.floor((96-w)/2),Math.floor((64-h)/2),w,h);
      const text=document.createElement('span');text.textContent=a.label;b.append(thumb,text);
      b.addEventListener('click',()=>{active=a.key;tool='paint';drawPalette();updateControls();render();status(a.label+' selected');});box.append(b);
    }
  }
  if(!root.children.length){const p=document.createElement('p');p.className='empty-palette';p.textContent='No matching assets';root.append(p);}
}
async function loadPack(raw:string,restore=false){
  if(raw.length>8_000_000)throw new Error('Asset pack exceeds 8 MB.');
  const pack=parsePack(JSON.parse(raw)),next=catalogue(pack);
  if(layout&&cat&&pack.id!==cat.pack.id&&dirty&&!confirm('Changing asset packs will discard the unsaved map. Continue?'))return;
  const newImages=new Map<string,HTMLImageElement>();
  await Promise.all(pack.sheets.map(s=>new Promise<void>((resolve,reject)=>{
    const im=new Image();
    im.onload=()=>{if(im.naturalWidth!==s.imagewidth||im.naturalHeight!==s.imageheight){reject(new Error('PNG size does not match '+s.name));return;}newImages.set(s.name,im);resolve();};
    im.onerror=()=>reject(new Error('Could not decode '+s.name));im.src=s.imageData;
  })));
  const same=cat?.pack.id===pack.id;cat=next;images=newImages;
  if(!same||!layout){layout=newLayout(pack.id,'Untitled map',32,24);history.clear();dirty=false;}
  if(restore){
    const local=safeStorageGet(KEY_LAYOUT);
    if(local){try{layout=parseLayout(JSON.parse(local),next);}catch{/* old/different pack: start blank */}}
  }
  active=next.assets.has(active)?active:'terrain:grass-0';hover=undefined;
  const persisted=safeStorageSet(KEY_PACK,raw);$('pack-status').textContent=pack.name;
  resetPaletteFilters();syncFields();drawPalette();render();status(persisted?'Private pack ready — select an asset to begin.':'Pack ready for this session; browser storage is unavailable.');
}
async function fileText(file:File){if(file.size>8_000_000)throw new Error('File exceeds 8 MB.');return file.text();}
async function withBusy(work:()=>Promise<void>){busy=true;updateControls();try{await work();}catch(e){error(e);}finally{busy=false;updateControls();}}
function setTool(t:'paint'|'erase'){tool=t;drawPalette();updateControls();render();status(t==='erase'?'Erase objects or reset terrain to grass.':'Select an asset, then click the map.');}
function endStroke(){
  if(before&&changed){history.commit(before);dirty=true;}
  before=undefined;last=undefined;pointer=undefined;changed=false;updateControls();
}
function commitUndo(redo=false){if(!layout)return;endStroke();layout=redo?history.redo(layout):history.undo(layout);dirty=true;syncFields();render();updateControls();status(redo?'Redone.':'Undone.');}
function cellAt(e:PointerEvent){const r=canvas.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)*canvas.width/r.width/TILE),y:Math.floor((e.clientY-r.top)*canvas.height/r.height/TILE)};}
function apply(x:number,y:number){
  if(!layout||!cat||!inBounds(layout,x,y))return;
  const a=cat.assets.get(active);
  if(tool==='erase'){changed=eraseAt(layout,cat,x,y)||changed;}
  else if(a){const placed=place(layout,a,x,y);changed=placed||changed;if(!placed&&a.kind==='object'&&!objectFits(layout,a,x,y))status('Move the object fully inside the map.',true);}
}
canvas.addEventListener('pointerdown',e=>{
  if(!layout||!cat||busy||pointer!==undefined||e.button!==0)return;
  e.preventDefault();canvas.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture(e.pointerId);
  before=structuredClone(layout);changed=false;const c=cellAt(e);hover=c;last=c;apply(c.x,c.y);render();
});
canvas.addEventListener('pointermove',e=>{
  const c=cellAt(e);hover=c; $('coords').textContent=layout&&inBounds(layout,c.x,c.y)?'Tile '+c.x+', '+c.y:'—';
  if(layout&&cat&&pointer===e.pointerId&&last&&(tool==='erase'||cat.assets.get(active)?.kind==='ground')){
    // Ignore points outside the grid; re-entering starts a fresh segment rather than drawing huge lines.
    if(inBounds(layout,c.x,c.y)&&inBounds(layout,last.x,last.y)){for(const p of lineCells(last.x,last.y,c.x,c.y).slice(1))apply(p.x,p.y);}
    else if(inBounds(layout,c.x,c.y))apply(c.x,c.y);
    last=c;
  }
  render();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if((e as PointerEvent).pointerId===pointer){endStroke();render();}});
canvas.addEventListener('pointerleave',()=>{if(pointer===undefined){hover=undefined;$('coords').textContent='—';render();}});
btn('import-pack').onclick=btn('import-start').onclick=()=>input('pack-file').click();
input('pack-file').onchange=()=>{const f=input('pack-file').files?.[0];input('pack-file').value='';if(f)void withBusy(async()=>loadPack(await fileText(f)));};
btn('open').onclick=()=>input('layout-file').click();
input('layout-file').onchange=()=>{
  const f=input('layout-file').files?.[0];input('layout-file').value='';if(!f||!cat)return;
  void withBusy(async()=>{const next=parseLayout(JSON.parse(await fileText(f)),cat!);if(dirty&&!confirm('Replace the current unsaved map?'))return;layout=next;dirty=false;history.clear();syncFields();render();status('Layout opened.');});
};
btn('new-map').onclick=()=>{
  if(!cat)return;
  const w=Number(input('width').value),h=Number(input('height').value);
  if(!dimensions(w,h)){status('Map width and height must be 8–128 tiles.',true);return;}
  if(layout&&dirty&&!confirm('Discard the current unsaved layout and create a blank map?'))return;
  layout=newLayout(cat.pack.id,input('name').value,w,h);history.clear();dirty=false;hover=undefined;syncFields();render();updateControls();status('New blank map created.');
};
input('name').onchange=()=>{if(layout){const name=input('name').value.trim().slice(0,80)||'Untitled map';if(name!==layout.name){history.commit(layout);layout.name=name;dirty=true;}input('name').value=name;updateControls();}};
btn('save').onclick=()=>{if(!layout)return;if(safeStorageSet(KEY_LAYOUT,JSON.stringify(layout))){dirty=false;status('Saved locally. Export JSON for a portable backup.');}else status('Browser storage is unavailable or full. Export JSON instead.',true);updateControls();};
btn('restore').onclick=()=>{if(!cat)return;try{const s=safeStorageGet(KEY_LAYOUT);if(!s)throw new Error('No layout saved locally.');const next=parseLayout(JSON.parse(s),cat);if(dirty&&!confirm('Restore local save and discard unsaved changes?'))return;layout=next;dirty=false;history.clear();syncFields();render();updateControls();status('Local layout restored.');}catch(e){error(e);}};
function filename(){return (layout?.name||'map').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'map';}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
btn('export-json').onclick=()=>{if(!layout)return;download(new Blob([JSON.stringify(layout,null,2)+'\n'],{type:'application/json'}),filename()+'.layout.json');status('Layout JSON exported.');};
btn('export-png').onclick=()=>{
  if(!layout||!cat)return;const out=document.createElement('canvas');out.width=layout.width*TILE;out.height=layout.height*TILE;
  renderTo(out.getContext('2d')!,layout,cat,false);const name=filename()+'.png';out.toBlob(blob=>{if(blob){download(blob,name);status('PNG exported at native resolution, without grid or selection.');}else status('PNG export failed.',true);},'image/png');
};
btn('paint').onclick=()=>setTool('paint');btn('erase').onclick=()=>setTool('erase');
btn('undo').onclick=()=>commitUndo();btn('redo').onclick=()=>commitUndo(true);
input('search').oninput=drawPalette;
$<HTMLSelectElement>('category').onchange=drawPalette;$<HTMLSelectElement>('biome').onchange=drawPalette;
btn('clear-filters').onclick=()=>{resetPaletteFilters();drawPalette();};
input('grid').onchange=render;$<HTMLSelectElement>('zoom').onchange=zoom;
window.addEventListener('keydown',e=>{if($('map-view').hidden||!layout||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();commitUndo(e.shiftKey);}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();commitUndo(true);}else if(e.key.toLowerCase()==='e')setTool('erase');else if(e.key.toLowerCase()==='b')setTool('paint');});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
updateControls();
const saved=safeStorageGet(KEY_PACK);if(saved)void withBusy(async()=>loadPack(saved,true));
