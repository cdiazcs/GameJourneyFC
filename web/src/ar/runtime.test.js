import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ARTracker} from './runtime.js';
import {bindAnchor} from './anchors.js';

function fixture(t,dimensions=[[640,480],[300,500]]){
  let stopped=0,disposed=0,terminated=0,removed=0;
  class Video extends EventTarget{
    readyState=1;videoWidth=640;videoHeight=480;style={};
    play(){return Promise.resolve();}pause(){}remove(){}
  }
  for(const [key,value] of Object.entries({
    document:{createElement:()=>new Video()},
    navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++;}}]})}},
    window:{removeEventListener(){removed++;}}
  })){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
  }
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array([0])));
  class Controller{
    constructor(options){this.options=options;this.worker={terminate(){terminated++;}};}
    addImageTargetsFromBuffer(){return {dimensions};}
    dummyRun(){}
    processVideo(){this.processingVideo=true;}
    stopProcessVideo(){this.processingVideo=false;}
    dispose(){disposed++;}
  }
  const abort=new AbortController(),tracker=Object.create(ARTracker.prototype),events=[];
  Object.assign(tracker,{
    runtime:{Controller},signal:abort.signal,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),
    imageTargetSrc:'blob:test-only',postMatrixs:[],anchors:[],container:{appendChild(){},replaceChildren(){}},
    renderer:{setAnimationLoop(){},dispose(){},forceContextLoss(){}},resize(){}
  });
  for(const [index,name] of ['Fachada','Salón R'].entries()){
    const anchor={targetIndex:index,visible:false,group:new THREE.Group()};anchor.group.matrixAutoUpdate=false;
    tracker.scene.add(anchor.group);bindAnchor(anchor,new THREE.Group(),name,(...args)=>events.push(args));tracker.anchors.push(anchor);
  }
  return {tracker,abort,events,get counts(){return {stopped,disposed,terminated,removed};}};
}
test('el controlador conserva índices, matrices y eventos found/lost',async t=>{
  const f=fixture(t);await f.tracker.start();const tracker=f.tracker,update=tracker.controller.options.onUpdate;
  assert.equal(tracker.controller.options.maxTrack,1);
  const matrix=new THREE.Matrix4().identity().toArray();
  update({type:'updateMatrix',targetIndex:0,worldMatrix:matrix});
  update({type:'updateMatrix',targetIndex:0,worldMatrix:matrix});
  assert.equal(tracker.anchors[0].group.matrix.elements[0],640);
  assert.equal(tracker.anchors[0].group.matrix.elements[12],320);
  assert.equal(tracker.anchors[0].group.children[0].visible,true);
  update({type:'updateMatrix',targetIndex:0,worldMatrix:null});
  update({type:'updateMatrix',targetIndex:1,worldMatrix:matrix});
  assert.deepEqual(f.events,[['Fachada',true],['Fachada',false],['Salón R',true]]);
  f.abort.abort();const cleanup=tracker.dispose();update({type:'processDone'});await cleanup;await tracker.dispose();
  assert.deepEqual(f.counts,{stopped:1,disposed:1,terminated:1,removed:1});
});
test('un archivo con cantidad de targets incorrecta rechaza start y libera la cámara',async t=>{
  const f=fixture(t,[[100,200]]);await assert.rejects(f.tracker.start(),/dos imágenes/);
  f.abort.abort();await f.tracker.dispose();assert.equal(f.counts.stopped,1);assert.equal(f.counts.terminated,1);
});
test('errores al importar .mind se propagan en vez de dejar start pendiente',async t=>{
  const f=fixture(t);f.tracker.runtime.Controller.prototype.addImageTargetsFromBuffer=()=>{throw Error('invalid msgpack');};
  await assert.rejects(f.tracker.start(),error=>/interpretar targets.mind/.test(error.message)&&error.cause.message==='invalid msgpack');
  f.abort.abort();await f.tracker.dispose();
  assert.equal(f.counts.stopped,1);
});
