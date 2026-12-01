const cdn='https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/';
export const targetFiles=['fachada.jpg','salon_r.jpg'];
const base=import.meta.env.BASE_URL+'targets/';
export function targetUrl(name){return base+name;}
export async function loadTracker(){return import(/* @vite-ignore */ `${cdn}mindar-image-three.prod.js`);}
function loadImage(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('No se pudo cargar '+url));im.src=url;});}
export async function compileTargets(progress){
  const mod=await import(/* @vite-ignore */ `${cdn}mindar-image.prod.js`);
  const Compiler=mod.Compiler||globalThis.MINDAR?.IMAGE?.Compiler;
  if(!Compiler)throw new Error('Compilador no disponible. Usa el compilador oficial y carga targets.mind.');
  const compiler=new Compiler();
  await compiler.compileImageTargets(await Promise.all(targetFiles.map(n=>loadImage(targetUrl(n)))),progress);
  return new Blob([await compiler.exportData()],{type:'application/octet-stream'});
}
export async function resolveTargets(file,progress){
  if(file)return file;
  const response=await fetch(targetUrl('targets.mind'));
  if(response.ok&&!response.headers.get('content-type')?.includes('text/html')){const b=await response.blob();if(b.size>1024)return b;}
  return compileTargets(progress);
}
