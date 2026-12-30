import test from 'node:test';
import assert from 'node:assert/strict';
import {PIXELS,FRAME_WIDTH,FRAME_HEIGHT,SHEET_WIDTH,SHEET_HEIGHT,DIRECTIONS,APPEARANCE_KEYS,decodeRle,parseNpcPack,defaultAppearance,makeDesign,parseNpcDesign,compose,randomAppearance,options,frameRect,animationColumn,fileStem,exportNpc} from '../src/npcModel.ts';
// Synthetic one-pixel layers only; no private game artwork in public fixtures.
const encoded=(index=0,at=0)=>{
 const values=new Uint8Array(PIXELS);values[at]=index;const data=[];
 for(let i=0;i<values.length;){let j=i+1;while(j<values.length&&j-i<255&&values[j]===values[i])j++;data.push(j-i,values[i]);i=j;}
 return Buffer.from(data).toString('base64');
};
const body={id:'adult',label:'Adult',art:encoded(1)};
const parts=(id,index=0)=>({id,label:id,art:{adult:encoded(index,1)}});
const colors=(id,c)=>({id,label:id,colors:[c,c,c,c]});
const fixture={format:'triassic-npc-pack-v1',id:'test-pack',name:'Synthetic test pack',frameWidth:16,frameHeight:32,columns:3,rows:4,directions:[...DIRECTIONS],encoding:'rle-indexed-u8',fixedColors:['#010203'],bodies:[body],hair:[parts('none'),parts('hair',5)],outfits:[parts('shirt',9)],headwear:[parts('none')],accessories:[parts('none'),parts('pin',13)],skinTones:[colors('skin','#112233')],hairColors:[colors('hair','#aabbcc')],outfitColors:[colors('shirt','#884422')]};
test('valid pack and base defaults, 16×32 × 12 frame contract',()=>{
 const p=parseNpcPack(fixture);const a=defaultAppearance(p);assert.ok(APPEARANCE_KEYS.every(k=>options(p,k).some(x=>x.id===a[k])));assert.equal(SHEET_WIDTH,48);assert.equal(SHEET_HEIGHT,128);assert.equal(FRAME_WIDTH,16);assert.equal(FRAME_HEIGHT,32);
});
test('reject invalid pack directions, palette, missing art, duplicate IDs, bad pixel runs',()=>{
 for(const f of [{directions:['up','left','right','down']},{fixedColors:['bad']},{hair:[{id:'none',label:'None',art:{wrong:encoded()}}]},{bodies:[body,body]}])assert.throws(()=>parseNpcPack({...fixture,...f}));
 assert.throws(()=>decodeRle('AAE=',13));assert.throws(()=>decodeRle(encoded(99),13));assert.throws(()=>decodeRle('AQE=',13));assert.throws(()=>decodeRle('not-base64',13));
});
test('compositing transparent pixels and layer priority; recolour slots correctly',()=>{
 const p=parseNpcPack(fixture),a=defaultAppearance(p);let pixels=compose(p,a);
 assert.equal(pixels.length,PIXELS*4);assert.deepEqual([...pixels.slice(0,8)],[17,34,51,255,136,68,34,255]);
 assert.deepEqual([...pixels.slice(8,12)],[0,0,0,0]);
 pixels=compose(p,{...a,hair:'hair'});assert.deepEqual([...pixels.slice(4,8)],[170,187,204,255]);
 pixels=compose(p,{...a,hair:'hair',accessory:'pin'});assert.deepEqual([...pixels.slice(4,8)],[1,2,3,255]);
});
test('random appearance selects valid options and does not mutate original',()=>{
 const p=parseNpcPack(fixture);const a=randomAppearance(p,()=>0.9999);assert.equal(a.hair,'hair');assert.equal(a.accessory,'pin');assert.ok(APPEARANCE_KEYS.every(k=>options(p,k).some(x=>x.id===a[k])));
});
test('engine facing order and animation sequence are compatible',()=>{
 for(let row=0;row<4;row++)for(let col=0;col<3;col++)assert.deepEqual(frameRect(DIRECTIONS[row],col),{sx:col*16,sy:row*32,w:16,h:32});
 assert.deepEqual([0,140,280,420,560].map(t=>animationColumn(t,true)),[1,0,1,2,1]);assert.equal(animationColumn(200,true),0);assert.equal(animationColumn(200,false),1);assert.throws(()=>frameRect('down',3));
});
test('NPC JSON export round-trips without private artwork and includes matching PNG filename',()=>{
 const p=parseNpcPack(fixture),d=makeDesign(p,'npc-123');Object.assign(d,{name:'Test Person',dialogue:['A','B'],occupation:'Scientist',personality:'Curious',backstory:'From town',behaviour:'wandering'});
 const e=exportNpc(d);assert.equal(e.sprite.file,'test-person-npc-123.png');assert.equal(e.sprite.idleColumn,1);assert.deepEqual(e.sprite.directions,[...DIRECTIONS]);assert.deepEqual(parseNpcDesign(JSON.parse(JSON.stringify(e)),p),d);assert.ok(!JSON.stringify(e).includes('fixedColors'));assert.equal(fileStem(d),'test-person-npc-123');
 assert.throws(()=>parseNpcDesign({...e,packId:'different'},p));assert.throws(()=>parseNpcDesign({...e,appearance:{...e.appearance,body:'unknown'}},p));assert.throws(()=>parseNpcDesign({...e,dialogue:['x'.repeat(1001)]},p));assert.throws(()=>parseNpcDesign({...e,behaviour:'teleport'},p));
});
