import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameAR} from './game_ar.js';
import {createARSession} from './session.js';
import {requestCamera,stopStream} from './camera.js';

function fixture(options={}){
  const player={x:8,y:3.4,z:2,vy:-.1,yaw:.7,pitch:.2,cameraMode:1};
  const before=structuredClone(player),keys=new Set(['KeyW','Space']);
  const calls={start:0,stop:0,suspend:0,resume:0,released:0,destroy:0,unbind:0};
  const ui={available:false,opened:false,closing:false,retry:false,events:[],
    setAvailable(value){this.available=value;},show(){this.opened=true;},hide(){this.opened=false;},
    setStatus(event){this.events.push(event);},setRetryVisible(value){this.retry=value;},
    setClosing(value){this.closing=value;},destroy(){calls.destroy++;},
    bind(actions){this.actions=actions;return ()=>calls.unbind++;}};
  let paused=false,callbacks;
  const session={async start(){calls.start++;await options.start?.();},async stop(){calls.stop++;await options.stop?.();}};
  const game=createGameAR({overlay:ui,
    createSession(value){callbacks=value;return options.sessionFactory?.(value)||session;},
    onSuspend(){calls.suspend++;paused=true;keys.clear();return ()=>{calls.resume++;paused=false;keys.clear();};},
    releaseInput(){calls.released++;},onError(){},...options.controller
  });
  return {game,ui,calls,player,before,keys,get paused(){return paused;},get callbacks(){return callbacks;}};
}
test('tercera persona oculta el botón; primera lo muestra sin solicitar cámara',async()=>{
  const f=fixture();assert.equal(f.ui.available,false);assert.equal(await f.game.open(),false);
  await f.game.setCameraMode(1);assert.equal(f.ui.available,true);assert.equal(f.calls.start,0);
  await f.game.setCameraMode(3);assert.equal(f.ui.available,false);assert.equal(f.calls.suspend,0);
});
test('abrir suspende entradas y cerrar restaura sin escribir el estado del jugador',async()=>{
  const f=fixture();await f.game.setCameraMode(1);assert.equal(await f.game.open(),true);
  assert.equal(f.paused,true);assert.equal(f.keys.size,0);assert.equal(f.ui.opened,true);
  assert.equal(f.calls.released,1);assert.deepEqual(f.player,f.before);
  await f.game.close();assert.equal(f.paused,false);assert.equal(f.ui.opened,false);
  assert.equal(f.calls.resume,1);assert.deepEqual(f.player,f.before);
});
test('arranques simultáneos y repetición de tecla no duplican sesiones',async()=>{
  let finish;const f=fixture({start:()=>new Promise(resolve=>{finish=resolve;})});await f.game.setCameraMode(1);
  const first=f.game.open();assert.equal(await f.game.open(),false);assert.equal(f.calls.start,1);
  f.game.handleKeyDown({code:'KeyF',repeat:true,preventDefault(){}});assert.equal(f.calls.start,1);
  finish();await first;await f.game.close();
});
test('cambiar a tercera persona cierra AR y conserva el cambio solicitado',async()=>{
  const f=fixture();await f.game.setCameraMode(1);await f.game.open();f.player.cameraMode=3;
  await f.game.setCameraMode(3);assert.equal(f.game.state,'closed');assert.equal(f.ui.available,false);
  assert.equal(f.player.cameraMode,3);assert.equal(f.calls.stop,1);assert.equal(f.calls.resume,1);
});
test('no permite otro contexto mientras espera la liberación del anterior',async()=>{
  let release;const f=fixture({stop:()=>new Promise(resolve=>{release=resolve;})});
  await f.game.setCameraMode(1);await f.game.open();const closing=f.game.close();
  assert.equal(f.ui.closing,true);assert.equal(f.paused,true);assert.equal(await f.game.open(),false);
  assert.equal(f.game.close(),closing);release();await closing;assert.equal(f.paused,false);
  assert.equal(f.calls.resume,1);
});
test('F abre, Escape cierra y V queda reservado al recorrido',async()=>{
  const f=fixture();await f.game.setCameraMode(1);let prevented=0;
  assert.equal(f.game.handleKeyDown({code:'KeyV',preventDefault(){prevented++;}}),false);
  assert.equal(f.game.handleKeyDown({code:'KeyF',repeat:false,preventDefault(){prevented++;}}),true);
  await new Promise(setImmediate);assert.equal(f.game.state,'active');
  assert.equal(f.game.handleKeyDown({code:'Escape',preventDefault(){prevented++;}}),true);
  await new Promise(setImmediate);assert.equal(f.game.state,'closed');assert.equal(prevented,2);
  assert.equal(f.game.handleKeyDown({code:'KeyF',target:{closest:()=>true}}),false);
});
test('un fallo de inicialización permite reintentar sin perder el estado',async()=>{
  let attempts=0;const f=fixture({start:async()=>{if(++attempts===1)throw Error('fallo de cámara');}});
  await f.game.setCameraMode(1);assert.equal(await f.game.open(),false);
  assert.equal(f.game.state,'error');assert.equal(f.ui.retry,true);assert.equal(f.paused,true);
  assert.equal(await f.game.retry(),true);assert.equal(f.calls.suspend,1);
  await f.game.close();assert.equal(f.calls.resume,1);assert.deepEqual(f.player,f.before);
});
test('los errores comunicados por la sesión se muestran y permiten cerrar',async()=>{
  const f=fixture();await f.game.setCameraMode(1);await f.game.open();
  const error=new DOMException('denied','NotAllowedError');f.callbacks.onPhase({phase:'error',error});
  assert.equal(f.game.state,'error');assert.equal(f.ui.retry,true);await f.game.close();assert.equal(f.paused,false);
});
test('si el panel no puede abrirse se restauran inmediatamente los controles',async()=>{
  const f=fixture();f.ui.show=()=>{throw Error('dialog no disponible');};
  await f.game.setCameraMode(1);assert.equal(await f.game.open(),false);
  assert.equal(f.game.state,'closed');assert.equal(f.paused,false);assert.equal(f.calls.start,0);
});
test('cancelación con sesión real durante permisos cierra una concesión tardía',async()=>{
  let grant,stops=0;
  const f=fixture({sessionFactory:callbacks=>createARSession({
    ...callbacks,loadRuntime:async()=>({}),resolveTargets:async()=>new Blob(['unit test']),
    createContainer:()=>({remove(){}}),setupScene:async()=>({update(){}}),
    createTracker(runtime,options,signal){let stream;return {
      start:async()=>{stream=await requestCamera({getUserMedia:()=>new Promise(resolve=>{grant=resolve;})},signal);},
      dispose(){stopStream(stream);},renderer:{setAnimationLoop(){},render(){}},scene:{},camera:{}
    };},urls:{createObjectURL:()=>'',revokeObjectURL(){}},log(){}
  })});
  await f.game.setCameraMode(1);const opening=f.game.open();await new Promise(setImmediate);
  assert.equal(typeof grant,'function');await f.game.close();await opening;
  grant({getTracks:()=>[{stop(){stops++;}}]});await new Promise(setImmediate);
  assert.equal(stops,1);assert.equal(f.paused,false);assert.deepEqual(f.player,f.before);
});
test('activaciones repetidas y dispose liberan exactamente una vez cada pausa',async()=>{
  const f=fixture();await f.game.setCameraMode(1);
  for(let i=0;i<3;i++){await f.game.open();await f.game.close();}
  await f.game.open();const a=f.game.dispose(),b=f.game.dispose();assert.equal(a,b);await a;
  assert.equal(f.calls.suspend,4);assert.equal(f.calls.resume,4);assert.equal(f.calls.destroy,1);
  assert.equal(f.calls.unbind,1);assert.equal(f.ui.available,false);assert.equal(await f.game.open(),false);
});
