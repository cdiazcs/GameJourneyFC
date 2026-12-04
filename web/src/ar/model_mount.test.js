import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mountOnImage} from './model.js';
import {disposeObjects} from './resources.js';

test('el encuadre AR usa dimensiones locales aunque el anclaje esté rotado y trasladado',()=>{
  const model=new THREE.Group();model.add(new THREE.Mesh(new THREE.BoxGeometry(2,4,1),new THREE.MeshBasicMaterial()));
  const mount=mountOnImage(model,.75),anchor=new THREE.Group();
  anchor.position.set(100,200,-300);anchor.rotation.set(.2,.6,.4);anchor.add(mount.group);anchor.updateMatrixWorld(true);
  mount.fit();assert.ok(Math.abs(model.parent.scale.x-.75/4)<1e-10);
  assert.ok(Math.abs(model.position.y-2)<1e-10);assert.ok(Math.abs(model.position.x)<1e-10);
  disposeObjects(anchor);
});
test('el encuadre AR actualiza la caja del esqueleto después de aplicar la pose',()=>{
  const geometry=new THREE.BoxGeometry(1,2,1),count=geometry.attributes.position.count;
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(count*4),4));
  const weights=new Float32Array(count*4);for(let i=0;i<count;i++)weights[i*4]=1;
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshBasicMaterial()),bone=new THREE.Bone();
  mesh.add(bone);mesh.bind(new THREE.Skeleton([bone]));mesh.computeBoundingBox();
  bone.position.y=5;
  const model=new THREE.Group();model.add(mesh);const mount=mountOnImage(model,.75,{rotationX:0});mount.fit();
  mount.group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model);
  assert.ok(Math.abs(box.min.y)<1e-10);assert.ok(Math.abs(box.max.y-.75)<1e-10);
  const position=model.position.clone();bone.position.y=6;mount.fit();assert.deepEqual(model.position,position);
  disposeObjects(mount.group);
});
test('el encuadre AR conserva las dimensiones de las instancias del edificio',()=>{
  const model=new THREE.Group(),mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshBasicMaterial(),2);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-10,1,0));
  mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(10,1,0));model.add(mesh);
  const mount=mountOnImage(model,.9);mount.fit();assert.ok(Math.abs(model.parent.scale.x-.9/22)<1e-10);
  mount.group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model);
  assert.ok(Math.abs(box.getSize(new THREE.Vector3()).x-.9)<1e-10);disposeObjects(mount.group);
});
test('el avatar AR se puede centrar en la fotografía sin alterar el origen de la maqueta',()=>{
  const model=new THREE.Group();model.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial()));
  const mount=mountOnImage(model,.75,{rotationX:0,centerY:true});mount.fit();mount.group.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(model);assert.ok(Math.abs(box.min.y+.375)<1e-10);
  assert.ok(Math.abs(box.max.y-.375)<1e-10);disposeObjects(mount.group);
});
