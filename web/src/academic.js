import * as THREE from 'three';
import vertexShader from './shaders/phong.vert?raw';
import fragmentShader from './shaders/phong.frag?raw';
export function academicMaterial(color, map=null, alpha=1){
  return new THREE.ShaderMaterial({vertexShader,fragmentShader,transparent:alpha<1,depthWrite:alpha===1,
    uniforms:{baseColor:{value:new THREE.Color(color)},colorMap:{value:map},useMap:{value:!!map},alpha:{value:alpha},mode:{value:0},components:{value:new THREE.Vector3(1,1,1)},lightView:{value:new THREE.Vector3()}}});
}
export function updateAcademic(materials,camera,mode,components){
  camera.updateMatrixWorld();const light=new THREE.Vector3(-20,28,12).applyMatrix4(camera.matrixWorldInverse);
  for(const m of Object.values(materials)){m.uniforms.lightView.value.copy(light);m.uniforms.mode.value=mode===2?1:mode===3?2:0;m.wireframe=mode===1;m.uniforms.components.value.set(...components);}
}
