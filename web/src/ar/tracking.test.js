import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bindTargets} from './anchors.js';
import {applyTrackingUpdate} from './tracking.js';
import {targets,trackingOptions} from './targets.js';
import {mountOnImage} from './model.js';

test('cada target conserva su modelo original sin objetos duplicados ni matrices acumulativas',()=>{
  const tracker={anchors:[],addAnchor(index){
    const anchor={targetIndex:index,group:new THREE.Group(),visible:false};this.anchors.push(anchor);return anchor;
  }};
  const models={building:new THREE.Group(),avatar:new THREE.Group()},events=[];
  bindTargets(tracker,models,(...args)=>events.push(args));
  assert.equal(tracker.anchors[0].group.children[0],models.building);
  assert.equal(tracker.anchors[1].group.children[0],models.avatar);
  const corrections=[new THREE.Matrix4().makeScale(100,100,100),new THREE.Matrix4().makeScale(200,200,200)];
  const world=new THREE.Matrix4().makeTranslation(1,2,3).toArray();
  for(let i=0;i<10;i++)applyTrackingUpdate(tracker.anchors,corrections,{targetIndex:0,worldMatrix:world});
  assert.equal(tracker.anchors[0].group.matrix.elements[0],100);
  assert.equal(tracker.anchors[0].group.matrix.elements[12],1);
  assert.equal(models.avatar.visible,false);assert.deepEqual(events,[['Fachada',true]]);
  applyTrackingUpdate(tracker.anchors,corrections,{targetIndex:0,worldMatrix:null});
  applyTrackingUpdate(tracker.anchors,corrections,{targetIndex:0,worldMatrix:world});
  applyTrackingUpdate(tracker.anchors,corrections,{targetIndex:0,worldMatrix:null});
  applyTrackingUpdate(tracker.anchors,corrections,{targetIndex:1,worldMatrix:world});
  assert.equal(models.building.visible,false);assert.equal(models.avatar.visible,true);
  assert.deepEqual(tracker.anchors.map(anchor=>anchor.group.children.length),[1,1]);
  assert.equal(tracker.anchors.length,2);assert.equal(events.filter(event=>event[0]==='Fachada'&&event[1]).length,2);
});
test('índices desconocidos y matrices inválidas no activan el modelo equivocado',()=>{
  const tracker={anchors:[],addAnchor(index){const anchor={targetIndex:index,group:new THREE.Group(),visible:false};this.anchors.push(anchor);return anchor;}};
  const models={building:new THREE.Group(),avatar:new THREE.Group()};bindTargets(tracker,models,()=>{});
  const correction=targets.map(()=>new THREE.Matrix4());
  applyTrackingUpdate(tracker.anchors,correction,{targetIndex:8,worldMatrix:new THREE.Matrix4().toArray()});
  applyTrackingUpdate(tracker.anchors,correction,{targetIndex:0,worldMatrix:[NaN]});
  assert.equal(models.building.visible,false);assert.equal(models.avatar.visible,false);
});
test('se conservan las tolerancias y el filtro nativo de MindAR 1.2.5',()=>{
  assert.deepEqual(trackingOptions,{maxTrack:1,filterMinCF:.001,filterBeta:1000,warmupTolerance:5,missTolerance:5});
});
test('la maqueta sale del plano de la foto y el avatar conserva la vertical de la imagen',()=>{
  const facade=mountOnImage(new THREE.Group(),targets[0].width,{rotationX:targets[0].rotationX});
  const room=mountOnImage(new THREE.Group(),targets[1].width,{rotationX:targets[1].rotationX});
  const facadeUp=new THREE.Vector3(0,1,0).applyEuler(facade.group.rotation);
  const avatarUp=new THREE.Vector3(0,1,0).applyEuler(room.group.rotation);
  assert.ok(Math.abs(facadeUp.z-1)<1e-10);assert.ok(Math.abs(avatarUp.y-1)<1e-10);
});
