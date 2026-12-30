import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogue, parsePack, parseLayout, newLayout, frameRect, normalizeMask, neighborMask, groundFrame, place, eraseAt, sortedObjects, lineCells, History, objectFits } from '../src/model.ts';

// A tiny synthetic manifest is deliberately used in the PUBLIC test suite.
// It includes the same metadata contract but no private images or art.
const png='data:image/png;base64,iVBORw0KGgo=';
const tile=(id,props)=>({id,properties:Object.entries(props).map(([name,value])=>({name,value}))});
const masks=[...new Set(Array.from({length:256},(_,i)=>normalizeMask(i)))].sort((a,b)=>a-b);
const sheet=(name,w,h,cols,rows,tiles)=>({name,tilewidth:w,tileheight:h,columns:cols,tilecount:cols*rows,imagewidth:cols*w,imageheight:rows*h,tiles,imageData:png});
const pack={format:'triassic-asset-pack-v1',id:'synthetic-test',name:'Test metadata',sheets:[
 sheet('Terrain',16,16,8,7,[tile(0,{kind:'grass'}),...masks.map((m,i)=>tile(i+6,{kind:'path','path-mask':m}))]),
 sheet('Water',16,16,16,24,['grass','rock'].flatMap((style,j)=>masks.map((m,i)=>tile((j*47+i)*4,{kind:'water',shoreline:style,neighborMask:m})))),
 sheet('Vegetation',32,48,4,3,[tile(0,{asset:'tree',artWidth:32,artHeight:48,groundCover:false})]),
 sheet('Architecture',96,64,4,4,[tile(0,{asset:'cottage',artWidth:64,artHeight:48})]),
 sheet('Environment',16,16,8,2,[tile(4,{kind:'white-flowers',groundCover:true}),tile(13,{kind:'tall-grass',groundCover:true})])
]};
const c=catalogue(parsePack(pack));
const blank=()=>newLayout(c.pack.id,'Demo',12,12);
test('all 47 neighbour masks; diagonal only with matching adjacent sides',()=>{
 assert.equal(masks.length,47);assert.equal(normalizeMask(16),0);assert.equal(normalizeMask(19),19);
 assert.equal(neighborMask(0,0,(x,y)=>x===1&&y===0),2);
});
test('connected paths re-resolve when neighbours are painted or erased',()=>{
 const l=blank(),a=c.assets.get('terrain:path');
 place(l,a,4,4);assert.equal(groundFrame(l,c,4,4).id,c.paths.get(0).id);
 place(l,a,5,4);assert.equal(groundFrame(l,c,4,4).id,c.paths.get(2).id);
 assert.equal(groundFrame(l,c,5,4).id,c.paths.get(8).id);
 eraseAt(l,c,5,4);assert.equal(groundFrame(l,c,4,4).id,c.paths.get(0).id);
});
test('grassy and rocky water connect across their common boundary',()=>{
 const l=blank();
 place(l,c.assets.get('water:grass'),3,4);place(l,c.assets.get('water:rock'),4,4);
 assert.equal(groundFrame(l,c,3,4).id,c.water.get('grass:2').id);
 assert.equal(groundFrame(l,c,4,4).id,c.water.get('rock:8').id);
});
test('native crop respects the atlas bottom-left padded frame',()=>{
 const a=c.assets.get('architecture:cottage');
 assert.deepEqual(frameRect(a.frame),{sx:0,sy:16,sw:64,sh:48});
});
test('objects fit the map, use bottom-left cell anchors and have deterministic draw order',()=>{
 const l=blank(),a=c.assets.get('architecture:cottage'),f=c.assets.get('environment:white-flowers');
 assert.equal(objectFits(l,a,0,0),false);assert.equal(place(l,a,10,6),false);
 assert.equal(place(l,a,2,6),true);assert.equal(place(l,a,2,6),false);
 place(l,f,3,5);assert.equal(sortedObjects(l,c)[0].o.asset,f.key);
 eraseAt(l,c,3,5);assert.equal(l.objects.length,1);assert.equal(l.objects[0].asset,f.key);
});
test('layout round trip preserves exact coordinates and excludes images',()=>{
 const l=blank();place(l,c.assets.get('architecture:cottage'),2,4);
 const exported=JSON.stringify(l);assert.deepEqual(parseLayout(JSON.parse(exported),c),l);
 assert.ok(!exported.includes('data:image'));
 assert.throws(()=>parseLayout({...l,packId:'not-this-pack'},c));
 assert.throws(()=>parseLayout({...l,ground:['unknown']},c));
 assert.throws(()=>newLayout(c.pack.id,'bad',2,2));
});
test('invalid or incomplete packs rejected before drawing',()=>{
 assert.throws(()=>parsePack({...pack,sheets:pack.sheets.slice(0,4)}));
 assert.throws(()=>parsePack({...pack,sheets:pack.sheets.map(s=>({...s,imageData:'https://example.invalid/a.png'}))}));
 assert.throws(()=>catalogue({...pack,sheets:pack.sheets.map(s=>s.name==='Water'?{...s,tiles:s.tiles.slice(1)}:s)}));
});
test('drag interpolation covers contiguous cells and undo/redo restores each stroke',()=>{
 const l=blank(),h=new History(),before=structuredClone(l);
 for(const {x,y} of lineCells(2,2,8,2))place(l,c.assets.get('terrain:path'),x,y);
 assert.equal(l.ground.filter(k=>k==='terrain:path').length,7);
 h.commit(before);const previous=h.undo(l);assert.deepEqual(previous,before);
 assert.deepEqual(h.redo(previous),l);
});

