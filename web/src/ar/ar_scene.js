import * as THREE from 'three';
import {makePlayer} from '../player.js';
import {makeBuilding} from '../building.js';
import {updateAcademic} from '../academic.js';
import {bindAnchor} from './anchors.js';

// MindAR usa XY para el plano de la foto y +Z hacia fuera de ella.
function mountOnImage(model,width){
  const wrapper=new THREE.Group();
  const box=new THREE.Box3().setFromObject(model);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());
  model.position.set(-center.x,-box.min.y,-center.z);
  const scaled=new THREE.Group();scaled.add(model);scaled.scale.setScalar(width/Math.max(size.x,size.z,size.y,0.01));
  wrapper.add(scaled);wrapper.rotation.x=Math.PI/2;return wrapper;
}
export async function setupScene(mindar,onChange){
  const {scene,camera}=mindar;
  scene.add(new THREE.HemisphereLight(0xffffff,0x6c6459,2));
  const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(1,2,3);scene.add(light);
  const r=await fetch(import.meta.env.BASE_URL+'generated/building.json');if(!r.ok)throw new Error('No se pudo cargar building.json');
  const data=await r.json(); const building=new THREE.Group();const {materials}=makeBuilding(data,building);
  const avatar=makePlayer();
  // La misma malla arquitectónica y el mismo personaje del recorrido.
  bindAnchor(mindar.addAnchor(0),mountOnImage(building,.9),'Fachada',onChange);
  bindAnchor(mindar.addAnchor(1),mountOnImage(avatar.group,.75),'Salón R',onChange);
  return {update(t){avatar.animate(t,true);updateAcademic(materials,camera,0,[1,1,1]);}};
}
