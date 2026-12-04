import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createARSession} from './session.js';

function fixture(overrides={}){
  const states=[],messages=[],revoked=[],trackers=[],frames=[];let loads=0,time=1,found;
  const session=createARSession({
    loadRuntime:async()=>{loads++;return {};},
    resolveTargets:async file=>file||new Blob(['targets']),
    createContainer:()=>({remove(){}}),
    createTracker(){
      const tracker={scene:{},camera:{},disposed:0,start:async()=>{},dispose(){this.disposed++;this.renderer.setAnimationLoop(null);},
        renderer:{setAnimationLoop(callback){tracker.loop=callback;},render(){}}};
      trackers.push(tracker);return tracker;
    },
    setupScene:async(tracker,onChange)=>{found=onChange;return {update:(...args)=>frames.push(args)};},
    onStatus:value=>messages.push(value),onState:value=>states.push(value),onCompiled:()=>{},
    urls:{createObjectURL:()=>`blob:${trackers.length}`,revokeObjectURL:value=>revoked.push(value)},
    now:()=>time,log:()=>{},...overrides
  });
  return {session,states,messages,revoked,trackers,frames,get loads(){return loads;},
    found:(...args)=>found(...args),time:value=>{time=value;}};
}
test('solo inicia al solicitarlo e impide sesiones duplicadas',async()=>{
  const f=fixture();assert.equal(f.loads,0);
  await Promise.all([f.session.start(),f.session.start()]);
  assert.equal(f.loads,1);assert.equal(f.trackers.length,1);assert.equal(f.states.at(-1),'running');
  f.session.stop();f.session.stop();assert.equal(f.trackers[0].disposed,1);assert.deepEqual(f.revoked,['blob:0']);
  await f.session.start();assert.equal(f.trackers.length,2);f.session.stop();
});
test('detener mientras carga el CDN impide una activación tardía',async()=>{
  let release;const f=fixture({loadRuntime:()=>new Promise(resolve=>{release=resolve;})});
  const pending=f.session.start();f.session.stop();release({});await pending;
  assert.equal(f.trackers.length,0);assert.equal(f.messages.at(-1),'Cámara detenida');
});
test('una sesión cancelada no altera la siguiente tras setup asíncrono',async()=>{
  let finish;let calls=0;
  const f=fixture({setupScene:async()=>{if(++calls===1)await new Promise(resolve=>{finish=resolve;});return {update(){}};}});
  const first=f.session.start();for(let i=0;i<5;i++)await Promise.resolve();
  f.session.stop();await f.session.start();finish();await first;
  assert.equal(f.trackers[0].disposed,1);assert.equal(f.trackers[1].disposed,0);
  assert.equal(f.states.at(-1),'running');f.session.stop();
});
test('fallo durante el arranque libera recursos y permite reintentar',async()=>{
  const f=fixture({setupScene:async()=>{throw new DOMException('denied','NotAllowedError');}});
  await f.session.start();assert.equal(f.trackers[0].disposed,1);assert.equal(f.revoked.length,1);
  assert.match(f.messages.at(-1),/Permiso de cámara denegado/);assert.equal(f.states.at(-1),'idle');
  await f.session.start();assert.equal(f.trackers.length,2);
});
test('el constructor fallido retira contenedor y Blob URL',async()=>{
  let removed=0;const f=fixture({createContainer:()=>({remove(){removed++;}}),createTracker(){throw Error('WebGL no disponible');}});
  await f.session.start();assert.equal(removed,1);assert.equal(f.revoked.length,1);assert.equal(f.states.at(-1),'idle');
});
test('delta real acotado, reconocimiento, pérdida y callbacks tardíos',async()=>{
  const f=fixture();await f.session.start();
  f.time(1.02);f.trackers[0].loop();assert.ok(Math.abs(f.frames[0][1]-.02)<1e-8);
  f.time(7);f.trackers[0].loop();assert.equal(f.frames[1][1],.1);
  f.found('Fachada',true);assert.equal(f.messages.at(-1),'Detectado: Fachada');
  f.found('Fachada',false);assert.equal(f.messages.at(-1),'Buscando fotografía…');
  f.found('Salón R',true);assert.equal(f.messages.at(-1),'Detectado: Salón R');
  f.session.stop();f.found('Fachada',true);assert.equal(f.messages.at(-1),'Cámara detenida');
});
test('un error dentro del animation loop detiene la sesión',async()=>{
  const f=fixture({setupScene:async()=>({update(){throw Error('render failure');}})});
  await f.session.start();f.trackers[0].loop();
  assert.equal(f.trackers[0].disposed,1);assert.equal(f.states.at(-1),'idle');assert.match(f.messages.at(-1),/render failure/);
});
