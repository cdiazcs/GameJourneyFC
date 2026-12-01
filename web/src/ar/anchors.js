// La visibilidad del contenido depende exclusivamente del estado de seguimiento.
export function bindAnchor(anchor,model,name,onChange){
  model.visible=false;anchor.group.add(model);
  anchor.onTargetFound=()=>{model.visible=true;onChange(name,true);};
  anchor.onTargetLost=()=>{model.visible=false;onChange(name,false);};
  return model;
}
