import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestScreen,fitFrame,createScreenSource} from './screen_source.js';

test('getDisplayMedia se invoca durante la acción, sin micrófono ni await previo',async()=>{
  const abort=new AbortController();let called=false,options;
  const stream={getTracks:()=>[]};const pending=requestScreen({getDisplayMedia(value){called=true;options=value;return Promise.resolve(stream);}},abort.signal);
  assert.equal(called,true);assert.deepEqual(options,{audio:false,video:{frameRate:15}});assert.equal(await pending,stream);
});
test('cancelar durante selección cierra una concesión de pantalla tardía',async()=>{
  const abort=new AbortController();let grant,stops=0;
  const pending=requestScreen({getDisplayMedia:()=>new Promise(resolve=>{grant=resolve;})},abort.signal);
  abort.abort();await assert.rejects(pending,{name:'AbortError'});
  grant({getTracks:()=>[{stop(){stops++;}}]});await new Promise(setImmediate);assert.equal(stops,1);
});
test('cancelación del diálogo conserva la causa y permite otro intento',async()=>{
  const original=new DOMException('cancel','NotAllowedError'),signal=new AbortController().signal;
  await assert.rejects(requestScreen({getDisplayMedia:async()=>{throw original;}},signal),error=>error.name==='ARScreenPermissionError'&&error.cause===original);
  await requestScreen({getDisplayMedia:async()=>({getTracks:()=>[]})},signal);
});
test('navegador sin captura de pantalla rechaza solo esa fuente',()=>{
  assert.throws(()=>requestScreen({},new AbortController().signal),/no admite compartir pantalla/);
});
test('cambios de aspecto se encajan sin cambiar las dimensiones de salida',()=>{
  assert.deepEqual(fitFrame(1920,1080,1280,720),[0,0,1280,720]);
  assert.deepEqual(fitFrame(1000,1000,1280,720),[280,0,720,720]);
  assert.deepEqual(fitFrame(2000,1000,1000,1000),[0,250,1000,500]);
});
test('rechazo temprano del selector se recoge aunque no llegue a montar el tracker',async()=>{
  const original=new DOMException('cancel','NotAllowedError'),abort=new AbortController();
  const source=createScreenSource({}, {document:{},signal:abort.signal,mediaDevices:{getDisplayMedia:async()=>{throw original;}}});
  await new Promise(setImmediate);await assert.rejects(source.attach({}),{name:'ARScreenPermissionError'});source.dispose();
});
test('fin externo libera captura, vídeo derivado y temporizador; un resize conserva salida',async()=>{
  let originalStops=0,derivedStops=0,pauses=0,events=0;const jobs=new Map(),draws=[];
  const originalTrack=new EventTarget();originalTrack.stop=()=>{originalStops++;};
  const derivedTrack={stop(){derivedStops++;}};
  const original={getTracks:()=>[originalTrack],getVideoTracks:()=>[originalTrack]},derived={getTracks:()=>[derivedTrack]};
  const capture=Object.assign(new EventTarget(),{readyState:1,videoWidth:640,videoHeight:480,play:async()=>{},pause(){pauses++;}});
  const output=Object.assign(new EventTarget(),{readyState:1,play:async()=>{}});
  const canvas={getContext:()=>({fillRect(){},drawImage(...args){draws.push(args);}}),captureStream:()=>derived};
  const source=createScreenSource({}, {signal:new AbortController().signal,mediaDevices:{getDisplayMedia:async()=>original},
    document:{createElement:tag=>tag==='video'?capture:canvas},timers:{setTimeout(fn){jobs.set(1,fn);return 1;},clearTimeout(id){jobs.delete(id);}},
    onEnded(){events++;source.dispose();}});
  await source.attach(output);assert.equal(canvas.width,640);assert.equal(canvas.height,480);assert.equal(jobs.size,1);
  capture.videoWidth=1280;capture.videoHeight=720;const next=jobs.get(1);jobs.delete(1);next();
  assert.deepEqual(draws.at(-1).slice(1),[0,60,640,360]);assert.equal(canvas.width,640);assert.equal(canvas.height,480);
  originalTrack.dispatchEvent(new Event('ended'));source.dispose();
  assert.deepEqual([events,originalStops,derivedStops,pauses,jobs.size],[1,1,1,1,0]);
});
