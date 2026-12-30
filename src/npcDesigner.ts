import { APPEARANCE_KEYS, DIRECTIONS, SHEET_WIDTH, SHEET_HEIGHT, FRAME_WIDTH, FRAME_HEIGHT, type AppearanceKey, type Direction, type NpcPack, type NpcDesign, options, parseNpcPack, parseNpcDesign, makeDesign, randomAppearance, compose, frameRect, animationColumn, exportNpc, fileStem } from './npcModel';
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const button=(id:string)=>$<HTMLButtonElement>(id);
const input=(id:string)=>$<HTMLInputElement>(id);
const select=(id:string)=>$<HTMLSelectElement>(id);
const field=(id:string)=>$<HTMLInputElement|HTMLTextAreaElement>(id);
const packKey='triassic.npc.private-pack.v1',libraryKey='triassic.npc.library.v1';
let pack:NpcPack|undefined,design:NpcDesign|undefined,dirty=false,busy=false;
let facing:Direction='down',lastFrame=-1,lastFacing:Direction|undefined,raf=0;
const sheet=$<HTMLCanvasElement>('npc-sheet'),preview=$<HTMLCanvasElement>('npc-preview');
const context=sheet.getContext('2d')!,pctx=preview.getContext('2d')!;
const labels:Record<AppearanceKey,string>={body:'Body type',skinTone:'Skin tone',hair:'Hairstyle',hairColor:'Hair colour',outfit:'Outfit',outfitColor:'Outfit colour',headwear:'Headwear',accessory:'Accessory'};
function status(message:string,error=false){$('npc-status').textContent=message;$('npc-status').classList.toggle('error',error);}
function report(e:unknown){status(e instanceof Error?e.message:String(e),true);}
function storage(key:string){try{return localStorage.getItem(key)}catch{return null}}
function saveStorage(key:string,value:string){try{localStorage.setItem(key,value);return true}catch{return false}}
function newId(){return 'npc-'+crypto.randomUUID().slice(0,8)}
function confirmDiscard(){return !dirty||confirm('Discard unsaved character changes? Export or save first to keep them.')}
function drawFrame(now:number,force=false){
  if(!design||!pack)return;
  const k=animationColumn(now,input('npc-walk').checked);
  if(force||k!==lastFrame||facing!==lastFacing){
    const {sx,sy,w,h}=frameRect(facing,k);pctx.clearRect(0,0,FRAME_WIDTH,FRAME_HEIGHT);pctx.imageSmoothingEnabled=false;
    pctx.drawImage(sheet,sx,sy,w,h,0,0,w,h);lastFrame=k;lastFacing=facing;
  }
}
function redraw(){
  if(!pack||!design)return;const pixels=compose(pack,design.appearance);
  const data=context.createImageData(SHEET_WIDTH,SHEET_HEIGHT);data.data.set(pixels);context.putImageData(data,0,0);drawFrame(performance.now(),true);
}
function tick(t:number){raf=0;if($('npc-view').hidden)return;drawFrame(t);raf=requestAnimationFrame(tick);}
function tab(showNpc:boolean){
  $('map-view').hidden=showNpc;$('map-actions').hidden=showNpc;$('npc-view').hidden=!showNpc;
  button('tab-map').setAttribute('aria-pressed',String(!showNpc));button('tab-npc').setAttribute('aria-pressed',String(showNpc));
  if(raf){cancelAnimationFrame(raf);raf=0;}if(showNpc)raf=requestAnimationFrame(tick);
}
button('tab-map').onclick=()=>tab(false);button('tab-npc').onclick=()=>tab(true);
function savedDesigns():unknown[]{
 const raw=storage(libraryKey);if(!raw)return [];
 const list:unknown=JSON.parse(raw);if(!Array.isArray(list))throw new Error('Local NPC library is invalid.');return list;
}
function savedForPack():NpcDesign[]{
  if(!pack)return [];
  return savedDesigns().flatMap(v=>{
    try{return [parseNpcDesign(v,pack!)]}catch{return []}
  });
}
function refreshLibrary(){
  const list=select('npc-saved-list'),selected=list.value;
  const records=savedForPack();
  list.replaceChildren(new Option(records.length?'Select a saved NPC':'No saved NPCs',''),...records.map(v=>new Option(v.name||v.occupation||v.id,v.id)));
  if(records.some(v=>v.id===selected))list.value=selected;
  else if(design&&records.some(v=>v.id===design!.id))list.value=design.id;
  button('npc-load').disabled=!list.value;button('npc-delete').disabled=!list.value;
}
function renderAppearance(){
  if(!pack||!design)return;
  const root=$('npc-appearance');root.replaceChildren();
  for(const key of APPEARANCE_KEYS){
    const id='npc-appearance-'+key,l=document.createElement('label');l.htmlFor=id;l.textContent=labels[key];
    const s=document.createElement('select');s.id=id;
    for(const option of options(pack,key))s.add(new Option(option.label,option.id));
    s.value=design.appearance[key];s.onchange=()=>{if(!design)return;design.appearance[key]=s.value;dirty=true;redraw();};
    root.append(l,s);
  }
}
function syncFields(){
  if(!design)return;
  input('npc-name').value=design.name;input('npc-occupation').value=design.occupation;
  select('npc-behaviour').value=design.behaviour;field('npc-personality').value=design.personality;field('npc-backstory').value=design.backstory;
  field('npc-dialogue').value=design.dialogue.join('\n\n');renderAppearance();redraw();refreshLibrary();
}
function collect():NpcDesign{
  if(!pack||!design)throw new Error('Import an NPC pack first.');
  const candidate={...design,name:input('npc-name').value.trim(),occupation:input('npc-occupation').value.trim(),personality:field('npc-personality').value.trim(),backstory:field('npc-backstory').value.trim(),behaviour:select('npc-behaviour').value,dialogue:field('npc-dialogue').value.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean)};
  return parseNpcDesign(candidate,pack);
}
for(const id of ['npc-name','npc-occupation','npc-behaviour','npc-personality','npc-backstory','npc-dialogue']){$(id).addEventListener('input',()=>{dirty=true;});}
async function loadPack(raw:string,restore=false){
  if(raw.length>4_000_000)throw new Error('NPC pack exceeds 4 MB.');
  const next=parseNpcPack(JSON.parse(raw));
  if(pack&&pack.id!==next.id&&!confirmDiscard())return;
  const same=pack?.id===next.id;
  pack=next;if(!same||!design){design=makeDesign(next,newId());dirty=false;}
  if(restore){
    const saved=savedForPack();if(saved.length)design=saved.at(-1)!;
  }
  $('npc-empty').hidden=true;$('npc-content').hidden=false;
  $('npc-pack-status').textContent=next.name;
  const persisted=saveStorage(packKey,raw);
  // Same pack import must not erase changes currently typed into character fields.
  if(!same||!dirty)syncFields();else{renderAppearance();redraw();refreshLibrary();}
  status(persisted?'Private NPC pack ready.':'NPC pack loaded for this session; local storage unavailable.');
}
async function action(work:()=>void|Promise<void>){
  if(busy)return;busy=true;
  try{await work();}catch(e){report(e)}finally{busy=false;}
}
async function fileText(f:File){if(f.size>4_000_000)throw new Error('File exceeds 4 MB.');return f.text();}
button('npc-import').onclick=button('npc-import-start').onclick=()=>input('npc-pack-file').click();
input('npc-pack-file').onchange=()=>{const f=input('npc-pack-file').files?.[0];input('npc-pack-file').value='';if(f)void action(async()=>loadPack(await fileText(f)));};
button('npc-new').onclick=()=>{if(!pack||!confirmDiscard())return;design=makeDesign(pack,newId());dirty=false;syncFields();status('New character ready.');};
button('npc-random').onclick=()=>{if(!pack||!design)return;design.appearance=randomAppearance(pack);dirty=true;renderAppearance();redraw();status('Appearance randomised.');};
button('npc-occupation-outfit').onclick=()=>{
 if(!pack||!design)return;const role=input('npc-occupation').value.trim().toLowerCase();
 const map:Record<string,string>={'villager':'casual','scientist':'scientist','fisherman':'fisherman','farmer':'farmer','miner':'miner','merchant':'merchant','medical staff':'medical','trainer':'trainer','ranger':'ranger','sailor':'sailor'};
 const outfit=Object.hasOwn(map,role)?map[role]:'';
 if(!options(pack,'outfit').some(x=>x.id===outfit)){status('No outfit preset for this occupation. Choose any outfit manually.',true);return;}
 design.appearance.outfit=outfit;dirty=true;renderAppearance();redraw();status('Occupation outfit applied.');
};
button('npc-save').onclick=()=>void action(()=>{
 const candidate=collect();const list=savedDesigns().filter(v=>!(v&&typeof v==='object'&&(v as NpcDesign).id===candidate.id&&(v as NpcDesign).packId===candidate.packId));
 list.push(candidate);
 if(!saveStorage(libraryKey,JSON.stringify(list)))throw new Error('Local storage is unavailable or full. Export an NPC JSON instead.');
 design=candidate;dirty=false;refreshLibrary();status('NPC saved locally.');
});
select('npc-saved-list').onchange=()=>{button('npc-load').disabled=!select('npc-saved-list').value;button('npc-delete').disabled=!select('npc-saved-list').value;};
button('npc-load').onclick=()=>void action(()=>{
 const candidate=savedForPack().find(x=>x.id===select('npc-saved-list').value);if(!candidate||!confirmDiscard())return;
 design=candidate;dirty=false;syncFields();status('Saved NPC loaded.');
});
button('npc-delete').onclick=()=>void action(()=>{
 const id=select('npc-saved-list').value;if(!pack||!id||!confirm('Delete the selected local save? Exported files will not be deleted.'))return;
 const list=savedDesigns().filter(v=>!(v&&typeof v==='object'&&(v as NpcDesign).id===id&&(v as NpcDesign).packId===pack!.id));
 if(!saveStorage(libraryKey,JSON.stringify(list)))throw new Error('Local save could not be deleted.');
 if(design?.id===id)dirty=true;refreshLibrary();status('Local NPC save removed.');
});
button('npc-open-json').onclick=()=>input('npc-json-file').click();
input('npc-json-file').onchange=()=>{const f=input('npc-json-file').files?.[0];input('npc-json-file').value='';if(!f||!pack)return;void action(async()=>{
 const candidate=parseNpcDesign(JSON.parse(await fileText(f)),pack!);if(!confirmDiscard())return;
 design=candidate;dirty=false;syncFields();status('NPC JSON loaded.');
});};
function download(blob:Blob,filename:string){
 const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
button('npc-export-json').onclick=()=>void action(()=>{
 const candidate=collect();download(new Blob([JSON.stringify(exportNpc(candidate),null,2)+'\n'],{type:'application/json'}),fileStem(candidate)+'.json');status('NPC JSON exported. Export the matching PNG as well.');
});
button('npc-export-png').onclick=()=>void action(async()=>{
 const candidate=collect();
 const blob=await new Promise<Blob>((resolve,reject)=>sheet.toBlob(b=>b?resolve(b):reject(new Error('Could not export PNG.')),'image/png'));
 download(blob,fileStem(candidate)+'.png');status('Transparent 48 × 128 PNG exported. Export the matching NPC JSON as well.');
});
document.querySelectorAll<HTMLButtonElement>('[data-facing]').forEach(b=>b.onclick=()=>{
 const next=b.dataset.facing as Direction;if(!DIRECTIONS.includes(next))return;facing=next;
 document.querySelectorAll<HTMLButtonElement>('[data-facing]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.facing===facing)));drawFrame(performance.now(),true);
});
input('npc-walk').onchange=()=>drawFrame(performance.now(),true);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
const raw=storage(packKey);if(raw)void action(()=>loadPack(raw,true));
