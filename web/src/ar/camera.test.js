import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestCamera,startVideo,cameraError} from './camera.js';

test('permiso concedido después de cancelar cierra todos los tracks',async()=>{
  let grant,stops=0;
  const abort=new AbortController();
  const pending=requestCamera({getUserMedia:()=>new Promise(resolve=>{grant=resolve;})},abort.signal);
  await Promise.resolve();abort.abort();
  await assert.rejects(pending,{name:'AbortError'});
  grant({getTracks:()=>[{stop(){stops++;}},{stop(){stops++;}}]});
  await new Promise(setImmediate);assert.equal(stops,2);
});
test('cancelar antes de iniciar no solicita permisos',async()=>{
  let calls=0;const abort=new AbortController();
  const pending=requestCamera({getUserMedia:async()=>{calls++;}},abort.signal);
  abort.abort();await assert.rejects(pending,{name:'AbortError'});assert.equal(calls,0);
});
test('el error original de permisos se conserva y se explica',async()=>{
  const error=new DOMException('blocked','NotAllowedError');
  await assert.rejects(requestCamera({getUserMedia:async()=>{throw error;}},new AbortController().signal),value=>value===error);
  assert.match(cameraError(error),/Permiso de cámara denegado/);
  assert.match(cameraError(),/No se pudo iniciar/);
});
test('cancelar durante loadedmetadata libera el vídeo',async()=>{
  const video=new EventTarget();let stops=0,attached;
  Object.defineProperty(video,'srcObject',{get:()=>attached,set(value){attached=value;}});
  const abort=new AbortController();
  const pending=startVideo(video,abort.signal,{getUserMedia:async()=>({getTracks:()=>[{stop(){stops++;}}]})});
  for(let i=0;i<5;i++)await Promise.resolve();
  assert.ok(attached);abort.abort();await assert.rejects(pending,{name:'AbortError'});
  assert.equal(stops,1);assert.equal(attached,null);
});
