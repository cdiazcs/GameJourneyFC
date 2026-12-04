import {targets} from './targets.js';
import {createTargetLoader,targetPath} from './target_loader.js';
import {ensureTrackingBackend} from './backend.js';
const cdn='https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/';
export const targetFiles=Object.freeze(targets.map(target=>target.file));
const base=import.meta.env?.BASE_URL||'/';
const loader=createTargetLoader({base});
export function targetUrl(name){return targetPath(base,name);}
const loadCompiler=()=>import(/* @vite-ignore */ `${cdn}mindar-image.prod.js`);
export async function loadTracker(signal){
  if(!globalThis.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('La cámara requiere localhost o HTTPS y un navegador compatible.');
  let Controller,MindARThree;
  try{
    ({Controller}=await loadCompiler());
    ({MindARThree}=await import(/* @vite-ignore */ `${cdn}mindar-image-three.prod.js`));
  }catch(cause){
    const error=new Error('No se pudo cargar MindAR 1.2.5. Comprueba Internet y el acceso a jsDelivr.',{cause});
    error.name='ARDependencyError';throw error;
  }
  const tf=globalThis.MINDAR?.IMAGE?.tf;
  await ensureTrackingBackend(tf,signal);
  return {MindARThree,Controller,tf};
}
function loadImage(url,signal){return new Promise((resolve,reject)=>{
  signal?.throwIfAborted();const im=new Image();
  const cleanup=()=>{im.onload=null;im.onerror=null;signal?.removeEventListener('abort',abort);};
  const abort=()=>{cleanup();im.src='';reject(signal.reason);};
  im.onload=()=>{cleanup();resolve(im);};im.onerror=()=>{cleanup();reject(new Error('No se pudo cargar '+url));};
  signal?.addEventListener('abort',abort,{once:true});im.src=url;
});}
export async function compileTargets(progress,signal){
  const mod=await loadCompiler();signal?.throwIfAborted();
  const Compiler=mod.Compiler||globalThis.MINDAR?.IMAGE?.Compiler;
  if(!Compiler)throw new Error('Compilador no disponible. Usa el compilador oficial y carga targets.mind.');
  const compiler=new Compiler();
  await compiler.compileImageTargets(await Promise.all(targetFiles.map(n=>loadImage(targetUrl(n),signal))),progress);
  signal?.throwIfAborted();
  return new Blob([await compiler.exportData()],{type:'application/octet-stream'});
}
export async function resolveTargets(file,progress,signal){
  signal?.throwIfAborted();
  if(file){if(!file.size)throw new Error('El archivo .mind está vacío.');return file;}
  // El .mind versionado es la fuente principal; no recompila al activar cámara.
  return loader.load(signal);
}
