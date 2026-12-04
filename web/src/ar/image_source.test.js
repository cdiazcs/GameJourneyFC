import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validatePhoto,createImageSource} from './image_source.js';

test('fotografías validan bytes JPEG, PNG y WebP sin consultar el nombre',async()=>{
  for(const [type,bytes] of [['image/jpeg',[255,216,255,0]],['image/png',[137,80,78,71,13,10,26,10]],['image/webp',[82,73,70,70,0,0,0,0,87,69,66,80]]]){
    const photo=new Blob([new Uint8Array(bytes)],{type});Object.defineProperty(photo,'name',{get(){throw Error('No debe leer el nombre');}});
    await validatePhoto(photo);
  }
});
test('rechaza archivo vacío, tamaño excesivo, formato y contenido incorrectos',async()=>{
  await assert.rejects(validatePhoto(null),/Selecciona/);
  await assert.rejects(validatePhoto(new Blob()),/Selecciona/);
  await assert.rejects(validatePhoto({size:13*1024*1024}),/12 MB/);
  await assert.rejects(validatePhoto(new Blob(['text'],{type:'text/plain'})),/Formato/);
  await assert.rejects(validatePhoto(new Blob(['text'],{type:'image/jpeg'})),/contenido/);
});
test('cancelar la decodificación revoca Blob URL y no crea stream',async()=>{
  const abort=new AbortController(),revoked=[],image={};let captures=0;
  const source=createImageSource({file:new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'})},
    {signal:abort.signal,urls:{createObjectURL:()=> 'blob:photo',revokeObjectURL:url=>revoked.push(url)},document:{createElement:tag=>tag==='img'?image:{captureStream(){captures++;}}}});
  const pending=source.attach({});for(let i=0;i<10&&!image.onload;i++)await new Promise(setImmediate);
  assert.equal(typeof image.onload,'function');abort.abort();await assert.rejects(pending,{name:'AbortError'});source.dispose();
  assert.deepEqual(revoked,['blob:photo']);assert.equal(captures,0);assert.equal(image.src,'');
});
test('decodificación corrupta limpia recursos y conserva error comprensible',async()=>{
  const image={},revoked=[],source=createImageSource({file:new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'})},
    {signal:new AbortController().signal,urls:{createObjectURL:()=> 'blob:photo',revokeObjectURL:url=>revoked.push(url)},document:{createElement:()=>image}});
  const pending=source.attach({});for(let i=0;i<10&&!image.onerror;i++)await new Promise(setImmediate);
  image.onerror();await assert.rejects(pending,/dañado/);assert.deepEqual(revoked,['blob:photo']);
});
