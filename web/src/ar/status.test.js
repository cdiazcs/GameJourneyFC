import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeARState} from './status.js';
import {createARSession} from './session.js';

test('estados claros para carga, permisos, reconocimiento, pérdida, parada y error',()=>{
  for(const phase of ['inactive','loading-runtime','loading-targets','loading-scene','requesting-camera','searching','stopped']){
    assert.ok(describeARState({phase}).text);assert.equal(describeARState({phase}).phase,phase);
  }
  assert.match(describeARState({phase:'recognized',name:'Fachada'}).text,/Fachada reconocida/);
  assert.match(describeARState({phase:'recognized',name:'Salón R'}).text,/Salón R reconocido/);
  assert.match(describeARState({phase:'lost',name:'Fachada'}).text,/Seguimiento perdido: Fachada/);
  assert.equal(describeARState({phase:'error',error:new DOMException('denied','NotAllowedError')}).phase,'camera-error');
});
test('la sesión emite pérdida y recuperación e ignora eventos de sesiones antiguas',async()=>{
  const phases=[],callbacks=[];const tracker={start:async()=>{},dispose(){},renderer:{setAnimationLoop(){}}};
  const session=createARSession({
    loadRuntime:async()=>({}),resolveTargets:async()=>new Blob(['unit-test-only']),
    createContainer:()=>({remove(){}}),createTracker:()=>tracker,
    setupScene:async(value,found)=>{callbacks.push(found);return {update(){}};},
    onState(){},onStatus(){},onCompiled(){},onPhase:event=>phases.push(event),
    urls:{createObjectURL:()=>'',revokeObjectURL(){}},log(){}
  });
  await session.start();assert.deepEqual(phases.map(item=>item.phase),['loading-runtime','loading-targets','loading-scene','requesting-camera','searching']);
  callbacks[0]('Fachada',true);callbacks[0]('Fachada',false);callbacks[0]('Fachada',true);
  assert.deepEqual(phases.slice(-3).map(item=>item.phase),['recognized','lost','recognized']);
  session.stop();await session.start();const count=phases.length;
  callbacks[0]('Salón R',true);assert.equal(phases.length,count);
  callbacks[1]('Salón R',true);assert.equal(phases.at(-1).name,'Salón R');session.stop();
});
