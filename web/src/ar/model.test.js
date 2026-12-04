import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mountOnImage} from './model.js';
import {disposeObjects,disposeTensors} from './resources.js';

test('el GLB tardío conserva coordenadas finitas y se escala al cargar',()=>{
  const model=new THREE.Group(),pivot=new THREE.Group();model.add(pivot);
  const mount=mountOnImage(model,.75);mount.fit();
  assert.ok(model.position.toArray().every(Number.isFinite));
  pivot.add(new THREE.Mesh(new THREE.BoxGeometry(2,4,1),new THREE.MeshBasicMaterial()));mount.fit();
  assert.ok(Math.abs(mount.group.children[0].scale.x-.75/4)<1e-10);
  assert.ok(model.position.toArray().every(Number.isFinite));
  mount.fit();assert.ok(Math.abs(mount.group.children[0].scale.x-.75/4)<1e-10);
  disposeObjects(mount.group);
});
test('libera una sola vez recursos compartidos dentro de AR y texturas uniform',()=>{
  const scene=new THREE.Scene(),geometry=new THREE.BoxGeometry(),texture=new THREE.Texture();
  const material=new THREE.ShaderMaterial({uniforms:{colorMap:{value:texture}}});
  let g=0,m=0,t=0;geometry.addEventListener('dispose',()=>g++);material.addEventListener('dispose',()=>m++);texture.addEventListener('dispose',()=>t++);
  scene.add(new THREE.Mesh(geometry,material),new THREE.Mesh(geometry,material));
  disposeObjects(scene);assert.deepEqual([g,m,t],[1,1,1]);assert.equal(scene.children.length,0);
});
test('libera tensores del controlador sin tocar el backend compartido',()=>{
  let disposed=0;
  class Tensor{dispose(){disposed++;this.isDisposedInternal=true;}}
  const own=new Tensor(),shared=new Tensor(),root={detector:{cache:[own,own]},pixels:new Float32Array(20)};
  root.cycle=root;disposeTensors(root,Tensor);disposeTensors(root,Tensor);
  assert.equal(disposed,1);assert.equal(shared.isDisposedInternal,undefined);
});
