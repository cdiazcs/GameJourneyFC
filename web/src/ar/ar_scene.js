import * as THREE from 'three';
import {makePlayer} from '../player.js';
import {makeBuilding} from '../building.js';
import {updateAcademic} from '../academic.js';
import {bindTargets} from './anchors.js';
import {mountOnImage} from './model.js';
import {targets} from './targets.js';

export async function setupScene(mindar,onChange,signal){
  const {scene,camera}=mindar;
  scene.add(new THREE.HemisphereLight(0xffffff,0x6c6459,2));
  const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(1,2,3);scene.add(light);
  // Los shaders existentes esperan una luz con mapa de sombras.
  light.castShadow=true;light.shadow.camera.near=.1;light.shadow.camera.far=10;
  light.shadow.camera.left=light.shadow.camera.bottom=-2;
  light.shadow.camera.right=light.shadow.camera.top=2;
  mindar.renderer.shadowMap.enabled=true;
  const r=await fetch(import.meta.env.BASE_URL+'generated/building.json',{signal});if(!r.ok)throw new Error('No se pudo cargar building.json');
  const data=await r.json();signal?.throwIfAborted();
  const building=new THREE.Group();scene.add(building);
  const {materials}=makeBuilding(data,building);
  for(const material of Object.values(materials)){
    material.uniforms.directionalShadowMapSize={value:light.shadow.mapSize};
  }
  const avatar=makePlayer();
  scene.add(avatar.group);
  const originals={building,avatar:avatar.group};
  const mounted=Object.fromEntries(targets.map(target=>[target.model,mountOnImage(originals[target.model],target.width,
    {rotationX:target.rotationX,centerY:target.model==='avatar'})]));
  // La misma malla arquitectónica y el mismo personaje del recorrido.
  bindTargets(mindar,Object.fromEntries(Object.entries(mounted).map(([key,value])=>[key,value.group])),onChange);
  return {update(t,dt){
    avatar.animate(t,'idle',dt);
    Object.values(mounted).forEach(model=>model.fit());
    updateAcademic(materials,camera,0,[1,1,1],light);
  }};
}
