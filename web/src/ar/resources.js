// Solo recibe objetos creados para esta página AR, nunca la escena del recorrido.
export function disposeObjects(root){
  const resources=new Set();
  function texture(value){if(value?.isTexture)resources.add(value);}
  root.traverse(object=>{
    if(object.geometry)resources.add(object.geometry);
    if(object.skeleton)resources.add(object.skeleton);
    for(const material of [object.material].flat().filter(Boolean)){
      resources.add(material);
      Object.values(material).forEach(texture);
      Object.values(material.uniforms||{}).forEach(uniform=>{
        [uniform.value].flat().forEach(texture);
      });
    }
    if(object.isInstancedMesh)resources.add(object);
    if(object.shadow)resources.add(object.shadow);
  });
  resources.forEach(resource=>resource.dispose());
  root.clear();
}

// Los detectores y sus cachés pertenecen al Controller, no al backend global TF.
export function disposeTensors(root,Tensor){
  if(!Tensor)return;
  const seen=new Set();
  function visit(value){
    if(!value||typeof value!=='object'||seen.has(value)||ArrayBuffer.isView(value))return;
    seen.add(value);
    if(value instanceof Tensor){if(!value.isDisposedInternal)value.dispose();return;}
    if(value.nodeType)return;
    Object.values(value).forEach(visit);
  }
  visit(root);
}
