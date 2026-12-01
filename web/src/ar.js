import {loadTracker,resolveTargets} from './ar/tracker.js';
import {setupScene} from './ar/ar_scene.js';
const $=id=>document.getElementById(id);const status=$('status'),start=$('start'),stopButton=$('stop'),download=$('download');
let active=null,blobUrl=null,compiled=null,starting=false;
const visible=new Set();
function state(name,found){if(found)visible.add(name);else visible.delete(name);status.textContent=visible.size?'Detectado: '+[...visible].join(', '):'Buscando fotografía…';}
function stop(){
  if(active){active.renderer.setAnimationLoop(null);try{active.stop();}catch{};active.renderer.dispose();active=null;}
  $('container').replaceChildren();if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl=null;visible.clear();start.disabled=false;stopButton.disabled=true;status.textContent='Cámara detenida';
}
start.onclick=async()=>{
  if(starting||active)return;starting=true;start.disabled=true;stopButton.disabled=true;
  try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('La cámara requiere localhost o HTTPS y permisos del navegador.');
    status.textContent='Cargando MindAR…';
    const {MindARThree}=await loadTracker();
    if(!MindARThree)throw new Error('MindAR no disponible');
    compiled=await resolveTargets($('targetFile').files[0]||compiled,p=>status.textContent=`Compilando fotografías: ${Math.round(p)}%`);
    download.disabled=false;blobUrl=URL.createObjectURL(compiled);
    active=new MindARThree({container:$('container'),imageTargetSrc:blobUrl,maxTrack:1,uiLoading:'no',uiScanning:'no',uiError:'no'});
    const view=await setupScene(active,state);status.textContent='Solicitando cámara…';await active.start();
    status.textContent='Buscando fotografía…';stopButton.disabled=false;
    const {renderer,scene,camera}=active;renderer.setAnimationLoop(()=>{view.update(performance.now()/1000);renderer.render(scene,camera);});
  }catch(e){console.error(e);stop();status.textContent='Error: '+e.message+' Consulta docs/REALIDAD_AUMENTADA.md.';}
  finally{starting=false;}
};
stopButton.onclick=stop;
download.onclick=()=>{if(!compiled)return;const url=URL.createObjectURL(compiled);const a=document.createElement('a');a.href=url;a.download='targets.mind';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
addEventListener('pagehide',stop);
