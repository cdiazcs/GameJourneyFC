import * as THREE from 'three';

// El GLB se carga asíncronamente: una caja vacía no sirve para centrar/escalar.
export function mountOnImage(model,width,{rotationX=Math.PI/2,centerY=false}={}){
  const wrapper=new THREE.Group(),scaled=new THREE.Group();
  scaled.add(model);wrapper.add(scaled);wrapper.rotation.x=rotationX;
  let fitted=false;
  return {group:wrapper,fit(){
    if(fitted)return;
    // Mide en el espacio del soporte AR, independiente de la pose del anclaje.
    // El GLB necesita matrices de huesos actuales: su caja inicial puede ser la
    // de reposo/cache, anterior a la primera actualización de la animación idle.
    model.updateWorldMatrix(true,true);
    const inverse=new THREE.Matrix4().copy(scaled.matrixWorld).invert(),box=new THREE.Box3();
    model.traverse(object=>{
      if(!object.geometry)return;
      if(object.isSkinnedMesh){object.skeleton.update();object.computeBoundingBox();}
      else if(object.isInstancedMesh)object.computeBoundingBox();
      else if(!object.geometry.boundingBox)object.geometry.computeBoundingBox();
      const bounds=object.isSkinnedMesh||object.isInstancedMesh?object.boundingBox:object.geometry.boundingBox;
      if(bounds)box.union(bounds.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,object.matrixWorld)));
    });
    if(box.isEmpty())return;
    const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(center.x,centerY?center.y:box.min.y,center.z));
    scaled.scale.setScalar(width/Math.max(size.x,size.y,size.z,.01));
    fitted=true;
  }};
}