test('cumulative packs extend the palette without changing base asset IDs or old pack acceptance',()=>{
 const extended={...pack,id:'extended',sheets:[...pack.sheets,
 sheet('Geography',32,32,2,2,[tile(0,{asset:'cliff-straight',artWidth:16,artHeight:16,groundCover:true})]),
 sheet('RouteTerrain',16,16,2,2,[tile(0,{asset:'gravel',studioKind:'ground'})])]};
 const next=catalogue(parsePack(extended));
 for(const key of c.assets.keys())assert.ok(next.assets.has(key));
 assert.equal(next.assets.get('geography:cliff-straight').group,'Geography');
 assert.equal(next.assets.get('routeterrain:gravel').kind,'ground');
 const l=newLayout(next.pack.id,'Route',12,12);
 place(l,next.assets.get('routeterrain:gravel'),3,4);
 place(l,next.assets.get('geography:cliff-straight'),3,5);
 assert.deepEqual(parseLayout(JSON.parse(JSON.stringify(l)),next),l);
});

test('optional metadata overrides category and biome without altering layout or geometry',()=>{
 const enhanced={...pack,palette:{'architecture:cottage':{category:'Landmarks',biome:'Volcanic'},'terrain:path':{category:'Trails',biome:'General'}}};
 const next=catalogue(parsePack(enhanced));
 assert.equal(next.assets.get('architecture:cottage').group,'Landmarks');
 assert.equal(next.assets.get('architecture:cottage').biome,'Volcanic');
 assert.equal(next.assets.get('terrain:path').group,'Trails');
 assert.equal(next.assets.get('terrain:path').connected,'path');
 assert.equal(next.assets.size,c.assets.size);
 const l=blank();place(l,c.assets.get('architecture:cottage'),2,4);
 assert.deepEqual(parseLayout(JSON.parse(JSON.stringify(l)),next),l);
});
test('invalid optional metadata and unknown references are rejected',()=>{
 assert.throws(()=>parsePack({...pack,palette:{'architecture:cottage':{category:'',biome:'General'}}}));
 assert.throws(()=>parsePack({...pack,palette:{'architecture:cottage':{category:123,biome:'General'}}}));
 assert.throws(()=>catalogue(parsePack({...pack,palette:{'unknown:asset':{category:'Custom',biome:'General'}}})));
});
