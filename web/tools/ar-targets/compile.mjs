import {writeFile,readFile} from 'node:fs/promises';
import * as tf from '@tensorflow/tfjs';
import {buildTrackingImageList} from 'mind-ar/src/image-target/image-list.js';
import {extractTrackingFeatures} from 'mind-ar/src/image-target/tracker/extract-utils.js';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';
import {directory,sha256,originals,CompilerBase,inspect} from './common.mjs';

// CompilerBase solo requiere copiar RGBA sin redimensionar en este paso.
// Los píxeles son los JPEG originales decodificados; MindAR hace su pirámide.
class RGBACompiler extends CompilerBase {
  createProcessCanvas(image){
    return {getContext:()=>({
      drawImage(source,x,y,width,height){
        if(source!==image||x!==0||y!==0||width!==image.width||height!==image.height)throw Error('Conversión RGBA inesperada.');
      },
      getImageData:()=>({data:image.data})
    })};
  }
  async compileTrack({progressCallback,targetImages,basePercent}){
    return targetImages.map((image,index)=>{
      const levels=buildTrackingImageList(image);
      return extractTrackingFeatures(levels,level=>progressCallback(basePercent+
        (100-basePercent)*(index+(level+1)/levels.length)/targetImages.length));
    });
  }
}
await tf.setBackend('cpu');await tf.ready();
const images=await originals(),compiler=new RGBACompiler();let reported=-10;
console.log('MindAR 1.2.5 / TensorFlow.js '+tf.version.tfjs+' / CPU / JPEG originales');
console.log(images.map(image=>`${image.index}: ${image.file} (${image.image.width}x${image.image.height})`).join('\n'));
await compiler.compileImageTargets(images.map(item=>item.image),progress=>{
  if(progress>=reported+10){reported=progress;console.log('Compilación '+Math.floor(progress)+'%');}
});
const buffer=compiler.exportData(),entries=inspect(buffer,images);
const manifest={schemaVersion:1,mindarVersion:'1.2.5',formatVersion:2,backend:'tensorflow-js-cpu',
  tensorflowVersion:tf.version.tfjs,jpegDecoder:'jpeg-js@0.4.4',compiledFile:'targets.mind',
  bytes:buffer.byteLength,sha256:sha256(buffer),targets:entries};
if(process.argv.includes('--check')){
  if(sha256(await readFile(new URL('targets.mind',directory)))!==manifest.sha256)throw Error('La segunda compilación no produjo los mismos bytes.');
  console.log('Recompilación idéntica byte a byte: '+manifest.sha256);
}else{
  // Solo escribe después de reimportar y verificar los datos producidos.
  await writeFile(new URL('targets.mind',directory),buffer);
  await writeFile(new URL('targets.manifest.json',directory),JSON.stringify(manifest,null,2)+'\n');
  if(sha256(await readFile(new URL('targets.mind',directory)))!==manifest.sha256)throw Error('El archivo escrito no coincide.');
  console.log(JSON.stringify(manifest,null,2));
}
