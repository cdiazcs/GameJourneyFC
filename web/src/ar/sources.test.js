import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraConstraints,createCameraCatalog,createCameraSource} from './camera_source.js';
import {createGameAR} from './game_ar.js';
import {createARSession} from './session.js';

test('cámara original conserva facingMode posterior y nunca solicita audio',()=>{
  assert.deepEqual(cameraConstraints(),{facingMode:'environment'});
  assert.deepEqual(cameraConstraints({facingMode:'user'}),{facingMode:'user'});
});
test('USB y OBS usan deviceId exacto sin facingMode que lo contradiga',()=>{
  for(const deviceId of ['usb-123','obs-virtual'])assert.deepEqual(cameraConstraints({deviceId,facingMode:'user'}),{deviceId:{exact:deviceId}});
});
test('catálogo enumera solamente videoinput sin pedir permisos y conserva nombres vacíos',async()=>{
  let calls=0;const received=[],mediaDevices=new EventTarget();
  mediaDevices.getUserMedia=()=>{calls++;};mediaDevices.enumerateDevices=async()=>[
    {kind:'audioinput',deviceId:'mic',label:'Micrófono'},
    {kind:'videoinput',deviceId:'camera',label:''},{kind:'videoinput',deviceId:'obs',label:'OBS Virtual Camera'}];
  const catalog=createCameraCatalog({mediaDevices,onDevices:devices=>received.push(devices)});
  assert.equal(received.length,0);await catalog.refresh();assert.equal(calls,0);
  assert.equal(received[0].length,2);assert.match(received[0][0].label,/Cámara 1/);
  assert.equal(received[0][1].label,'OBS Virtual Camera');catalog.dispose();
});
test('devicechange actualiza el catálogo y dispose retira el listener',async()=>{
  let reads=0;const mediaDevices=new EventTarget();mediaDevices.enumerateDevices=async()=>{reads++;return [];};
  const catalog=createCameraCatalog({mediaDevices,onDevices(){}});
  mediaDevices.dispatchEvent(new Event('devicechange'));await Promise.resolve();assert.equal(reads,1);
  catalog.dispose();mediaDevices.dispatchEvent(new Event('devicechange'));assert.equal(reads,1);
});
test('enumeración tardía no actualiza una interfaz destruida',async()=>{
  let release,updates=0;const catalog=createCameraCatalog({mediaDevices:{enumerateDevices:()=>new Promise(resolve=>{release=resolve;})},onDevices(){updates++;}});
  const pending=catalog.refresh();catalog.dispose();release([]);await pending;assert.equal(updates,0);
});
test('fuente seleccionada abre dispositivo real por contrato y libera tracks al terminar',async()=>{
  const abort=new AbortController(),track=new EventTarget();let stops=0,constraints,ended=0;
  track.stop=()=>{stops++;};const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
  const video=Object.assign(new EventTarget(),{readyState:1,videoWidth:640,videoHeight:480,play:async()=>{}});
  const source=createCameraSource({deviceId:'obs'},{signal:abort.signal,mediaDevices:{getUserMedia:async value=>{constraints=value;return stream;}},onEnded(){ended++;}});
  await source.attach(video);assert.deepEqual(constraints,{audio:false,video:{deviceId:{exact:'obs'}}});
  track.dispatchEvent(new Event('ended'));assert.equal(ended,1);
  source.dispose();source.dispose();track.dispatchEvent(new Event('ended'));assert.equal(ended,1);assert.equal(stops,1);
});
test('cambiar fuente espera la limpieza antes de permitir una nueva activación',async()=>{
  let cleanup,starts=0,resumed=0;
  const ui={setAvailable(){},bind(){},setStatus(){},setRetryVisible(){},setSourceBusy(){},setClosing(){},show(){},hide(){},destroy(){}};
  const controller=createGameAR({overlay:ui,onSuspend:()=>()=>{resumed++;},createSession:()=>({start:async()=>{starts++;},stop:()=>new Promise(resolve=>{cleanup=resolve;})})});
  await controller.setCameraMode(1);await controller.open();
  const pending=controller.prepareSource();assert.equal(controller.state,'restarting');assert.equal(controller.activateSource(),false);
  cleanup();await pending;assert.equal(controller.state,'ready');assert.equal(resumed,0);
  await controller.activateSource();assert.equal(starts,2);
  const closed=controller.close();cleanup();await closed;assert.equal(resumed,1);
});
test('si falla WebGL después de preparar la entrada, la fuente se libera antes del reintento',async()=>{
  let disposed=0,prepared=0;const original=new Error('WebGL failed'),logs=[];
  const session=createARSession({prepareInput(){prepared++;return {dispose(){disposed++;}};},loadRuntime:async()=>{throw original;},
    onState(){},onStatus(){},onPhase(){},log:error=>logs.push(error)});
  await session.start();await session.stop();assert.equal(disposed,1);assert.equal(logs[0],original);
  await session.start();await session.stop();assert.equal(prepared,2);assert.equal(disposed,2);
});
