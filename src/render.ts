import { TILE, type Catalogue, type Frame, type Layout, groundFrame, frameRect, sortedObjects } from './model.ts';

// One renderer for the editing canvas and the clean, native-resolution PNG.
export function drawFrame(context:CanvasRenderingContext2D,images:ReadonlyMap<string,CanvasImageSource>,f:Frame,x:number,y:number,w=f.width,h=f.height){
  const r=frameRect(f),im=images.get(f.sheet.name);if(!im)return;
  context.drawImage(im,r.sx,r.sy,r.sw,r.sh,x,y,w,h);
}
export function renderMap(context:CanvasRenderingContext2D,images:ReadonlyMap<string,CanvasImageSource>,l:Layout,c:Catalogue){
  context.imageSmoothingEnabled=false;context.clearRect(0,0,l.width*TILE,l.height*TILE);
  for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++)drawFrame(context,images,groundFrame(l,c,x,y),x*TILE,y*TILE);
  for(const {o,a} of sortedObjects(l,c))drawFrame(context,images,a.frame,o.x*TILE,(o.y+1)*TILE-a.frame.height);
}
