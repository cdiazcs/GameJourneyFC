import {targets} from './targets.js';
// La visibilidad del contenido depende exclusivamente del estado de seguimiento.
export function bindAnchor(anchor,model,name,onChange){
  model.visible=false;anchor.group.add(model);
  anchor.onTargetFound=()=>{model.visible=true;onChange(name,true);};
  anchor.onTargetLost=()=>{model.visible=false;onChange(name,false);};
  return model;
}

export function bindTargets(tracker,models,onChange){
  return targets.map(target=>{
    const model=models[target.model];
    if(!model)throw Error('Falta el modelo AR para '+target.name);
    return bindAnchor(tracker.addAnchor(target.index),model,target.name,onChange);
  });
}
