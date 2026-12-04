import {targets} from './targets.js';

export function targetPath(base,file){return (base.endsWith('/')?base:base+'/')+'targets/'+file;}
export function validateManifest(manifest){
  const valid=manifest?.schemaVersion===1&&manifest.mindarVersion==='1.2.5'&&manifest.formatVersion===2&&
    manifest.compiledFile==='targets.mind'&&Number.isInteger(manifest.bytes)&&manifest.bytes>0&&
    /^[a-f0-9]{64}$/.test(manifest.sha256)&&manifest.targets?.length===targets.length&&
    targets.every((target,index)=>{
      const item=manifest.targets[index];
      return item.index===target.index&&item.file===target.file&&item.width>0&&item.height>0&&
        /^[a-f0-9]{64}$/.test(item.sha256)&&item.matchingPoints>0&&
        item.trackingPoints?.length===2&&item.trackingPoints.every(count=>count>0);
    });
  if(!valid)throw Error('El manifiesto de targets no corresponde a fachada y salón R en el orden esperado. Recompila ambos archivos.');
  return manifest;
}
function waitFor(task,signal){
  signal?.throwIfAborted();
  if(!signal)return task;
  return new Promise((resolve,reject)=>{
    const abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});
    task.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}
export function createTargetLoader({base='/',fetchResource=(...args)=>fetch(...args),
  hash=async buffer=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(n=>n.toString(16).padStart(2,'0')).join('')}={}){
  let cached=null,pending=null;
  async function resource(file,signal){
    const response=await fetchResource(targetPath(base,file),{signal});
    if(!response.ok)throw Error(`No se pudo cargar ${file} (HTTP ${response.status}). Ejecuta el compilador local de targets y vuelve a publicar ambos archivos.`);
    if(response.headers.get('content-type')?.includes('text/html'))throw Error(`${file} devolvió HTML. Revisa la ruta de publicación y la compilación de targets.`);
    return response;
  }
  async function download(signal){
    const blob=await (await resource('targets.mind',signal)).blob();signal?.throwIfAborted();
    const response=await resource('targets.manifest.json',signal);let metadata;
    try{metadata=await response.json();}catch(error){throw Error('No se pudo interpretar targets.manifest.json.',{cause:error});}
    const manifest=validateManifest(metadata);
    const buffer=await blob.arrayBuffer();signal?.throwIfAborted();
    if(buffer.byteLength!==manifest.bytes||await hash(buffer)!==manifest.sha256)throw Error('targets.mind no coincide con su manifiesto. Vuelve a compilar y publicar los dos archivos juntos.');
    signal?.throwIfAborted();cached=blob;return blob;
  }
  async function load(signal){
    signal?.throwIfAborted();if(cached)return cached;
    const active=pending;
    if(active&&!active.signal?.aborted){
      try{return await waitFor(active.promise,signal);}
      catch(error){
        signal?.throwIfAborted();
        // Si se canceló el propietario de la descarga, otro solicitante activo
        // puede reintentar; nunca inicia una descarga paralela innecesaria.
        if(active.signal?.aborted)return load(signal);
        throw error;
      }
    }
    const entry={signal};
    entry.promise=download(signal).finally(()=>{if(pending===entry)pending=null;});
    pending=entry;return waitFor(entry.promise,signal);
  }
  return {load};
}
