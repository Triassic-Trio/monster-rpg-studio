import test from 'node:test';
import assert from 'node:assert/strict';
import { filterAssets, paletteCategories, paletteBiomes, inferPalette, thumbnailSize } from '../src/palette.ts';
const asset=(key,label,group,biome,kind='object')=>({key,label,group,biome,kind});
const items=[
 asset('coastal:coastal-fishing-cottage','Coastal fishing cottage','Architecture','Coastal'),
 asset('snowy:snowy-frost-cottage','Snowy frost cottage','Architecture','Snowy'),
 asset('coastal:coastal-palm','Coastal palm','Vegetation','Coastal'),
 asset('services:service-battle-arena','Service battle arena','Services','General'),
 asset('future:custom','Custom object','Landmarks','Volcanic')
];
test('category, biome and search combine, case and punctuation insensitive',()=>{
 const f=(category='',biome='',query='')=>filterAssets(items,{category,biome,query}).map(a=>a.key);
 assert.equal(f().length,5);
 assert.equal(f('Architecture').length,2);
 assert.equal(f('','Coastal').length,2);
 assert.deepEqual(f('Architecture','Coastal','FISHING-COTTAGE'),['coastal:coastal-fishing-cottage']);
 assert.deepEqual(f('','General','arena battle'),['services:service-battle-arena']);
 assert.deepEqual(f('Vegetation','Snowy'),[]);
 assert.deepEqual(f('Landmarks','Volcanic','custom'),['future:custom']);
});
test('new categories and biomes are discovered dynamically',()=>{
 assert.deepEqual(paletteCategories(items),['Vegetation','Architecture','Services','Landmarks']);
 assert.deepEqual(paletteBiomes(items),['General','Coastal','Snowy','Volcanic']);
});
test('legacy inference separates assets by role rather than sheet',()=>{
 const check=(key,category,biome,kind='object',group='Geography')=>assert.deepEqual(inferPalette({key,kind,group}),{category,biome});
 check('coastal:coastal-fishing-cottage','Architecture','Coastal');
 check('coastal:coastal-fish-market','Services','Coastal');
 check('coastal:coastal-wooden-pier','Infrastructure','Coastal');
 check('urban:urban-streetlight','Decorations','Urban');
 check('geography:cliff-inner-left','Geography','General');
 check('geography:woodland-encounter-grass','Encounters','Woodland');
 check('biometerrain:snowy-frozen-lake','Water','Snowy','ground');
 check('biometerrain:farm-harvest-field','Agriculture','Farming','ground');
 check('water:grass','Water','General','ground');
});
test('large and small thumbnails preserve proportions and never become zero-sized',()=>{
 assert.deepEqual(thumbnailSize(112,80),{w:89,h:64});
 assert.deepEqual(thumbnailSize(32,80),{w:25,h:64});
 assert.deepEqual(thumbnailSize(16,16),{w:48,h:48});
 for(const [width,height] of [[4096,16],[16,4096],[96,64]]){const {w,h}=thumbnailSize(width,height);assert.ok(w>0&&h>0&&w<=96&&h<=64);}
});
