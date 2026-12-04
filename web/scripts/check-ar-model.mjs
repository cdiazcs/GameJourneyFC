// Montaje real de los GLB y geometrías existentes en Chrome, sin pedir cámara.
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(new URL('../../../.ar-browser-tools/package.json',import.meta.url));
const {chromium}=require('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:5187/ar.html');
  const result=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/.vite/deps/three.js');
    const {setupScene}=await import('/src/ar/ar_scene.js');
    const {disposeObjects}=await import('/src/ar/resources.js');
    const anchors=[],tracker={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),renderer:{shadowMap:{}},
      addAnchor(index){const anchor={targetIndex:index,group:new THREE.Group()};anchors[index]=anchor;this.scene.add(anchor.group);return anchor;}};
    const view=await setupScene(tracker,()=>{},new AbortController().signal);
    const avatar=anchors[1].group.children[0].children[0].children[0];
    const deadline=performance.now()+15000;
    while(!avatar.children[0].children.length){
      if(performance.now()>deadline)throw Error('El GLB no terminó de cargar.');
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    view.update(0,1/60);tracker.scene.updateMatrixWorld(true);
    for(let i=1;i<=100;i++)view.update(i/60,1/60);
    avatar.traverse(object=>{if(object.isSkinnedMesh)object.computeBoundingBox();});
    const bounds=object=>{
      const box=new THREE.Box3().setFromObject(object);
      return {min:box.min.toArray(),max:box.max.toArray(),size:box.getSize(new THREE.Vector3()).toArray()};
    };
    const result={method:'GLB y setupScene reales; anclajes/GPU sustituidos, sin cámara',
      avatar:bounds(avatar),building:bounds(anchors[0].group.children[0])};
    disposeObjects(tracker.scene);return result;
  });
  assert.ok(result.avatar.size[1]>.70&&result.avatar.size[1]<.80,'Altura del avatar después de animar');
  assert.ok(Math.abs(result.avatar.min[1]+result.avatar.max[1])<.01,'Avatar centrado en la fotografía');
  assert.ok(Math.abs(result.building.size[1]-.9)<1e-6,'Dimensiones originales de la maqueta montada');
  await writeFile(path.resolve('../docs/ar-browser/model-check.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
