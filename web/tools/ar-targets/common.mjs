import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import jpeg from 'jpeg-js';
import {CompilerBase} from 'mind-ar/src/image-target/compiler-base.js';
import {targets} from '../../src/ar/targets.js';

export {targets,CompilerBase};
export const directory=new URL('../../public/targets/',import.meta.url);
export const sha256=data=>createHash('sha256').update(data).digest('hex');
export async function originals(){
  return Promise.all(targets.map(async target=>{
    const bytes=await readFile(new URL(target.file,directory));
    return {...target,sha256:sha256(bytes),image:jpeg.decode(bytes,{useTArray:true,formatAsRGBA:true})};
  }));
}
export function inspect(buffer,images){
  const entries=new CompilerBase().importData(buffer);
  if(entries.length!==targets.length)throw Error('El compilador no produjo exactamente dos targets.');
  return entries.map((entry,index)=>{
    const original=images[index];
    if(entry.targetImage.width!==original.image.width||entry.targetImage.height!==original.image.height)throw Error('Dimensiones incorrectas: '+original.file);
    const matchingPoints=entry.matchingData.reduce((total,level)=>total+level.maximaPoints.length+level.minimaPoints.length,0);
    const trackingPoints=entry.trackingData.map(level=>level.points.length);
    if(!matchingPoints||trackingPoints.some(count=>!count))throw Error('Target sin características suficientes: '+original.file);
    return {index,file:original.file,sha256:original.sha256,width:original.image.width,height:original.image.height,matchingPoints,trackingPoints};
  });
}
