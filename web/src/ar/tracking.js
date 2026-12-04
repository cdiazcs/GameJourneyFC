export function applyTrackingUpdate(anchors,postMatrices,{targetIndex,worldMatrix}){
  const found=worldMatrix!==null&&worldMatrix?.length===16&&Array.from(worldMatrix).every(Number.isFinite);
  for(const anchor of anchors){
    if(anchor.targetIndex!==targetIndex)continue;
    anchor.group.visible=!!found;
    // fromArray reinicia la matriz: la corrección nunca se acumula entre frames.
    if(found)anchor.group.matrix.fromArray(worldMatrix).multiply(postMatrices[targetIndex]);
    if(!!found!==anchor.visible){
      anchor.visible=!!found;
      if(found)anchor.onTargetFound?.();else anchor.onTargetLost?.();
    }
  }
}
