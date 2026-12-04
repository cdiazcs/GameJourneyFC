export function stopStream(stream){stream?.getTracks().forEach(track=>track.stop());}

// getUserMedia no acepta AbortSignal: una concesión tardía se cierra aquí.
export function requestCamera(mediaDevices,signal,videoConstraints={facingMode:'environment'}){
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
    const abort=()=>reject(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    Promise.resolve().then(()=>{
      signal.throwIfAborted();
      return mediaDevices.getUserMedia({audio:false,video:videoConstraints});
    }).then(stream=>{
      if(signal.aborted){stopStream(stream);return;}
      resolve(stream);
    },reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}

export async function startVideo(video,signal,mediaDevices=navigator.mediaDevices,videoConstraints){
  const stream=await requestCamera(mediaDevices,signal,videoConstraints);
  return attachVideoStream(video,stream,signal);
}

export async function attachVideoStream(video,stream,signal){
  if(signal.aborted){stopStream(stream);signal.throwIfAborted();}
  try{
    await new Promise((resolve,reject)=>{
      const cleanup=()=>{
        clearTimeout(timer);signal.removeEventListener('abort',abort);
        video.removeEventListener('loadedmetadata',ready);video.removeEventListener('error',failed);
      };
      const ready=()=>{cleanup();resolve();};
      const failed=()=>{cleanup();reject(new Error('No se pudo leer el vídeo de la cámara.'));};
      const abort=()=>{cleanup();reject(signal.reason);};
      const timer=setTimeout(()=>{cleanup();reject(new Error('La cámara no entregó vídeo. Comprueba que no esté ocupada.'));},15000);
      signal.addEventListener('abort',abort,{once:true});
      video.addEventListener('loadedmetadata',ready,{once:true});video.addEventListener('error',failed,{once:true});
      video.srcObject=stream;
      if(video.readyState>=1)ready();
    });
    signal.throwIfAborted();
    await video.play();
    signal.throwIfAborted();
    video.width=video.videoWidth;video.height=video.videoHeight;
  }catch(error){stopStream(stream);video.srcObject=null;throw error;}
}

export function cameraError(error){
  const messages={
    NotAllowedError:'Permiso de cámara denegado. Habilítalo para este sitio y vuelve a activar la cámara.',
    NotFoundError:'No se encontró una cámara conectada.',
    NotReadableError:'No se puede abrir la cámara. Cierra otras aplicaciones que la estén usando.',
    OverconstrainedError:'La cámara no admite la configuración solicitada.',
    SecurityError:'El navegador bloqueó la cámara. Usa localhost o HTTPS.'
  };
  return messages[error?.name]||error?.message||'No se pudo iniciar la realidad aumentada.';
}
