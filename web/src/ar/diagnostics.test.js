import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createARSession} from './session.js';

function fixture(overrides={}){
  const logs=[],events=[];let disposed=0,loop;
  const tracker={runtime:{tf:{getBackend:()=> 'webgl'}},scene:{},camera:{},
    async start(stage){stage('initializing-mindar');},dispose(){disposed++;},
    renderer:{setAnimationLoop(value){loop=value;},render(){}}};
  const session=createARSession({loadRuntime:async()=>({}),resolveTargets:async()=>new Blob(['test']),
    createContainer:()=>({remove(){}}),createTracker:()=>tracker,setupScene:async()=>({update(){}}),
    onStatus(){},onState(){},onCompiled(){},onPhase:event=>events.push(event),log:(...args)=>logs.push(args),
    urls:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},...overrides});
  return {session,tracker,logs,events,get disposed(){return disposed;},frame:()=>loop()};
}
test('diagnóstico conserva Error y stack originales con etapa del renderer',async()=>{
  const original=new TypeError('renderer failed'),f=fixture({createTracker(){throw original;}});
  await f.session.start();assert.equal(f.logs[0][0],original);
  assert.equal(f.logs[0][0].stack,original.stack);assert.equal(f.logs[0][1].stage,'creating-renderer');
  assert.equal(f.logs[0][1].state,'starting');assert.equal(f.events.at(-1).error,original);
});
test('diagnóstico identifica la inicialización de MindAR y libera la sesión fallida',async()=>{
  const f=fixture(),original=new TypeError('get');
  f.tracker.start=async stage=>{stage('initializing-mindar');throw original;};
  await f.session.start();assert.equal(f.disposed,1);assert.equal(f.logs[0][0],original);
  assert.equal(f.logs[0][1].stage,'initializing-mindar');assert.equal(f.logs[0][1].backend,'webgl');
});
test('diagnóstico distingue fallos de render después de iniciar cámara',async()=>{
  const original=new Error('draw failed'),f=fixture({setupScene:async()=>({update(){throw original;}})});
  await f.session.start();f.frame();assert.equal(f.logs[0][0],original);
  assert.equal(f.logs[0][1].stage,'rendering');assert.equal(f.logs[0][1].state,'running');assert.equal(f.disposed,1);
});
