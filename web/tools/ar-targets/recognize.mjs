import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import jpeg from 'jpeg-js';
import * as tf from '@tensorflow/tfjs';
import {Detector} from 'mind-ar/src/image-target/detector/detector.js';
import {Matcher} from 'mind-ar/src/image-target/matching/matcher.js';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';
import {directory,targets,sha256,CompilerBase} from './common.mjs';

await tf.setBackend('cpu');await tf.ready();
const buffer=await readFile(new URL('targets.mind',directory));
const entries=new CompilerBase().importData(buffer);
const output=new URL('../../../docs/ar-analysis/',import.meta.url);
const report={mindarVersion:'1.2.5',kind:'synthetic-perspective-without-camera',compiledSha256:sha256(buffer),cases:[]};
for(const target of targets){
  const bytes=await readFile(new URL(target.file.replace('.jpg','-warp.jpg'),output));
  const image=jpeg.decode(bytes,{useTArray:true,formatAsRGBA:true});
  const gray=new Float32Array(image.width*image.height);
  for(let i=0;i<gray.length;i++)gray[i]=Math.floor((image.data[4*i]+image.data[4*i+1]+image.data[4*i+2])/3);
  const detector=new Detector(image.width,image.height);
  const {featurePoints}=tf.tidy(()=>detector.detect(tf.tensor(gray,[image.height,image.width],'float32')));
  const matcher=new Matcher(image.width,image.height);
  const results=entries.map((entry,index)=>{
    const result=matcher.matchDetection(entry.matchingData,featurePoints);
    return {index,matches:result.screenCoords?.length||0,keyframe:result.keyframeIndex};
  });
  const best=[...results].sort((a,b)=>b.matches-a.matches)[0];
  assert.ok(best.matches>0,'Sin reconocimiento MindAR de '+target.file);
  assert.equal(best.index,target.index,'MindAR reconoció la fotografía incorrecta');
  report.cases.push({query:target.file.replace('.jpg','-warp.jpg'),sha256:sha256(bytes),expected:target.index,
    recognized:best.index,queryFeatures:featurePoints.length,results});
  console.log(target.file+': target '+best.index+', '+best.matches+' correspondencias MindAR');
}
const empty=new Matcher(640,700);
assert.ok(entries.every(entry=>empty.matchDetection(entry.matchingData,[]).keyframeIndex===-1));
report.emptyFrameRejected=true;
await writeFile(new URL('mindar-recognition.json',output),JSON.stringify(report,null,2)+'\n');
console.log('Prueba con perspectiva sintética aprobada; no demuestra seguimiento de cámara física.');
