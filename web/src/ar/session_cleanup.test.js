import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createARSession} from './session.js';

test('stop devuelve una espera de limpieza para restaurar el juego al terminar',async()=>{
  let release,finished=false;
  const session=createARSession({
    loadRuntime:async()=>({}),resolveTargets:async()=>new Blob(['unit test']),
    createContainer:()=>({remove(){}}),setupScene:async()=>({update(){}}),
    createTracker:()=>({start:async()=>{},renderer:{setAnimationLoop(){},render(){}},
      dispose:()=>new Promise(resolve=>{release=resolve;})}),
    onState(){},onStatus(){},onCompiled(){},urls:{createObjectURL:()=>'',revokeObjectURL(){}},log(){}
  });
  await session.start();const cleanup=session.stop().then(()=>{finished=true;});
  await Promise.resolve();assert.equal(finished,false);release();await cleanup;assert.equal(finished,true);
});
