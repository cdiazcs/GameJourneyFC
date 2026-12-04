import {attachVideoStream,stopStream} from './camera.js';

// Se invoca sin await previo desde la acción del usuario: getDisplayMedia exige
// activación transitoria. Una concesión tardía tras cerrar se detiene aquí.
export function requestScreen(mediaDevices,signal){
  signal.throwIfAborted();
  if(typeof mediaDevices?.getDisplayMedia!=='function')throw Error('Este navegador no admite compartir pantalla. Usa una cámara o fotografía.');
  return new Promise((resolve,reject)=>{
    const abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});
    let request;
    try{request=mediaDevices.getDisplayMedia({audio:false,video:{frameRate:15}});}
    catch(error){signal.removeEventListener('abort',abort);reject(error);return;}
    Promise.resolve(request).then(stream=>{
      if(signal.aborted){stopStream(stream);return;}
      resolve(stream);
    },error=>{
      if(error.name==='NotAllowedError'){
        const friendly=new Error('Se canceló o rechazó compartir pantalla. Puedes volver a elegir una ventana o usar la cámara.',{cause:error});
        friendly.name='ARScreenPermissionError';reject(friendly);
      }else reject(error);
    }).finally(()=>signal.removeEventListener('abort',abort));
  });
}

export function fitFrame(inputWidth,inputHeight,width,height){
  const ratio=Math.min(width/inputWidth,height/inputHeight);
  const w=inputWidth*ratio,h=inputHeight*ratio;return [(width-w)/2,(height-h)/2,w,h];
}

export function createScreenSource(selection,{document:doc,mediaDevices,signal,onEnded=()=>{},timers=globalThis}){
  let original,stream,capture,canvas,timer,disposed=false;
  const ended=()=>{if(!disposed&&!signal.aborted)onEnded(Error('Finalizó la pantalla compartida. Pulsa Reintentar para seleccionar otra fuente.'));};
  const pending=requestScreen(mediaDevices,signal).then(value=>{
    if(disposed||signal.aborted){stopStream(value);signal.throwIfAborted();throw new DOMException('Fuente detenida','AbortError');}
    original=value;
    original.getVideoTracks().forEach(track=>track.addEventListener('ended',ended));
    return value;
  });
  // El selector puede rechazarse mientras todavía se cargan modelos/dependencias.
  pending.catch(()=>{});
  function dispose(){
    if(disposed)return;disposed=true;timers.clearTimeout(timer);
    original?.getVideoTracks().forEach(track=>track.removeEventListener('ended',ended));
    stopStream(original);stopStream(stream);
    if(capture){capture.pause();capture.srcObject=null;capture=null;}
    if(canvas){canvas.width=canvas.height=1;canvas=null;}
  }
  return {kind:'screen',async attach(video){
    try{
      await pending;signal.throwIfAborted();
      capture=doc.createElement('video');capture.muted=true;capture.autoplay=true;capture.playsInline=true;
      await attachVideoStream(capture,original,signal);signal.throwIfAborted();
      canvas=doc.createElement('canvas');
      if(typeof canvas.captureStream!=='function')throw Error('Este navegador no admite el adaptador de pantalla. La cámara original sigue disponible.');
      const ratio=Math.min(1,1280/Math.max(capture.videoWidth,capture.videoHeight));
      canvas.width=Math.max(2,Math.round(capture.videoWidth*ratio));canvas.height=Math.max(2,Math.round(capture.videoHeight*ratio));
      const context=canvas.getContext('2d');if(!context)throw Error('No se pudo preparar la pantalla compartida.');
      const draw=()=>{
        if(disposed||signal.aborted)return;
        try{
          context.fillStyle='#111';context.fillRect(0,0,canvas.width,canvas.height);
          if(capture.videoWidth&&capture.videoHeight)context.drawImage(capture,...fitFrame(capture.videoWidth,capture.videoHeight,canvas.width,canvas.height));
          timer=timers.setTimeout(draw,1000/15);
        }catch(error){onEnded(error);}
      };
      draw();stream=canvas.captureStream(15);
      await attachVideoStream(video,stream,signal);signal.throwIfAborted();
    }catch(error){dispose();throw error;}
  },dispose};
}
